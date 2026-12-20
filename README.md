# Pulsr

A private, phone-friendly health tracker for sleep, calories, water and training. Pulsr is built around one person's own numbers and workout plan, with private sign-in, no billing and no social features.

## Status

Phase 1 (**Foundation**, CORE-150) is complete. The remaining phases are planned in [docs/plan.md](docs/plan.md).

| Phase | Work | Issue | Status |
|---|---|---|---|
| 1 | Foundation | CORE-150 | Done |
| 2 | Water | CORE-127 | Planned |
| 3 | Calories and recipes | CORE-125 | Planned |
| 4 | Training, steps, heart rate | CORE-151 | Planned |
| 5 | Sleep | CORE-126 | Planned |
| 6 | Mi Fitness import | CORE-128 | Planned |
| 7 | Today screen and finish | CORE-152 | Planned |

The foundation includes authentication, the complete Convex schema, the app shell and navigation, shared Datamatics components, profile setup and settings, calorie targets and heart-rate zone calculations, and placeholder screens for later phases.

## Stack

- **Framework:** Next.js 16.5.3 (App Router, Turbopack, Cache Components, Partial Prefetching), React 19.3
- **Styling:** Tailwind CSS 4 with container queries, Base UI, shadcn
- **Auth:** Clerk
- **Database:** Convex
- **UI utilities:** next-themes, Motion, lucide-react
- **Testing:** Vitest, convex-test
- **Package manager:** pnpm

## Getting started

### Prerequisites

- Node.js and pnpm
- A Clerk application wired to Convex
- A Convex project

### Environment

Create `.env.local` with the frontend keys (never commit it or share its values):

```bash
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=
NEXT_PUBLIC_CONVEX_URL=
```

Add the Clerk secret and Convex/Clerk auth values:

- `CLERK_SECRET_KEY` in `.env.local`
- `CLERK_FRONTEND_API_URL` in the Convex dashboard and local environment
- `USDA_API_KEY`, `OPENROUTER_API_KEY` and `OPENROUTER_MODELS` for the later food/recipe phases

### Run locally

```bash
pnpm install
pnpm dev
```

Run `pnpm backend` (`convex dev`) in a second terminal if the Convex deployment is not already running. Open [http://localhost:3000](http://localhost:3000).

## Scripts

| Command | Purpose |
|---|---|
| `pnpm dev` | Start the Next.js development server |
| `pnpm frontend` | Alias for `next dev` |
| `pnpm backend` | Start Convex dev |
| `pnpm build` | Production build |
| `pnpm start` | Start the production server |
| `pnpm lint` | Run ESLint |
| `pnpm test` | Run the Vitest suite once |
| `pnpm test:watch` | Run Vitest in watch mode |

## Project structure

- `app/` — routes, layout, global Datamatics tokens and the authenticated app shell
- `app/(app)/` — Today, Settings and placeholder routes for upcoming phases
- `app/welcome/` — first-run profile setup
- `app/sign-in/`, `app/sign-up/` — Clerk auth screens
- `components/datamatics/` — shared design-system components and the Pulsr mark
- `components/profile/` — profile form and live target/zone preview
- `components/shell/` — sidebar/sheet and top strip
- `convex/` — schema, auth config, queries/mutations and backend tests
- `lib/` — pure date, energy, heart-rate and profile-form helpers with tests
- `proxy.ts` — Clerk route protection
- `docs/` — [build plan](docs/plan.md), [design direction](docs/design-direction.md) and [workout plan](docs/workout-plan.md)

## Design

The interface follows Datamatics: pure black and white at data density, hairline rules, square corners, no shadows and no gradients. The active path is full inversion, and light is the exact inversion of dark. Screens scale with container queries so the work field reflows independently of the viewport. See [docs/design-direction.md](docs/design-direction.md).

## Privacy and conventions

- Health data is private. Never commit `.env.local` or anything in `fixtures/private/`.
- Mi Fitness screenshots are read on the device and never sent to an AI service.
- Recipes use USDA first and only **free** OpenRouter models (`:free`) for gaps. Never add billing.
- Only recipe text goes to OpenRouter, and only ingredient names go to USDA.
- Pulsr is not medical advice.
- Read [AGENTS.md](AGENTS.md) before contributing through an agent, and update the current phase's Velo issue as work progresses.
