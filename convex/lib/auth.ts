import type { ActionCtx, MutationCtx, QueryCtx } from "../_generated/server";
import { ConvexError } from "convex/values";

type AuthCtx = QueryCtx | MutationCtx | ActionCtx;

/** Returns the authenticated Clerk user's subject, or throws. */
export async function requireUser(ctx: AuthCtx): Promise<string> {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) {
    throw new ConvexError("Not signed in");
  }
  return identity.subject;
}
