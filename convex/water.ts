import { ConvexError, v } from "convex/values";
import { mutation, query } from "./_generated/server";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { requireUser } from "./lib/auth";
import type { Doc } from "./_generated/dataModel";
import { eachDate, diffDays } from "../lib/dates";
import { localDateFromTimestamp } from "../lib/water";

const MAX_RANGE_DAYS = 366;

function isLocalDateString(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const probe = new Date(Date.UTC(year, month - 1, day));
  return (
    probe.getUTCFullYear() === year &&
    probe.getUTCMonth() === month - 1 &&
    probe.getUTCDate() === day
  );
}

type WaterDoc = {
  userId: string;
  date: string;
  at: number;
  ml: number;
};

type WaterEntry = Doc<"waterEntries">;

type ProfileShape = {
  glassMl: number;
  waterMax: number;
  timeZone: string;
};

type DbCtx = QueryCtx | MutationCtx;

/** Loads the profile for the signed-in user, or throws. */
async function requireProfile(
  ctx: DbCtx,
): Promise<{ userId: string; profile: ProfileShape }> {
  const userId = await requireUser(ctx);
  const profile = await ctx.db
    .query("profiles")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .unique();
  if (!profile) {
    throw new ConvexError("Set up your profile first");
  }
  return { userId, profile };
}

async function entriesForDay(
  ctx: DbCtx,
  userId: string,
  date: string,
): Promise<WaterEntry[]> {
  const entries = await ctx.db
    .query("waterEntries")
    .withIndex("by_user_date", (q) => q.eq("userId", userId).eq("date", date))
    .collect();
  return entries.sort((a, b) => a.at - b.at);
}

export const add = mutation({
  args: {
    at: v.number(),
    ml: v.number(),
  },
  handler: async (ctx, args) => {
    if (!Number.isFinite(args.at) || args.at <= 0) {
      throw new ConvexError("at must be a positive number");
    }
    if (!Number.isFinite(args.ml) || args.ml <= 0) {
      throw new ConvexError("ml must be a positive number");
    }
    const { userId, profile } = await requireProfile(ctx);
    const date = localDateFromTimestamp(args.at, profile.timeZone);
    const existing = await entriesForDay(ctx, userId, date);
    const total = existing.reduce((sum, entry) => sum + entry.ml, 0);
    if (total + args.ml > profile.waterMax * profile.glassMl) {
      throw new ConvexError("Daily water limit reached");
    }
    const entry: WaterDoc = {
      userId,
      date,
      at: args.at,
      ml: args.ml,
    };
    const id = await ctx.db.insert("waterEntries", entry);
    return await ctx.db.get("waterEntries", id);
  },
});

export const undoLast = mutation({
  args: { date: v.string() },
  handler: async (ctx, args) => {
    if (!isLocalDateString(args.date)) {
      throw new ConvexError("Enter a valid date (YYYY-MM-DD)");
    }
    const userId = await requireUser(ctx);
    const entries = await entriesForDay(ctx, userId, args.date);
    if (entries.length === 0) return null;
    const latest = entries[entries.length - 1];
    await ctx.db.delete("waterEntries", latest._id);
    return latest;
  },
});

export const remove = mutation({
  args: { id: v.id("waterEntries") },
  handler: async (ctx, args) => {
    const userId = await requireUser(ctx);
    const entry = await ctx.db.get("waterEntries", args.id);
    if (!entry || entry.userId !== userId) {
      throw new ConvexError("Not found");
    }
    await ctx.db.delete("waterEntries", args.id);
    return entry;
  },
});

export const day = query({
  args: { date: v.string() },
  handler: async (ctx, args) => {
    if (!isLocalDateString(args.date)) {
      throw new ConvexError("Enter a valid date (YYYY-MM-DD)");
    }
    const userId = await requireUser(ctx);
    return await entriesForDay(ctx, userId, args.date);
  },
});

export const range = query({
  args: {
    startDate: v.string(),
    endDate: v.string(),
  },
  handler: async (ctx, args) => {
    if (!isLocalDateString(args.startDate) || !isLocalDateString(args.endDate)) {
      throw new ConvexError("Enter valid dates (YYYY-MM-DD)");
    }
    if (args.startDate > args.endDate) {
      throw new ConvexError("startDate must not be after endDate");
    }
    if (diffDays(args.startDate, args.endDate) > MAX_RANGE_DAYS) {
      throw new ConvexError("Range is too long");
    }
    const userId = await requireUser(ctx);
    const rows = new Map(
      eachDate(args.startDate, args.endDate).map((date) => [
        date,
        { date, totalMl: 0, count: 0 },
      ]),
    );
    const entries = ctx.db
      .query("waterEntries")
      .withIndex("by_user_date", (q) =>
        q
          .eq("userId", userId)
          .gte("date", args.startDate)
          .lte("date", args.endDate),
      );
    for await (const entry of entries) {
      const row = rows.get(entry.date);
      if (!row) continue;
      row.totalMl += entry.ml;
      row.count += 1;
    }
    return [...rows.values()];
  },
});
