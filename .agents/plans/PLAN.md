# Pulsr: build plan for OpenCode agents

## 1. Context

Pulsr is a private, phone-friendly health tracker for one person: sleep, calories, water and training. It is built around the owner's own numbers and workout plan. The repo is an untouched Next.js 16.5.3 starter (React 19.3, Tailwind 4, `cacheComponents` on, npm).

**OpenCode agents will build it.** They cannot open the owner's Claude artifact or this conversation, so everything needed is written here. Where this plan and an agent's memory disagree, this plan wins.

**Decided by the owner**
- Next.js, Clerk (sign-in), Convex (database), Datamatics design system.
- Charts from Bklit UI, installed through shadcn.
- Mobile scaling by container queries.
- Mi Fitness screenshots are read **on the device** and never sent to an AI company.
- Recipes use the USDA food database first, then a **free** AI model for gaps.
- **No billing, ever.**

**Out of scope:** direct Mi Fitness sync, deployment, social features, push notifications, medical advice.

## 2. First step after approval: the handoff package

Claude writes these into the repo, then stops. Agents build from them.

| File | Contents |
|---|---|
| `docs/plan.md` | This plan |
| `docs/design-direction.md` | The owner's full Datamatics document, word for word |
| `docs/workout-plan.md` | Section 6 below, plus the form, safety and recovery notes from the artifact |
| `AGENTS.md` | Links to all three, added **outside** the block `next dev` manages |

These files contain body stats and a birthday, so keep the repo private.

## 3. Phases and Velo issues

All issues are in Velo team **CORE**, project **Coding**, under the parent **CORE-121** Implement Fitness Tracker.

| Phase | Work | Velo issue | Needs |
|---|---|---|---|
| 1 | Foundation | **New sub-issue** under CORE-121: "Pulsr foundation" | none |
| 2 | Water | **CORE-127** Implement Hydration Tracker | 1 |
| 3 | Calories and recipes | **CORE-125** Implement Calorie Tracker | 1 |
| 4 | Training, steps, heart rate | **New sub-issue** under CORE-121: "Implement Training Tracker" | 1 |
| 5 | Sleep | **CORE-126** Implement Sleep Tracker | 1 |
| 6 | Screenshot import | **CORE-128** Implement import feature from MI Fitness | 4, 5 |
| 7 | Today screen and finish | **New sub-issue** under CORE-121: "Today screen and finish" | all |

**Working rules**
- One branch per phase, named after its issue, such as `core-127-hydration`. Put the issue ID in each commit: `CORE-127: add water heatmap`.
- Phases 2–5 can run in parallel after phase 1. Each touches only its own folders. Phase 1 creates the whole schema and navigation so they don't collide. A needed schema change is made on its own and merged first.
- Read `node_modules/next/dist/docs/` before writing Next.js code; this version differs from older ones. Check current docs (Context7 if available) for Clerk, Convex, shadcn and Bklit.
- Write tests first for everything in `lib/`.

### Keeping Velo up to date (required)

Velo is where the owner follows progress. An agent updates it **as it works**, not at the end.

**Once, before phase 1 (one agent only)**
1. Read CORE-121 and its sub-issues, so nothing is created twice.
2. Create the three missing sub-issues from the table above: team CORE, parent CORE-121, project Coding, state Todo, assigned to the owner like the existing ones. Write their new IDs into the table in `docs/plan.md`.
3. Write the matching phase into the description of each of the seven sub-issues, in this shape. Keep any text already there. Titles of existing issues stay as they are.

```md
**Phase 2 of 7: Water** · needs phase 1 · details: docs/plan.md, section 9
Branch: core-127-hydration

## Build
- [ ] one line per build step in the plan

## Done when
- [ ] one line per acceptance point in the plan
```
4. Add a phase list with sub-issue IDs to CORE-121, below its current description.

**While working on a phase**
| When | Update |
|---|---|
| Starting | State → In Progress. Comment: branch name and first step |
| A build step is finished and its tests pass | Tick its box and comment in 1–3 lines: what works now, commit hash, what's next |
| Blocked or waiting on the owner | Comment at once: what is needed and from whom. Leave it In Progress |
| The plan has to change | Comment with the reason, and update `docs/plan.md` in the same commit |
| Every "Done when" box is ticked | Comment with test results and anything not verified. State → Done |

