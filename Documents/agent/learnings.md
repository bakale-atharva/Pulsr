# Agent Learnings (Pulsr)

## Bklit Charts + Datamatics
- Installing a new Bklit chart (`npx shadcn@latest add @bklit/line-chart`) prompts to overwrite shared files (`lib/utils.ts`, `components/charts/tooltip/tooltip-box.tsx`, etc.) and appends default dark OKLCH `--chart-*` tokens inside `.dark` in `app/globals.css`. Run `yes n | npx shadcn@latest add @bklit/<name>` to add only missing files and run `git checkout -- app/globals.css` (or inspect `git diff app/globals.css`) so Datamatics `:root` chart variables are preserved.
- `LineChart` uses `scaleTime` with `Date` instances on `xDataKey`. Use `curveLinear` (`d3-shape`), `animate={false}`, `fadeEdges={false}`, `glow={false}`, and `markers={{ radius: 3, fill: "var(--foreground)", strokeWidth: 0, inactiveBlur: 0, enterBlur: 0, fadeOnHover: false }}` (`SeriesPointMarkerStyle` uses `radius`, not `size`).
- `ReferenceArea` returns `null` when `y1 === y2` (`clampRectToPlot` requires `height > 0`), so target ranges should supply distinct `y1` and `y2` bounds (e.g. `7000`–`10000` steps or `5`–`12` / `8`–`15` reps).

## React 19 + ESLint Rules
- `eslint-config-next` enables `react-hooks/set-state-in-effect` and `react-hooks/purity`. Never sync Convex query values or prop triggers into local state inside `useEffect`: derive display values from `{ queryValue, draft }` keyed by `date`/`id`, or remount a controlled timer subcomponent via `key={trigger?.key ?? 0}`.
- Keep `Date.now()` helpers at module scope if an inline handler triggers `react-hooks/purity`.

## Training Schedule & Shared Helpers
- `convex/tsconfig.json` does not define `@/*` path aliases. Any `lib/` module imported by `convex/` functions (such as `lib/health/heart-rate.ts` importing `../dates`) must use relative imports rather than `@/lib/...`. Always run `npx tsc -p convex/tsconfig.json` in addition to `npx tsc --noEmit` / `npm run build`.
- `planWeek = Math.floor(activeDays / 7) + 1` (week 1 starts at `activeDays = 0`, week 10 starts at `activeDays = 63`, week 16 starts at `activeDays = 105`). Use the same 1-indexed week math for week-off (`deload`) guidance.
- `formatClockTime(at, timeZone)` in `lib/water.ts` takes `(at, timeZone)` — always pass `profile.timeZone` rather than relying on runtime defaults.
- Container-query rule check: `grep -rnE '(^|[^@])(sm|md|lg|xl):'` verifies zero viewport breakpoints leaked into `@container/main` pages.

## Sleep & Timezones (Phase 5)
- Sleep stage typical ranges confirmed against Merck Manual Professional (`https://www.merckmanuals.com/professional/neurologic-disorders/sleep-and-wakefulness-disorders/approach-to-the-patient-with-a-sleep-or-wakefulness-disorder`): N1 (2–5%) + N2 (45–55%) = light 47–60%, N3 deep 13–23%, REM 20–25% of time asleep (excluding awake).
- Convert local `(YYYY-MM-DD, HH:MM)` in `profile.timeZone` to epoch ms using `Intl.DateTimeFormat` offset iteration (`localDateTimeToEpochMs`), and resolve segment clock strings across midnight by checking `[startLocalDate, startLocalDate + 1, endLocalDate]` (`resolveClockTimeInNight`) so browser OS timezones never skew waking-date assignment.
- For bedtime regularity across midnight, represent bedtimes as signed minutes from midnight (`hour >= 12 ? total - 1440 : total`, so 23:40 is `-20` and 00:20 is `+20`) before averaging and computing standard deviation.
- Bklit `<BarChart stacked>` stacks multiple `<Bar>` series cleanly with `lineCap="butt"`, `animate={false}`, and `--chart-1`/`--chart-2`/`--chart-3` tokens paired with a text legend.

## Today, Shortcuts, Manifest & Finish (Phase 7)
- `npx convex codegen --typecheck disable` regenerates `convex/_generated/api.d.ts` locally when adding new Convex modules (`convex/today.ts`, `convex/account.ts`) without a running `convex dev` deployment.
- React Compiler ESLint (`react-hooks/preserve-manual-memoization`) fails if a `useCallback` dependency lists an optional property (`toast?.date`) when the compiler infers the whole object (`toast`). Pass primitive values (like `date`) directly as callback arguments instead.
- All bars in the Datamatics "P" mark are top-aligned (`y = 0` on the 20×20 grid) in `components/datamatics/mark.tsx`, `app/icon.svg`, `app/apple-icon.png`, and `public/icons/icon-{192,512}.png`.
- Wrap `Providers` in `<MotionConfig reducedMotion="user">` (`motion/react`) so Motion-backed Bklit chart internals honor `prefers-reduced-motion` alongside the CSS rule in `app/globals.css`.
- In 2-col -> 4-col `FigureStrip`, use `odd:border-r @3xl/main:border-r @3xl/main:last:border-r-0` so the top-right cell in 2-column container layouts has no extra right border.