- **Tick a box only after checking it.** If a check fails, say so in a comment.
- Updating a description replaces the whole text. Read the issue again just before editing, so a tick or an owner's note isn't lost.
- Never put keys, body stats, health values or screenshots in Velo.
- CORE-121 is already In Progress. Tick its phase as each sub-issue closes, and move it to Done only after phase 7 passes.
- If Velo can't be reached, carry on, note the missed updates in `docs/progress.md`, and post them once it's back.

## 4. Owner setup (agents must not handle secrets)

1. Create a Clerk app named Pulsr and turn on its Convex integration. Put its publishable and secret keys in `.env.local`.
2. Run `npx convex dev` once to create the Pulsr project.
3. In the Convex dashboard, set `CLERK_FRONTEND_API_URL`, `USDA_API_KEY` ([free key](https://fdc.nal.usda.gov/api-key-signup)), `OPENROUTER_API_KEY` ([free key](https://openrouter.ai/settings/keys)) and `OPENROUTER_MODELS`.
4. Use an OpenRouter account with **no credits and no card**.
5. Before phase 6, put Mi Fitness screenshots in `fixtures/private/` (git-ignored): at least 3 sleep nights, plus heart rate and steps.
6. After signing up, close Clerk sign-ups so nobody else can join.
7. **Connect Velo to OpenCode.** Its global config currently lists only `vercel` and `convex`, so agents can't update issues yet. Create an agent key in Velo and add Velo as an MCP server. Adding Context7 the same way is recommended.

## 5. Architecture

### Routes
`/` Today · `/sleep` · `/calories` · `/calories/recipes` · `/calories/recipes/[id]` · `/water` · `/training` · `/training/[date]` · `/settings` · `/welcome` (first run) · `/sign-in` · `/sign-up`

### Key files
| Path | Job |
|---|---|
| `proxy.ts` | `clerkMiddleware()`. Next 16 uses `proxy.ts`, not `middleware.ts` |
| `convex/auth.config.ts` | Provider with `domain: process.env.CLERK_FRONTEND_API_URL`, `applicationID: "convex"` |
| `components/providers.tsx` | Client component: `ConvexProviderWithClerk` and `next-themes` |
| `convex/lib/auth.ts` | `requireUser(ctx)`: returns the user ID or throws. **Every** public function calls it |
| `lib/dates.ts` | Local-date helpers |
| `lib/health/energy.ts`, `heart-rate.ts`, `sleep-reference.ts` | Pure formulas |
| `lib/training/plan.ts`, `schedule.ts`, `progression.ts` | Section 6 as typed data and rules |
| `lib/screenshot/ocr.ts`, `hypnogram.ts`, `mi-fitness.ts` | On-device reader |
| `components/datamatics/*` | Mark, SignalBand, StageGauge, TickBar, FigureStrip, PageHeader, rows, EmptyState |
| `components/charts/*` | Bklit source, restyled |

The sibling project `../Vanta` has a working `proxy.ts` and `auth.config.ts` to copy. Pages that read the session need `<Suspense>` because `cacheComponents` is on; see the bundled guide `authentication-with-cache-components.md`.

### Database (`convex/schema.ts`)
Every table has `userId` and an index on `["userId", "date"]`, or `["userId"]` where there is no date. `date` is the local day as `YYYY-MM-DD`. `at`, `startAt` and `endAt` are epoch milliseconds.

| Table | Fields |
|---|---|
| `profiles` | birthDate, hrFormula (`men` \| `women`), weightKg, bodyFatPct, planStartDate, glassMl (250), waterGoal (8), waterMax (10), surplusMin (200), surplusMax (400), calorieOverride?, timeZone |
| `bodyWeights` | date, kg, bodyFatPct? |
| `waterEntries` | date, at, ml |
| `dailyVitals` | date, steps?, avgHr?, source (`manual` \| `screenshot`), screenshotId? |
| `sleepNights` | date (**the day you woke up**), startAt, endAt, deepMin, lightMin, remMin, awakeMin, wakeups, segments `[{stage, startAt, endAt}]`, source, screenshotId? |
| `foods` | name, source (`usda` \| `ai` \| `manual`), fdcId?, per100g (nutrients) |
| `recipes` | name, servings, ingredients `[{foodId, label, grams}]`, notes?, archived |
| `mealEntries` | date, at, meal (`breakfast` \| `lunch` \| `dinner` \| `snack`), name, recipeId?, foodId?, servings?, grams?, nutrients, hasEstimate |
| `workoutSessions` | date, planDay (1–7), kind, status (`active` \| `done` \| `skipped`), startedAt, endedAt?, mobility `string[]`, notes? |
| `setLogs` | sessionId, date, at, exerciseId, variation, weightKg?, setNo, reps, warmup, toFailure, painful |
| `cardioLogs` | sessionId, date, at, activity, minutes, avgHr?, peakHr?, rounds?, mileSeconds? |
| `planPauses` | startDate, endDate, reason (`deload` \| `sick` \| `travel`) |

**Nutrients:** kcal, protein, carbs, fat, fibre, sugar, satFat (g), sodium, calcium, iron, potassium (mg). Each is a number or `null`. **Unknown is `null`, never 0**; totals containing one show "incomplete".

`mealEntries.nutrients` is a **snapshot**, so editing a recipe never changes past meals.

## 6. Workout plan data (complete copy from the artifact)

Source: the owner's "Workout Plan", based on Huberman's *Protocols*, chapter 2. Exercise picks are home-first with 5 kg dumbbells. 🏋 means gym or extra kit.

### 6.1 Profile and targets
Complete beginner. Goal: gain muscle. 53.7 kg, about 18% body fat, age 18, born 13 January 2008. Uses the men's heart-rate formula. No injuries.

```
LBM      = weightKg × (1 − bodyFat)         53.7 × 0.82 = 44.03 kg
BMR      = 370 + 21.6 × LBM                 ≈ 1,321
Training = BMR × 1.725 + 200…400            ≈ 2,480–2,680 kcal
Rest     = BMR × 1.375 + 200…400            ≈ 2,020–2,220 kcal
Protein  = LBM in lb × 1 g                  ≈ 97 g
```
Display calories rounded to the nearest 10. Day 3 and paused days are rest days; the other six are training days. These targets apply from day one, as the artifact's daily schedule says.

### 6.2 The seven-day sequence
Starts on any weekday. Keep the order.

| Day | Session | Mobility |
|---|---|---|
| 1 | Long, easy cardio | ✓ |
| 2 | Lift: legs | |
| 3 | Rest, walk only | ✓ |
| 4 | Lift: torso | |
| 5 | Medium cardio | |
| 6 | Short, intense cardio | ✓ |
| 7 | Lift: shoulders and arms | |

**Every day:** 7,000–10,000 steps, about an hour of walking. Walk 5–30 min after meals. When sitting long, move 5 min every 30 min or do seated calf raises.

### 6.3 Lifting days
`id` is the `exerciseId`. "→" is the progression, easiest first.

**Day 2: Legs**
| id | Muscle | Progression | Type | Sets |
|---|---|---|---|---|
| `quad-squat` | Quads | Goblet squat (5 kg) → Bulgarian split squat (5 kg each hand) → 🏋 barbell or hack squat | Compound | 2 |
| `quad-extension` | Quads | Sissy squat (bodyweight, hold support) → 🏋 leg extension | Isolation | 2 |
| `ham-rdl` | Hamstrings | Dumbbell Romanian deadlift → single-leg RDL | Compound | 2 |
| `ham-curl` | Hamstrings | Towel or slider leg curl (floor) → 🏋 lying leg curl | Isolation | 2 |
| `calf-standing` | Calves | Single-leg standing calf raise on a step, holding 5 kg | Isolation | 2 |
| `calf-seated` | Soleus | Seated calf raise, dumbbells on knees | Isolation | 2 |

**Day 4: Torso**
| id | Muscle | Progression | Type | Sets |
|---|---|---|---|---|
| `chest-press` | Chest | Push-up → feet-elevated push-up → 🏋 dumbbell bench press | Compound | 2 |
| `chest-fly` | Chest | Floor dumbbell fly | Isolation | 2 |
| `back-row-inverted` | Back | Inverted row under a sturdy table → 🏋 pull-up or lat pulldown | Compound | 2 |
| `back-row-db` | Back | One-arm dumbbell row (high reps) | Compound | 2 |
| `lat-pullover` | Lats | Dumbbell pullover, floor or bench | Isolation | 2 |
| `abs-leg-raise` | Abs/core | Lying leg raise → 🏋 hanging knee raise → L-sit → hanging pike | Core | 2–3 |
| `neck` (optional) | Neck | Bodyweight neck flexion and extension | Optional | 2 |

**Day 7: Shoulders and arms**
| id | Muscle | Progression | Type | Sets |
|---|---|---|---|---|
| `shoulder-press` | Shoulders | Dumbbell overhead press → pike push-up | Compound | 2 |
| `lateral-raise` | Shoulders | Dumbbell lateral raise (12–15+ reps) | Isolation | 2 |
| `rear-delt` (**must do**) | Rear delts | Bent-over dumbbell rear-delt fly → face pull with band or 🏋 cable | Isolation | 2 |
| `biceps-row` | Biceps | Underhand inverted row → 🏋 chin-up | Compound | 2 |
| `biceps-curl` | Biceps | Dumbbell curl or hammer curl | Isolation | 2 |
| `triceps-dip` | Triceps | Bench or chair dip → close-grip push-up | Compound | 2 |
| `triceps-extension` | Triceps | Overhead dumbbell triceps extension | Isolation | 2 |
| `abs-leg-raise` | Abs/core | Same progression as day 4 | Core | 2 |
| `forearms` (optional) | Forearms | Wrist curl + reverse wrist curl, 12–30 reps | Isolation | 3–4 total |

**Warm-up:** 5 min whole body: 25 air squats, 5 lunges per leg, 1 min jog on the spot, repeated. Then 1–2 easy sets of 4–10 reps per exercise. Percentage warm-ups don't apply to 5 kg dumbbells.

**Phase 1, break-in (weeks 1–3):** 2 sets of 10–12, stopping with about 5 reps in reserve. Never to failure. Focus on form, full range and slow lowering. Use it to test each exercise and drop any that hurts a joint.

**Phase 2, real training (week 4 on)**
- Every work set goes to failure in good form. Set 1: push 3–5 s past the stall. Set 2: stop at the stall.
- Reps: compound 5–12, isolation 8–15, up to 25–30 when 5 kg is light.
- Rest: compound 3–5 min, isolation 90 s–3 min, warm-up sets 1–2 min. The app has a rest timer.
- Session about 60 min; show a note past 80.

### 6.4 Progression rules for the app
| Situation | What the app does |
|---|---|
| Opening an exercise | Shows last session's variation, weight and reps as the target to beat |
| Both work sets at or above the ceiling (12 compound, 15 isolation) and a harder variation exists | Suggests the next variation. If it is 🏋, also offers staying at home up to 30 reps |
| Ceiling reached, no harder variation | Suggests more reps, up to 30 |
| External weight can go up | Suggests +5–10% |
| No increase in reps, weight or variation for 2 weeks | Suggests cutting one set |
| Still none after the next week | Suggests a week off |
| Joint pain marked | Suggests stopping that exercise today and swapping it |

These are suggestions. The app never changes the plan itself. Core moves use the isolation ceiling.

### 6.5 Cardio
Max heart rate: men `208 − 0.7 × age`; women `206 − 0.88 × age`.

| Day | Session | % of max | At age 18 |
|---|---|---|---|
| 1 | 45–75 min continuous, nose breathing, able to talk. Jog, brisk walk or hike | 60–70 | 117–137 bpm |
| 5 | 5 min warm-up, then 25–30 min moderately hard. Steady run | 75–85 | 147–166 bpm |
| 6 | 5–10 min warm-up, then one option below. Sprints, or 🏋 bike | 90–95 | 176–186 bpm |

- **Day 1 in break-in:** start at 15–25 min and add a few minutes a week toward 45–75. Days 5 and 6 use the low end of their ranges.
- **Day 6 options:** (A, default) 6–12 rounds of 30 s all-out, 60 s easy. (B) Cooper test: most distance in 12 min. (C) Best-effort mile about every 2 months: laps 1–3 at 85%, lap 4 at 95%. (D) Norwegian 4×4: 4 min hard, 4 min easy, 4 rounds.

### 6.6 Mobility (about 10 min, days 1, 3, 6)
| id | Movement | Dose |
|---|---|---|
| `sumo-squat-reach` | Deep sumo squat with twist and reach | 3 per side, hold 3–10 s |
| `hip-flexor` | Hip-flexor stretch, standing or kneeling | 3–4 per side, 10–30 s |
| `reverse-tabletop` | Reverse tabletop: fingers out → fingers back → straight-leg slide | Work toward a 10 s hold |
| `founder` | Founder pose | 1–2 reps, about 5 s |

### 6.7 Schedule, missed days and breaks
```
active days = days from planStartDate to date, minus paused days
planDay     = activeDays mod 7 + 1        (start date is day 1)
planWeek    = floor(activeDays / 7) + 1
```
- **Missed session:** mark it missed. Do **not** reshuffle the week. Long cardio can simply be skipped. Warn that leg day is the one not to skip.
- **Week off:** suggest from week 10 since the last one, urge by week 16. Starting it adds a `planPauses` row and the sequence resumes afterwards.
- **Sick:** no training; that pause counts as the week off.
- **Short sleep:** 1–2 h under 7 h for one night → "train, but don't go all-out". Two or more short nights in a row → "walk or stretch today".

## 7. Other health rules

**Water:** goal 8 glasses, up to 10, 250 ml each (editable). Reaching 8 is the goal met. The app never urges more than 10.

**Steps:** under 7,000, 7,000 good, 10,000 better.

**Sleep** (`lib/health/sleep-reference.ts`, each value stored with its source link)
| Reference | Value | Source |
|---|---|---|
| Total sleep, 18–60 | 7 h or more | [CDC](https://www.cdc.gov/sleep/about/index.html), read |
| Cycles | 4–6 a night, 80–100 min each | [NHLBI](https://www.nhlbi.nih.gov/health/sleep/stages-of-sleep), read |
| Timing | Deep mostly early, REM mostly late | NHLBI, read |
| Wakeups | Brief waking between cycles is normal | NHLBI, read |
| Deep / REM / light | About 13–23% / 20–25% / 47–60% | **Not confirmed.** Seen only in search summaries of a Merck table; [NCBI](https://www.ncbi.nlm.nih.gov/books/NBK526132/) blocked automated reading |

- Phase 5 must confirm the percentages at a source before showing them. If it can't, leave them out.
- Label them "typical range" and never pass/fail. Percentages are of time asleep, excluding awake time.
- No official wakeup limit was found, so compare wakeups only with the owner's own 14-night average.
- Estimated cycles = time asleep ÷ 90 min, labelled as an estimate.
- Show once on the page: "Watch sleep stages are estimates, not a diagnosis."

## 8. Design rules

Follow `docs/design-direction.md` in full. Copy its section 5 tokens into `app/globals.css` unchanged.

**Pulsr's own choices**
- **Signal band:** last 7 days, 48 half-hour slots a day. Set logs and cardio draw full height; meals and water draw three-quarter height at 55%. Real timestamps only.
- **Mark, a "P" in bars** (x, height, width on a 20×20 grid): (0,20,2) (3.5,11.5,1) (6,12,2) (9,12,2) (12,11.5,2) (15.5,10,1) (18,7.5,2). Also the favicon.
- **Status gauge:** rest = backlog, planned = unstarted, in progress = started, done = completed, missed = canceled.
- **Key block:** the plan position, such as `W04 D2`, beside the Training title.

**Container queries, not viewport breakpoints**
- The work field is `@container/main`, the top strip `@container/top`. Write the narrow layout first, then step up at `@xl/main` (36rem) and `@3xl/main` (48rem).
- They drive page titles (36 → 44 → 64px), gutters (12 → 24px), rows (44 → 40px), figure strips (2 → 4 columns), forms and detail columns.
- Chart panels, the hypnogram, the set logger and recipe rows are their own named containers. Charts set height, tick count and labels from that width.
- No `sm:`, `md:` or `lg:` in the work field. The only exceptions are those in section 8.3 of the design document: the sidebar sheet, its trigger, and overlays.

**Charts:** install with `npx shadcn@latest add @bklit/<name>`, after adding `"@bklit": "https://bklit.com/r/{name}.json"` under `registries` in `components.json`. Turn off glow, gradients and rounded bars, which Datamatics forbids. Each chart is a `<figure>` with a text summary, and shows an empty state, never sample data.

| Data | Chart |
|---|---|
| Night timeline | Custom SVG hypnogram, four lanes: awake, REM, light, deep. Bklit's Gantt works in days, not minutes |
| Stages over 14/30 nights | `bar-chart`, stacked, with text legend |
| Calories vs target | `bar-chart` with `reference-area` for the target range |
| Macros, water today | TickBar |
| Water and training consistency | `heatmap-chart` |
| Steps, heart rate, reps, body weight | `line-chart` with target lines |

## 9. Phase details

### Phase 1: Foundation · new sub-issue
**Build**
1. Install Clerk, Convex, shadcn (Base UI), `next-themes`, Motion, lucide, Vitest, `convex-test`. Add a `test` script.
2. Tokens, Geist fonts, dark default, theme toggle.
3. Auth: `proxy.ts`, providers, restyled sign-in and sign-up, `requireUser`.
4. The **complete** schema from section 5.
5. Shell: 240px sidebar that becomes a sheet, 48px top strip, all navigation links, placeholder pages with empty states.
6. Shared Datamatics components and the "P" mark.
7. `lib/dates.ts`, `energy.ts`, `heart-rate.ts`, with tests.
8. `/welcome` form and `/settings` for every `profiles` field. **Stats are typed in, never hard-coded.**

**Done when**
- A new user signs up, fills in the form and sees 2,480–2,680 / 2,020–2,220 kcal and 97 g protein.
- Signed-out visits redirect, and signed-out Convex calls throw.
- One user can't read another's rows.

### Phase 2: Water · CORE-127
**Build:** `convex/water.ts` (`add`, `undoLast`, `remove`, `day`, `range`); `/water` with ten tappable cells, a total in ml, undo, the day's entries with times, and a heatmap. Updates are optimistic.

**Done when**
- A tap shows instantly and survives a reload; undo removes the latest entry.
- The goal shows as met at 8; changing glass size doesn't alter past entries.
- A 23:59 entry stays on its own local day.
- A proper chart is incorporated in the app.

### Phase 3: Calories and recipes · CORE-125
**Build**
1. `convex/nutrition.ts` actions:
   - USDA search (`GET https://api.nal.usda.gov/fdc/v1/foods/search`) and detail (`/food/{fdcId}`). Cache results in `foods`. Nutrient IDs to confirm against a live response: energy 1008 (some foods use 2047/2048), protein 1003, carbs 1005, fat 1004, fibre 1079, sugar 2000, saturated fat 1258, sodium 1093, calcium 1087, iron 1089, potassium 1092.
   - OpenRouter: split pasted text into `[{label, grams}]`, and estimate nutrients per 100 g when USDA has no good match. Use a JSON schema and validate the reply.
2. **Free-only guard:** reject any model ID not ending in `:free` **before** the request. Try the `OPENROUTER_MODELS` list in order. Free on 20 Dec 2026 with structured output: `z-ai/glm-5.3:free`, `prime-intellect/intellect-4:free`, `nvidia/nemotron-3.5-super-vl:free`.
3. Limits are 20 requests a minute and 50 a day. On failure, say so plainly and open manual entry.
4. Send **recipe text only**: no name, email, sleep, weight or heart data. Free models may log what they receive, and the recipe form says so.
5. Recipe builder: paste or add ingredients, confirm each match, edit grams, set servings, see nutrition per serving and in total. AI values carry an `EST` label.
6. `/calories`: meals by day, log a recipe, a food, or a quick manual entry, target range for that day type, macros, 14/30-day chart.

**Done when**
- A recipe's total equals the sum of its ingredients, and per serving equals total ÷ servings.
- Editing a recipe leaves past meals unchanged.
- A paid model ID is refused in a test, with no network call made.
- With AI unavailable, a recipe can still be built by hand.
- An unknown nutrient shows as incomplete, not 0.

### Phase 4: Training · new sub-issue
**Build**
1. `plan.ts`, `schedule.ts` and `progression.ts` from section 6, with tests.
2. `convex/training.ts` and `convex/vitals.ts`.
3. `/training`: this week's seven rows with status, today's session, the next session, week number and phase.
4. `/training/[date]`: set logger with last time's numbers, variation picker, rest timer, warm-up list, joint-pain mark, optional exercises kept separate. Cardio logging with the target zone and interval timer. Mobility checklist.
5. Steps and average heart rate entry. Average daily heart rate is shown as a trend, **not** judged against cardio zones.
6. Charts: steps, heart rate, reps per exercise, consistency, body weight. Weekly check: average steps, sessions done and missed, body weight.

**Done when**
- All 22 exercise rows in 6.3 appear on the right day with the right sets.
- A full leg day can be logged on a phone-width screen.
- Zones change on 13 January.
- A missed day leaves the following days where they were; a week off shifts them by its length.

### Phase 5: Sleep · CORE-126
**Build**
1. `sleep-reference.ts`, after confirming the percentages (section 7).
2. `convex/sleep.ts`: one night per date, editable. Reject overlapping segments and ends before starts.
3. Entry form: start, end, deep, light, REM, awake, wakeups, plus a segment editor where blocks are added, dragged and typed.
4. `/sleep`: hypnogram, figure strip (asleep, deep, REM, wakeups), ranges with sources, 14/30-night trends, bedtime regularity.
5. The short-sleep rule from 6.7, exposed for Training and Today.

**Done when**
- A night from 23:40 to 07:10 is saved under the waking date.
- Stage totals without segments still save, and the timeline shows an empty state.
- Every range shown links to a source.

### Phase 6: Mi Fitness import · CORE-128
**Needs the owner's screenshots first. Nobody has checked the layout yet, so don't guess it.**

**Build**
1. Tesseract.js in a web worker, with worker, WASM and language files served from `public/`, not a CDN.
2. Read text: stage durations, start and end times, wakeups, average heart rate, steps.
3. Read the timeline: find the chart area, sample real colours from the fixtures, group pixel columns by colour and lane, and convert x-position to time using the start and end times.
4. Cross-check: blocks within 5% of each stage total, stages within 3 minutes of total time. Flag any mismatch.
5. Review screen, **always shown before saving**, with the screenshot beside editable values. Low-confidence values are marked and left for the owner to fill.
6. Saving the screenshot is optional, off by default, and goes only to the owner's Convex storage.

**Done when**
- Every fixture's values match numbers the owner confirmed, or are flagged. No wrong value goes unflagged.
- The network log shows no outside requests while reading.
- An unrelated image gives a clear message and opens manual entry.

### Phase 7: Today and finish · new sub-issue
**Build**
1. `/`: signal band; figure strip (calories, water, sleep, steps); today's session; quick-log for water, meal, sleep and steps without opening the menu.
2. Command palette and shortcuts: `⌘K`, `?`, `W` add water, and `G` then `T`, `S`, `C`, `W`, `R` for Today, Sleep, Calories, Water, Training.
3. JSON export of all data, and delete-all behind a typed confirmation.
4. Web app manifest and icons for the home screen.
5. Accessibility, reduced motion and light theme pass.

**Done when** section 10 passes in full. Then close this sub-issue and CORE-121.

## 10. Verification

- **Commands:** `npm run lint`, `npm test` and `npm run build` are clean after every phase.
- **Formula tests**
  - Energy for 53.7 kg at 18%: the figures in 6.1.
  - Zones at 18: 117–137, 147–166, 176–186. At 19: 117–136, 146–165, 175–185.
  - Schedule: day 1, day 8, week 4, across a pause, and across a month end.
- **Backend tests** (`convex-test`, `withIdentity`): signed-out and cross-user access fail for every function.
- **Container queries:** at one fixed desktop viewport, narrow only the work field to 350, 600 and 900px. Every screen reflows with no sideways page scroll. Search for stray `sm:`/`md:`/`lg:`.
- **In a browser**, at 375px, 768px and desktop, dark and light: log water, a full leg day, a recipe and meal, and a night; reload; confirm everything persists and charts match.
- **Design:** check each screen against sections 15 and 17 of the design document.
- **Privacy and cost:** only recipe text goes to OpenRouter, only ingredient names go to USDA, and nothing leaves the device while a screenshot is read; OpenRouter usage shows $0.
- Run the Next.js feedback pass described in `AGENTS.md`.