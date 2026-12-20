Design Direction: Datamatics
A portable design system, taken from Velo and written so any project can adopt it. Drop this file into a repo (as DESIGN.md, or linked from CLAUDE.md / AGENTS.md) and build every screen against it.
Stack used to build it: Tailwind CSS v4, shadcn/ui (Base UI), Motion, Geist and Geist Mono, lucide-react icons. The rules work without that stack; the code samples assume it.

0. How to use this file
People: read sections 1 to 3 once. They explain the feel. Sections 4 onward are the reference you return to.
AI agents: treat every "Rule" and every item in section 17 (Do / Don't) as a hard constraint. When a request conflicts with a rule, follow the rule and say so. Section 19 is a short prompt block you can paste into a system prompt.
New project: copy section 5 (tokens) into your global stylesheet as it is. Then read section 16 to choose your signature motif. Don't copy Velo's barcode word for word if your product has no activity over time to show.

1. The world in one paragraph
Datamatics, named after Ryoji Ikeda's data-sublime installations. Pure black and white at data density. Hairline rules, square corners, monospace data, no shadows, no gradients, no accent colour. The user's own data is drawn as signal (bars, ticks, gauges), and the active path (whatever is focused, selected or primary) is shown by full inversion: a white block with black text in dark mode, a black block with white text in light mode. Dark is the default theme. Light is the exact inversion and just as first-class.
It deliberately refuses the common dark-mode SaaS default: grey panels, one brand accent, soft rounded cards with drop shadows. If a screen could be mistaken for a generic dashboard template, it is off-direction.

2. Principles
Signal, not decoration. Every visual mark encodes real data. If a bar, tick or gauge does not come from real values, it does not ship. Decorative fields must be labelled as illustration.
Inversion is the active path. One emphasis device, used everywhere and only for that: the focused row, the selected segment, the dragged card, the primary button, key blocks, your own chat messages.
Hairlines separate, nothing else. Layers are told apart by 1px rules. Never by shadows, blur, gradients or tinted panels.
Two voices. A tight grotesk (Geist) for language. A monospace (Geist Mono) for data. Anything that is an id, number, date, count, key or shortcut is mono. Prose is never mono.
Huge against tiny. Page titles are set very large and very tight (64px, -0.04em). Everything around them is small and dense (11 to 14px). The contrast in scale is the hierarchy.
Density with calm. Show a lot at once. Hierarchy comes from type, spacing and rules, not boxes or colour.
Fast beats complete. Optimistic updates and skeletons, never spinners. Motion is short and starts from an already readable state.
Keyboard first. Every daily action has a shortcut and a command-palette entry. Shortcut hints are shown in mono next to the action.
Truthful state. What is on screen is what the server holds. Live changes from others are announced with the signal flash, not slipped in silently.
Accessible by construction. WCAG 2.2 AA in both themes. Colour is never the only cue.

3. The three signature moves
Every Datamatics product has exactly three. Everything else stays quiet.
#
Move
What it is
Where it appears
1
The signal band
The product's own recent activity drawn as hairline bars (Velo: the last 7 days of issues created or completed, as a "barcode"). The logo mark is made of the same bars.
Top of the main working page; empty states show an empty band; the favicon.
2
Inversion
background: var(--foreground); color: var(--background)
The active path only (see principle 2).
3
The signal flash
When a live change from someone else lands on an element, that element inverts for about two frames (480ms, stepped) through a mix-blend-difference layer.
Rows, cards, any live record.


4. Brand mark recipe
The mark is the product's initial drawn as signal. Velo's is a V made of seven vertical bars falling to the centre and rising again.
```tsx
// A letter made of hairline bars; takes currentColor so it inverts with its container.
const BARS = [
  { x: 0, h: 20, w: 2 },
  { x: 3.5, h: 15, w: 1 },
  { x: 6, h: 10.5, w: 2 },
  { x: 9, h: 6, w: 2 },
  { x: 12, h: 10.5, w: 2 },
  { x: 15.5, h: 15, w: 1 },
  { x: 18, h: 20, w: 2 },
];


export function Mark({ size = 20 }: { size?: number }) {
  return (
    <svg aria-hidden viewBox="0 0 20 20" width={size} height={size} className="shrink-0" fill="currentColor">
      {BARS.map((b) => <rect key={b.x} x={b.x} y={0} width={b.w} height={b.h} />)}
    </svg>
  );
}
```

Mixed bar widths (1px and 2px) make it read as a barcode, not as a chart.
Wordmark: the product name in Geist 17px, weight 600, -0.03em, leading-none, 10px gap after an 18px mark.
Favicon and app icon: the same bars, ink on ground, no rounded tile behind them.
For another letter: keep a 20×20 grid, 5 to 9 bars, top-aligned, and let the bar heights trace the letter's silhouette.

5. Tokens (drop-in CSS, Tailwind v4)
Paste into app/globals.css (or your global stylesheet). Theme switching uses a .dark class on <html> (for example via next-themes with defaultTheme="dark").
@import "tailwindcss";
@import "tw-animate-css";          /* optional */
@import "shadcn/tailwind.css";     /* optional, if using shadcn */

@custom-variant dark (&:is(.dark *));

/*
 * Datamatics. Pure black and white at data density: hairline rules,
 * square corners, no shadows, no gradients. Greys are steps of one signal.
 * The only hue is five muted status tints, always paired with a non-colour cue.
 * The active path is full inversion. Light is the exact inversion of dark.
 */

@theme inline {
  --color-background: var(--background);
  --color-foreground: var(--foreground);
  --font-sans: var(--font-geist), ui-sans-serif, system-ui, sans-serif;
  --font-mono: var(--font-geist-mono), ui-monospace, monospace;
  --font-heading: var(--font-sans);
  --font-display: var(--font-sans);

  /* shadcn roles */
  --color-ring: var(--ring);
  --color-input: var(--input);
  --color-border: var(--border);
  --color-destructive: var(--destructive);
  --color-accent-foreground: var(--accent-foreground);
  --color-accent: var(--accent);
  --color-muted-foreground: var(--muted-foreground);
  --color-muted: var(--muted);
  --color-secondary-foreground: var(--secondary-foreground);
  --color-secondary: var(--secondary);
  --color-primary-foreground: var(--primary-foreground);
  --color-primary: var(--primary);
  --color-popover-foreground: var(--popover-foreground);
  --color-popover: var(--popover);
  --color-card-foreground: var(--card-foreground);
  --color-card: var(--card);
  --color-sidebar: var(--sidebar);
  --color-sidebar-foreground: var(--sidebar-foreground);
  --color-sidebar-primary: var(--sidebar-primary);
  --color-sidebar-primary-foreground: var(--sidebar-primary-foreground);
  --color-sidebar-accent: var(--sidebar-accent);
  --color-sidebar-accent-foreground: var(--sidebar-accent-foreground);
  --color-sidebar-border: var(--sidebar-border);
  --color-sidebar-ring: var(--sidebar-ring);
  --color-chart-1: var(--chart-1);
  --color-chart-2: var(--chart-2);
  --color-chart-3: var(--chart-3);
  --color-chart-4: var(--chart-4);
  --color-chart-5: var(--chart-5);

  /* Datamatics roles */
  --color-tile: var(--tile);           /* hover wash on rows */
  --color-tile-edge: var(--tile-edge);
  --color-chip: var(--chip);           /* quiet control fill */
  --color-rule: var(--rule);           /* section and frame hairlines */
  --color-faint: var(--faint);         /* separators, 14px+ text only */
  --color-urgent: var(--urgent);
  --color-state-backlog: var(--state-backlog);
  --color-state-unstarted: var(--state-unstarted);
  --color-state-started: var(--state-started);
  --color-state-completed: var(--state-completed);
  --color-state-canceled: var(--state-canceled);

  /* Square world: 2px on controls, nothing rounder except avatars. */
  --radius-sm: 1px;
  --radius-md: 2px;
  --radius-lg: 2px;
  --radius-xl: 2px;
  --radius-2xl: 2px;
  --radius-3xl: 2px;
  --radius-4xl: 2px;

  /* No depth system: layers separate by hairlines, never shadows. */
  --shadow-lift: 0 0 0 1px var(--rule);
  --shadow-press: none;

  /* Motion */
  --ease-out-expo: cubic-bezier(0.16, 1, 0.3, 1);
  --animate-signal: signal 480ms steps(1, end) forwards;
  @keyframes signal {
    0%       { opacity: 1; }
    35%      { opacity: 0; }
    55%      { opacity: 1; }
    75%, 100% { opacity: 0; }
  }
}

/* Light: the exact inversion of dark. */
:root {
  --radius: 2px;
  --background: #ffffff;
  --foreground: #000000;
  --tile: #f5f5f5;
  --tile-edge: #e6e6e6;
  --chip: #ebebeb;
  --card: #ffffff;
  --card-foreground: #000000;
  --popover: #ffffff;
  --popover-foreground: #000000;
  --primary: #000000;
  --primary-foreground: #ffffff;
  --secondary: #f0f0f0;
  --secondary-foreground: #000000;
  --muted: #f0f0f0;
  --muted-foreground: #5c5c5c; /* 6.7:1 on white */
  --faint: #8c8c8c;            /* 3.4:1, 14px+ text only */
  --accent: #f0f0f0;
  --accent-foreground: #000000;
  --destructive: #a8372a;      /* 6.4:1 on white */
  --border: #e0e0e0;
  --rule: #cccccc;
  --input: #8c8c8c;            /* control boundary, 3.4:1 */
  --ring: #000000;
  --urgent: #a8372a;
  --state-backlog: #8c8c8c;
  --state-unstarted: #8a7550;
  --state-started: #4f6a8f;
  --state-completed: #4e7a62;
  --state-canceled: #8c8c8c;
  --chart-1: #000000;
  --chart-2: #4f6a8f;
  --chart-3: #8a7550;
  --chart-4: #4e7a62;
  --chart-5: #8c8c8c;
  --sidebar: #ffffff;
  --sidebar-foreground: #000000;
  --sidebar-primary: #000000;
  --sidebar-primary-foreground: #ffffff;
  --sidebar-accent: #f0f0f0;
  --sidebar-accent-foreground: #000000;
  --sidebar-border: #cccccc;
  --sidebar-ring: #000000;
}

.dark {
  --background: #000000;
  --foreground: #ffffff;
  --tile: #0d0d0d;
  --tile-edge: #1a1a1a;
  --chip: #1a1a1a;
  --card: #000000;
  --card-foreground: #ffffff;
  --popover: #0a0a0a;
  --popover-foreground: #ffffff;
  --primary: #ffffff;
  --primary-foreground: #000000;
  --secondary: #141414;
  --secondary-foreground: #ffffff;
  --muted: #141414;
  --muted-foreground: #a3a3a3; /* 8.6:1 on black */
  --faint: #6b6b6b;            /* 3.9:1, 14px+ text only */
  --accent: #141414;
  --accent-foreground: #ffffff;
  --destructive: #e07a6c;      /* 7.0:1 on black */
  --border: #1f1f1f;
  --rule: #333333;
  --input: #737373;            /* control boundary, 4.4:1 */
  --ring: #ffffff;
  --urgent: #e07a6c;
  --state-backlog: #6b6b6b;
  --state-unstarted: #b8a27a;
  --state-started: #8aa3c7;
  --state-completed: #86b29a;
  --state-canceled: #4d4d4d;
  --chart-1: #ffffff;
  --chart-2: #8aa3c7;
  --chart-3: #b8a27a;
  --chart-4: #86b29a;
  --chart-5: #6b6b6b;
  --sidebar: #000000;
  --sidebar-foreground: #ffffff;
  --sidebar-primary: #ffffff;
  --sidebar-primary-foreground: #000000;
  --sidebar-accent: #141414;
  --sidebar-accent-foreground: #ffffff;
  --sidebar-border: #333333;
  --sidebar-ring: #ffffff;
}

/* The active path: full inversion. */
@utility inverted {
  background: var(--foreground);
  color: var(--background);
}

/* Data voice: monospace, tabular, slightly open. */
@utility data {
  font-family: var(--font-geist-mono), ui-monospace, monospace;
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.02em;
}

/* Section labels: small tracked uppercase mono. */
@utility signal-label {
  font-family: var(--font-geist-mono), ui-monospace, monospace;
  font-size: 11px;
  line-height: 1;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: var(--muted-foreground);
}

@layer base {
  * { @apply border-border outline-ring/50; }
  html {
    @apply font-sans;
    color-scheme: light;
    scrollbar-color: var(--rule) transparent;
    scrollbar-width: thin;
  }
  html.dark { color-scheme: dark; }
  body {
    @apply bg-background text-foreground;
    font-feature-settings: "tnum" 1, "ss01" 1;
    caret-color: var(--foreground);
  }
  ::selection { background: var(--foreground); color: var(--background); }
  :focus-visible { outline: 1px solid var(--ring); outline-offset: 2px; }
  a { text-underline-offset: 4px; text-decoration-thickness: 1px; }
}

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    transition-duration: 0.01ms !important;
  }
}
5.1 Fonts (Next.js)
```tsx
import { Geist, Geist_Mono } from "next/font/google";


const geist = Geist({ variable: "--font-geist", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });


// <html lang="en" suppressHydrationWarning className={`${geist.variable} ${geistMono.variable} h-full antialiased`}>
```

Outside Next.js: load Geist and Geist Mono from the geist npm package or Google Fonts and set the same two CSS variables.
5.2 Theme provider
next-themes with attribute="class", defaultTheme="dark", enableSystem. Dark is the default; respect a stored choice; offer a two-cell segmented toggle (section 9.7).

6. Colour
6.1 The neutral scale (dark → light values)
Token
Dark
Light
Use
background (ground)
#000000
#ffffff
The page. Every surface that is not a popover.
foreground (ink)
#ffffff
#000000
All primary text; every inverted block.
popover
#0a0a0a
#ffffff
Dialogs, menus, popovers, input fills. The one raised grey.
tile
#0d0d0d
#f5f5f5
Hover wash on rows.
chip / tile-edge
#1a1a1a
#ebebeb / #e6e6e6
Quiet control fills.
muted / secondary / accent
#141414
#f0f0f0
Ghost hover, secondary buttons.
border
#1f1f1f
#e0e0e0
Hairlines between rows.
rule
#333333
#cccccc
Hairlines around sections and frames.
input
#737373
#8c8c8c
Control outlines (3:1+ as a UI boundary).
faint
#6b6b6b
#8c8c8c
Separators, slashes, text 14px and larger only.
muted-foreground
#a3a3a3
#5c5c5c
Secondary text (AA at every size).

Two rule weights, one meaning each: border is quiet (between repeated items), rule is structural (sections, frames, the shell).
6.2 Status tints
Five small, desaturated tints are the only hues in the system. In Velo they are workflow states. In another product, map them to whatever lifecycle you have (draft → queued → running → done → cancelled; lead → contacted → in talks → won → lost).
Token
Dark
Light
Meaning
state-backlog
#6b6b6b
#8c8c8c
Not yet considered
state-unstarted
#b8a27a
#8a7550
Ready, not started
state-started
#8aa3c7
#4f6a8f
In progress
state-completed
#86b29a
#4e7a62
Done
state-canceled
#4d4d4d
#8c8c8c
Abandoned

Rule: tints are marks, never fills. They appear only as small cells, squares and gauge segments (7 to 9px). Never as a background behind text, never as a panel tint, never on their own: every tint is paired with a fill count (the stage gauge) or a text label.
6.3 Destructive / urgent
#e07a6c dark, #a8372a light. The only warm signal. It marks urgent priority, overdue dates, destructive buttons, errors and limits nearly reached. Keep it rare; if more than one or two things on a screen are destructive, something is wrong.
6.4 Charts
chart-1 is ink. chart-2…4 reuse the status tints, chart-5 is faint grey. Prefer single-series ink charts drawn as bars or ticks. Use tints only when you need to tell series apart, and then add a legend with text.
6.5 Named rules
The No-Accent Rule. There is no brand hue. Emphasis comes from inversion, weight and size.
The Exact Inversion Rule. Light swaps ground and ink and darkens the tints so they stay 3:1 as marks. Nothing else about the design changes between themes.
The Grey Is Signal Rule. Greys are steps between black and white, never tinted (no blue-grey, no warm-grey).
Photos are grayscale. Avatars and user images render with grayscale. Colour photos would bring in hue.

7. Typography
Two faces from one family.
Role
Face
Size / line height
Weight
Tracking
Notes
Page title
Geist
64px / 0.95
600
-0.04em
44px at medium widths, 36px on phones. Truncate, never wrap to three lines.
Record title (detail page)
Geist
34px / 40px
600
-0.035em
Editable titles on detail pages.
Empty / error title
Geist
20px / 28px
600
-0.02em


Section title
Geist
17px / 24px
600
-0.02em
Settings sections, panels.
Wordmark
Geist
17px / 1
600
-0.03em


Body
Geist
14px / 24px
400
0
Rows, dialogs, descriptions.
Sidebar item
Geist
13.5px
400/500
0


Small UI
Geist
13px
400
0
Secondary buttons, helper text.
Long-form Markdown
Geist
14.5px / 1.7
400
0
72ch measure.
Data
Geist Mono
12px / 16px
400
0.02em
ids, dates, estimates, counts, prices. tabular-nums.
Signal label
Geist Mono
11px / 1
400
0.18em, uppercase
Group headings, table heads, property labels, breadcrumbs.
Table head / meta
Geist Mono
11px / 20px
400
0.14em, uppercase
Column headers, page meta blocks.
Tiny scale
Geist Mono
10px
400
0.18em, uppercase
Axis scales under charts only.

Rules
The Data Voice Rule. If it is an identifier, a number, a date, a key or a shortcut, it is mono (data utility). Prose is never mono.
Tabular numerals everywhere. font-feature-settings: "tnum" is set on body.
Counts are zero-padded in labels: IN PROGRESS / 04, not In progress (4).
Dates are short, uppercase and mono: DUE 16 MAY, OVERDUE 02 MAY. Format with Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short" }).
Weights: 400 and 600 for Geist, plus 500 for small emphasis in UI (button text, names). No 700+ except the "!" in the urgent mark.
Sentence case for every title, button and label in Geist. Uppercase only through signal-label / mono metadata.

8. Layout and spacing
8.1 Spacing scale
Token
Value
Use
gutter (narrow)
12px (px-3)
Horizontal page padding below 48rem of work-field width
gutter
24px (px-6)
Horizontal page padding from 48rem up
row
40px (h-10)
Dense primary rows (44px on narrow widths for touch)
row-table
44px (h-11)
Rows in secondary tables
table head
36px (h-9)
Column header strip
top strip
48px (h-12)
Bar above the work field
section
32px
Space between major sections
page top
24px → 32px
Above page titles (pt-6 @3xl:pt-8)
cell gap
12px → 16px
Gap between row columns (gap-3 @xl:gap-4)

Tailwind's 4px scale is used throughout. Prefer 2, 3, 4, 5, 6 steps.
8.2 The shell
┌──────────────┬───────────────────────────────────────────────┐
│ ▮▯▮ Product  │  WORKSPACE / Org ▾                ◐  ⌘ Commands │  48px strip, rule below
│ [Search  ⌘K] ├───────────────────────────────────────────────┤
│              │                                               │
│ ○ My items GI│  Page Title  [KEY]          12 ITEMS · 7D 34  │  64px, tight
│ ▦ Projects GP│                                               │
│ ≡ Views      │  ┃┃ ┃ ┃┃┃  ┃ ┃┃ ┃┃┃┃ ┃  ┃┃ ┃ ┃┃┃ ┃┃  ┃ ┃┃┃ ┃┃ │  signal band, 64px
│ ⌕ Search   / │  MON  TUE  WED  THU  FRI  SAT  SUN        NOW │
│ ✦ Assist  ⌘J │  Overview   Board   Cycles                    │  underlined tabs
│              │ ──────────────────────────────────────────────│
│ TEAMS      + │  [Filter] [List|Board]               [+ New]  │
│ ▾ Eng    ENG │ ──────────────────────────────────────────────│
│   Issues     │  ▮▮▮▯▯ IN PROGRESS / 04                       │  group label
│   Cycles     │  ENG-12  ▮▮▮▯▯  ┃┃┃  Title of record   ● 22px │  40px rows
│              │  ENG-14  ▮▮▮▯▯  ┃┃   Another record    ○      │
│ ⚙ Settings   │                                               │
│ (●) Name     │                                               │
└──────────────┴───────────────────────────────────────────────┘
  240px, rule      work field: @container/main, edge to edge
Flush. The sidebar is 240px (15rem), separated from the work field by a single rule hairline. No card around the work field, no inset, no rounded window.
Top strip: 48px, rule hairline below. Left: WORKSPACE signal label, a faint /, then the org/workspace switcher. Right: theme toggle and a Commands ⌘K outlined button.
Work field: edge to edge, @container/main. Content runs full width; only long-form text has a measure.
Detail pages: content column + a 320px properties column behind a vertical rule hairline.
Settings sections: two columns (260px title and description, then controls), stacked, each closed by a rule.
8.3 Container queries, not viewport breakpoints
Layout inside the app responds to the work field's width, not the viewport, so it behaves the same whether the sidebar is open or closed.
Mark the work field @container/main and the top strip @container/top.
Use @xl/main: (36rem) where you would write sm:, and @3xl/main: (48rem) where you would write md: or lg:.
Only the sidebar (which becomes a sheet below the md viewport), its trigger, and portaled overlays (dialogs, sheets, popovers) use viewport breakpoints.
8.4 Narrow widths
Rows drop secondary columns (status gauge, labels, due date) and grow to 44px for touch.
Figure strips fold into ruled grids (2 columns).
Page tabs scroll sideways with hidden scrollbars.
Boards snap column by column (snap-x snap-mandatory, columns minmax(min(280px,85cqw),1fr)); on touch a long press (250ms) picks a card up.
Shortcut hints hide on coarse pointers (pointer-coarse:hidden).
Page titles step 64 → 44 → 36px.

9. Components
Every recipe below uses the tokens and utilities from section 5.
9.1 Buttons
Variant
Spec
Primary
bg-primary text-primary-foreground (an ink block), 36px tall, px-3.5, 2px corners, 14px weight 500. Hover: bg-primary/85.
Outline
1px rule border on transparent; hover and aria-expanded: border and text go to foreground.
Secondary
bg-secondary; hover mixes 5% foreground in.
Ghost
Text only; hover bg-muted.
Destructive
1px destructive/50 border, destructive text, transparent; hover fills destructive with background text.
Link
Underline offset 4px, 1px thickness.

Sizes: xs 24px, sm 32px (13px text), default 36px, icons 28 to 36px squares. Focus on every variant is a 1px ring outline offset 2px. Disabled is 50% opacity, no pointer events.
const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center rounded-lg border border-transparent text-sm font-medium whitespace-nowrap transition-all outline-none select-none focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary/85",
        outline: "border-rule bg-transparent hover:border-foreground hover:text-foreground aria-expanded:border-foreground aria-expanded:text-foreground",
        secondary: "bg-secondary text-secondary-foreground hover:bg-[color-mix(in_oklch,var(--secondary),var(--foreground)_5%)]",
        ghost: "hover:bg-muted hover:text-foreground aria-expanded:bg-muted dark:hover:bg-muted/50",
        destructive: "border-destructive/50 bg-transparent text-destructive hover:bg-destructive hover:text-background",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "h-9 gap-2 px-3.5",
        xs: "h-6 gap-1 px-2 text-xs [&_svg:not([class*='size-'])]:size-3",
        sm: "h-8 gap-1.5 px-3 text-[13px] [&_svg:not([class*='size-'])]:size-3.5",
        icon: "size-8",
        "icon-sm": "size-7",
        "icon-lg": "size-9",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);
(rounded-lg resolves to 2px because the radius scale is capped.)
9.2 Inputs, textareas, selects
36px tall, 1px input border, 2px corners, popover fill (dark: input/30), 14px text, px-3.
Placeholder in muted-foreground. Focus: border goes to ring.
Invalid: destructive border, error text below in 13px destructive.
Field labels are signal-labels above the control, 8px gap.
Search hero input: one large 22px input with no box, only a bottom hairline (rule) that turns ink on focus.
9.3 Key block (inverted chip)
An identifier shown as a typeable coordinate: inverted data h-6 px-2 text-[12px] font-medium inline-flex items-center. Used next to a page title (team key, project code, environment name). Only one per header.
9.4 Keyboard hints
<kbd className="data text-[11px] opacity-60 pointer-coarse:hidden">⌘K</kbd>. They sit ml-auto in nav rows and buttons, take currentColor at 60%, and invert with an active row. Two-key sequences are spaced: G I.
9.5 Page header
```tsx
<header className="pt-6 @3xl/main:pt-8">
  <div className="px-3 @3xl/main:px-6">
    {/* optional breadcrumb: signal-label link with a 14px ArrowLeft, mb-4 */}
    <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
      <div className="flex min-w-0 items-end gap-4">
        <h1 className="min-w-0 truncate text-[36px] leading-[0.95] font-semibold tracking-[-0.04em] @md/main:text-[44px] @3xl/main:text-[64px]">
          {title}
        </h1>
        <span className="inverted data mb-1.5 inline-flex h-6 items-center px-2 text-[12px] font-medium">{key}</span>
      </div>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <div className="data text-[11px] leading-5 tracking-[0.14em] text-muted-foreground uppercase @3xl/main:text-right">
          {meta /* e.g. "128 ITEMS<br/>34 EVENTS / 7D" */}
        </div>
        {actions}
      </div>
    </div>
  </div>
  {signal && <div className="mt-6">{signal}</div>}
  <nav className="mt-4 flex gap-6 overflow-x-auto border-b border-rule px-3 [scrollbar-width:none] @3xl/main:px-6">
    {tabs.map((t) => (
      <a aria-current={t.active ? "page" : undefined}
         className={`-mb-px shrink-0 border-b py-3 text-[14px] ${t.active ? "border-foreground text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"}`}>
        {t.label}
      </a>
    ))}
  </nav>
</header>
```

Order is always: breadcrumb → big title + key block → meta and actions on the right → signal band → tabs on a rule.
9.6 Tabs
Text links sitting on the header's bottom rule. The active tab carries a 1px ink underline that overlaps the rule (-mb-px border-b border-foreground). No pills, no filled backgrounds.
9.7 Segmented control
For two to four mutually exclusive options (List / Board, Light / Dark, Week / Month).
```tsx
<div role="radiogroup" aria-label="Layout" className="flex border border-rule">
  {options.map((o) => (
    <button role="radio" aria-checked={value === o}
      className={`data h-8 px-3 text-[12px] uppercase ${value === o ? "inverted" : "text-muted-foreground hover:text-foreground"}`}>
      {o}
    </button>
  ))}
</div>
```

9.8 Data table / list rows
The core of every screen. Full width, hairline under each row, no zebra striping, no cards.
export const TABLE = "mb-12 flex flex-col";
export const TABLE_HEAD =
  "data h-9 items-center border-b border-rule px-3 text-[11px] tracking-[0.14em] text-muted-foreground uppercase @3xl/main:px-6";
export const TABLE_ROW =
  "group relative items-center border-b border-border px-3 hover:bg-tile focus-visible:bg-foreground focus-visible:text-background focus-visible:outline-none @3xl/main:px-6";
/** Secondary text inside a row that must invert with it. */
export const ROW_MUTED = "text-muted-foreground group-focus-visible:text-background";
Each page adds its own grid grid-cols-[…] template to TABLE_HEAD and TABLE_ROW, so header and rows line up.
Hover: tile wash. Focus (keyboard J/K, Tab) inverts the whole row, and every child inverts with it: muted text uses group-focus-visible:text-background, and marks draw in currentColor.
Column order for a record row: id (mono, muted) · status gauge · priority · title + labels · due · estimate · owner avatar. Fixed columns on the right are mono and muted; the title is the only Geist text.
Finished records (done, cancelled) show their title in muted-foreground.
Rows are <a>/<Link> elements with a data-row attribute, so keyboard shortcuts can find the focused row.
Velo's issue row grid:
grid h-11 grid-cols-[minmax(52px,auto)_14px_minmax(0,1fr)_auto] gap-3
@xl/main:h-10 @xl/main:grid-cols-[84px_56px_14px_minmax(0,1fr)_auto] @xl/main:gap-4
9.9 Group heading
NAME / 04 in the signal-label voice, preceded by the group's gauge.
```tsx
<h2 className="signal-label flex items-center gap-3">
  <StageGauge type={type} />
  <span className="truncate text-foreground">{name}</span>
  <span aria-label={`${count} items`}>/ {String(count).padStart(2, "0")}</span>
</h2>
```

Groups are opened by a rule hairline and the label, with 16px above and 8px below.
9.10 Stage gauge (status mark)
A fixed-scale five-cell gauge. Same width on every row, so progress compares at a glance without reading the label.
```tsx
const STAGES = ["backlog", "unstarted", "started", "completed"] as const;


export function StageGauge({ type }: { type: string }) {
  const index = STAGES.indexOf(type as (typeof STAGES)[number]);
  const filled = type === "completed" ? 5 : index + 1;
  const canceled = type === "canceled";
  const tint = `var(--state-${type})`;
  return (
    <span role="img" aria-label={label(type)} className="inline-flex shrink-0 gap-[2px]">
      {[0, 1, 2, 3, 4].map((cell) => (
        <span key={cell} className="h-[7px] w-[9px]" style={{
          background: canceled && cell === 0
            ? `repeating-linear-gradient(135deg, ${tint} 0 1px, transparent 1px 3px)`
            : cell < filled ? tint : "color-mix(in srgb, currentColor 16%, transparent)",
          boxShadow: canceled && cell === 0 ? `inset 0 0 0 1px ${tint}` : undefined,
        }} />
      ))}
    </span>
  );
}
```

Backlog fills 1, unstarted 2, started 3, completed 5; cancelled is one hatched cell. Empty cells are 16% of currentColor, so they invert with the row.
9.11 Priority ramp
Three 2px bars of rising height (4, 8, 12px) in currentColor. High fills three, medium two, low one, none is all rule. Urgent is a solid 14px urgent square with a mono bold "!" in background colour.
```tsx
export function PriorityRamp({ priority }: { priority: 0 | 1 | 2 | 3 | 4 }) {
  if (priority === 1) {
    return <span role="img" aria-label="Urgent"
      className="data grid size-3.5 place-items-center bg-urgent text-[9px] leading-none font-bold text-background">!</span>;
  }
  const filled = priority === 0 ? 0 : 5 - priority;
  return (
    <span role="img" aria-label={LABELS[priority]} className="inline-flex h-3 items-end gap-[2px]">
      {[4, 8, 12].map((h, i) => (
        <span key={h} className={`w-[2px] ${i < filled ? "bg-current" : "bg-rule"}`} style={{ height: h }} />
      ))}
    </span>
  );
}
```

9.12 Labels / tags
Not pills. A 7px colour square followed by the name in 11px mono muted text: data inline-flex items-center gap-1.5 text-[11px] text-muted-foreground. User-chosen label colours are allowed only in that 7px square.
9.13 Due date
DUE 16 MAY in 12px mono uppercase. If the date has passed and the record is open, the word becomes OVERDUE in destructive; the date itself stays ink.
9.14 Avatars
20 to 22px in rows, 32px in the profile row. People are round (the only round element in the system); agents/bots are square with 2px corners, so the difference reads without colour.
ring-1 ring-rule. Photos are grayscale.
Fallback initials: mono, white, on one of four greys (#262626 #3d3d3d #525252 #171717) chosen by hashing the user id. Font size max(9px, size × 0.36).
Unassigned: an empty dashed circle in input.
Member stacks overlap by 6px with a background ring between them.
9.15 Progress (tick bar)
A row of hairline ticks instead of a filled bar. 24 ticks for progress, 40 for usage meters.
```tsx
<div role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}
     className="flex h-3 min-w-16 flex-1 items-stretch justify-between">
  {Array.from({ length: 24 }, (_, i) => (
    <span key={i} className={`w-px ${i < filled ? "bg-current" : "bg-rule"}`} />
  ))}
</div>
<span className="data w-24 text-[11px] opacity-70">{done}/{total} · {percent}%</span>
```

Used ticks draw in currentColor (so they invert with a row), or destructive at 90%+ of a limit.
9.16 Figure strip (key facts)
Facts render as equal cells divided by vertical hairlines: a signal label over a large mono value.
┌──────────────┬──────────────┬──────────────┬──────────────┐
│ ISSUES       │ DONE         │ POINTS       │ ENDS         │  signal-label
│ 128          │ 74%          │ 42p          │ 16 MAY       │  mono 28px, tight
└──────────────┴──────────────┴──────────────┴──────────────┘
grid grid-cols-2 @3xl/main:grid-cols-4 border-y border-rule, cells px-6 py-4 border-r border-rule last:border-r-0, value data text-[28px] leading-none tracking-[-0.02em] mt-3. On narrow widths it folds to two columns with horizontal rules between.
9.17 The signal band (signature)
A 64px band between two rule hairlines, drawn from real timestamps only.
```tsx
<figure aria-label={`${events} items created or completed in the last 7 days`} className="px-3 @3xl/main:px-6">
  <div className="relative h-16 overflow-hidden border-y border-rule">
    {/* faint scan lines keep the field alive on quiet weeks */}
    <div aria-hidden className="absolute inset-0 opacity-40"
      style={{ background: "repeating-linear-gradient(90deg, var(--border) 0 1px, transparent 1px 6px)" }} />
    <svg aria-hidden viewBox={`0 0 ${BUCKETS} 100`} preserveAspectRatio="none" className="absolute inset-0 size-full text-foreground">
      {created.map((n, i) => n > 0 && <rect key={`c${i}`} x={i} y={25} width={Math.min(1, 0.35 * n)} height={75} fill="currentColor" opacity={0.55} />)}
      {completed.map((n, i) => n > 0 && <rect key={`d${i}`} x={i + 0.5} y={0} width={Math.min(1, 0.35 * n)} height={100} fill="currentColor" />)}
    </svg>
  </div>
  <figcaption className="signal-label flex justify-between pt-2 text-[10px]">
    {days.map((d) => <span key={d}>{d}</span>)}
    <span className="text-foreground">Now</span>
  </figcaption>
</figure>
```

7 days × 48 buckets (one slot per 30 minutes) = 336 bar slots.
"Output" events (completions) draw full height in ink; "input" events (creations) draw three quarters at 55% opacity, so the rhythm of work in and work out reads at a glance.
Bar width grows with the count in the bucket, capped at one slot.
figure carries an aria-label summary; the SVG itself is aria-hidden.
While loading, show the scan lines only. Never fill with placeholder bars.
9.18 Signal flash (live change)
```tsx
"use client";
import { useState } from "react";


/** Inverts its relative parent for ~2 frames whenever `signature` changes after first render. */
export function SignalFlash({ signature }: { signature: string }) {
  const [initial] = useState(signature);
  if (signature === initial) return null;
  return (
    <span key={signature} aria-hidden
      className="pointer-events-none absolute inset-0 animate-signal bg-white opacity-0 mix-blend-difference" />
  );
}
```

Put it inside a relative row or card. Build signature from the fields a teammate can change ([title, status, priority, owner].join("|")). Reduced motion collapses it to nothing.
9.19 Board / kanban
Columns are hairline lanes: border-r border-border px-3 pt-4 last:border-r-0, headed by the group heading (9.9). No column background.
Cards: border border-rule bg-background, hover border-input, focus inverts the card. Inside: mono id + gauge (right) on top, 14px/20px title weight 500, optional two-line muted summary, then a footer strip border-t border-border px-3.5 py-2 with mono owner, estimate, due.
The card being dragged is inverted. Drop targets get a 1px ink dashed outline, not a tint.
9.20 Sidebar
240px, sidebar background (= ground), rule hairline on the right.
Header: mark + wordmark, then a full-width search button (h-8 border border-sidebar-border px-2.5 text-[13px] text-muted-foreground, hover border input) with ⌘K hint.
Items: 32px rows at 13.5px, 16px muted lucide icons, mono shortcut hints on the right. The current page inverts (sidebar-primary / sidebar-primary-foreground). 1px gaps between items.
Group headings are signal-labels (TEAMS) with a small + icon button on the right.
Collapsible groups show their key in 11px mono muted on the right; the chevron rotates -90° when closed (200ms).
Footer: Settings item, then a profile row behind a border-t: 32px grayscale avatar, 13px name weight 500, 11px mono muted email.
Below the md viewport it becomes a sheet from the left.
9.21 Top strip
48px, border-b border-rule. Left: WORKSPACE signal label → faint mono / → workspace switcher (13.5px weight 500, ghost hover). Right: theme segmented toggle, then a Commands outline button (h-8 border border-rule px-3 text-[13px], ⌘K hint).
9.22 Command palette
Centred dialog, about 640px wide, popover fill, 1px rule ring, no shadow, no radius.
Input row at the top with a bottom border and no box around the input; 15px text.
Groups headed by signal-labels; items 36px, muted icon, label, mono shortcut hint on the right. The highlighted item inverts.
Empty result: one muted line, "No matches for "…"".
9.23 Dialogs, sheets, popovers, menus, tooltips
Surface: popover. Frame: 1px rule ring. Corners: none on dialogs and sheets, 2px at most on popovers and menus. No shadow, no backdrop blur. Overlay: bg-black/60 (both themes).
Dialog title: 17px weight 600 -0.02em. Description: 14px muted. Footer: actions right-aligned, primary last, behind a border-t.
Menu items: 32px, 13.5px, highlighted item inverts; destructive items in destructive text.
Tooltips: inverted (ink block, ground text), 12px, 2px corners, small rotated square arrow in ink.
Toasts (sonner): popover fill, rule frame, square, bottom-right. Errors get a destructive left rule, not a red background.
Third-party auth / billing widgets (Clerk etc.) are restyled to match: shadow-none border border-rule, radius 2px, colours mapped to the tokens.
9.24 Empty state
A ruled frame topped by an empty signal band (the band with no events).
```tsx
<div className="max-w-xl border border-rule">
  <div aria-hidden className="h-8 border-b border-rule opacity-60"
    style={{ background: "repeating-linear-gradient(90deg, var(--border) 0 1px, transparent 1px 6px)" }} />
  <div className="p-6">
    <h2 className="text-[20px] leading-7 font-semibold tracking-[-0.02em]">{title}</h2>
    <p className="mt-2 max-w-[60ch] text-[14px] leading-6 text-muted-foreground">{body}</p>
    <div className="mt-5">{action}</div>
  </div>
</div>
```

Copy says what is missing and what to do: "No issues in this view. Clear a filter or create one with C."
9.25 Error state
Same frame with a destructive border instead of rule. Title says what happened in plain words, body says what to do, action is "Try again" (outline) plus a secondary link. Never show a raw stack trace; show an error code in mono muted if useful.
9.26 Upgrade / gated feature prompt
Same frame with an ink (foreground) border: title "X is on Pro", one sentence on what it does, a primary button "See Pro in Billing". Compact form is one inline line: muted sentence + underlined ink link.
9.27 Loading skeletons
Skeletons mirror the real layout (same row heights, same column grid) with bg-muted blocks and animate-pulse. Never a centred spinner for page content. For a pending AI reply, use three 2px bars pulsing in mono beside a THINKING signal label.
9.28 Assistant / chat
Your messages: inverted blocks aligned right, max-w-[85%] px-3.5 py-2 text-[14px] leading-6.
Replies: no bubble; text behind a 1px rule left border, pl-3.5.
Proposed actions (anything the AI wants to change): a frame with an ink border while pending, a quiet border frame once resolved; rejected lines are struck through and muted. Approve (primary) and Reject (outline) buttons. The AI never applies a change without the user confirming.
Usage meter: 40-tick bar + 12/50 TODAY in mono; destructive at 90%+.
9.29 Markdown
14.5px Geist, 72ch measure, 1.7 line height. Headings in Geist 600 with tight tracking. Inline code and code blocks in Geist Mono 13px on muted, square. Links underlined 1px with a 4px offset. Blockquotes: 1px rule left border, muted text. Tables follow section 9.8. Horizontal rules are rule hairlines.
9.30 Settings page section
┌───────────────────────────┬──────────────────────────────────────┐
│ Section title (17px/600)  │  LABEL                                │
│ One or two sentences of   │  [ input ........................ ]   │
│ muted description.        │  LABEL                                │
│ (260px)                   │  [ select ▾ ]          [ Save ]       │
├───────────────────────────┴──────────────────────────────────────┤  rule
Stacks to one column on narrow widths. Danger zone: the same section with destructive buttons only; the frame stays rule.
9.31 Auth pages
Centred, 400px column, mark + wordmark on top, the auth widget restyled to tokens below. These pages, plus onboarding and empty first-run screens, are allowed more of the world: a larger signal field (an illustrative band, labelled as such in aria-label), a big tight headline, an inverted moment. Dense working screens are not.

10. Iconography
lucide-react, 16px (size-4) by default, 14px (size-3.5) in small controls and labels, stroke 2 (default).
Icons in navigation and menus are text-muted-foreground; they go to ink with the active row.
Decorative icons are aria-hidden; icon-only buttons have an aria-label.
Do not use icons as the only label for a primary action. Do not use coloured or filled icon sets.
Domain marks (gauge, ramp, ticks, bars) are hand-built from rects in currentColor, not icons.

11. Motion
One grammar: short, exponential ease-out, and always starting from a readable state.
export const EASE_OUT_EXPO = [0.16, 1, 0.3, 1] as const;
export const DURATION = {
  fast: 0.12, // hover, press, small state flips
  base: 0.2,  // entrances, list reorders, panels
} as const;
Entrances: fade from 60% opacity with a 4px rise, 200ms. Never from 0% opacity: content must be readable even if the animation never runs.
List reorders: Motion layout="position" on rows, 200ms; leaving rows fade to 0. Wrap lists in <AnimatePresence initial={false}>.
Hover and colour: 120ms or Tailwind's default transition-colors.
Signal flash: 480ms stepped, mix-blend-difference (9.18). This is the only "loud" motion.
Chevron rotation: 200ms.
Banned: bounces, springs with overshoot, parallax, scroll-jacking, scale-up modals, shimmer gradients, animated gradients.
prefers-reduced-motion: every animation and transition collapses to 0.01ms (global rule in section 5); Motion components check useReducedMotion() and skip initial/layout.

12. Interaction and keyboard
Command palette on ⌘K / Ctrl+K, and a search button in the sidebar that opens it.
Single-key actions on the focused row (C create, S status, A assign, P priority, L label, E edit, Delete…), disabled while typing in an input.
G-prefixed navigation: G I my items, G P projects, and so on.
J / K move focus between rows; focus is the inverted row. Enter opens; Esc goes back or closes.
/ focuses search; ? opens a shortcuts sheet (a two-column table: action in Geist, keys as mono kbd).
Every shortcut also has a palette entry and a visible hint. Nothing requires hover to discover.
Optimistic updates for every write; reconcile silently on success, toast plainly on failure and roll back.

13. Accessibility
WCAG 2.2 AA in both themes is a hard requirement. All contrast pairs in section 6 are checked: muted-foreground passes AA at any size; faint only for text 14px and up and for non-text marks; input meets 3:1 as a control boundary; tints meet 3:1 as UI marks.
Focus is always visible: 1px ring outline, 2px offset, or full inversion on rows. Never outline: none without a replacement.
Colour is never alone: status = tint + gauge fill count + accessible label; priority = bar count + label; overdue = the word "OVERDUE"; agent vs person = shape.
Marks are images with names: gauges, ramps, avatars use role="img" + aria-label; progress uses role="progressbar"/role="meter" with values; charts are <figure> with a text summary.
Live regions: chat transcripts aria-live="polite"; pending states role="status".
Touch: rows grow to 44px below 36rem; tap targets at least 36px; long-press to drag.
Selection colour is inverted ink, so selected text stays readable.

14. Voice and copy
Plain, short, specific. Say what happened and what to do next. "Couldn't save the title. Check your connection and try again."
Sentence case everywhere in Geist; uppercase only in mono labels.
Buttons are verbs: "Create issue", "Save", "See Pro in Billing". Never "Submit" or "OK".
No exclamation marks, no emoji in UI, no marketing adjectives inside the product.
Numbers are numerals and mono: "3 issues", 12/50 TODAY.
Empty states name the missing thing and the action, including its shortcut.
Never invent data, metrics, testimonials or customers to fill a screen.

15. What a screen looks like, checked top to bottom
Flush shell: 240px sidebar, 48px top strip, work field edge to edge, all separated by rule hairlines.
A huge, tight page title with at most one inverted key block, mono meta on the right.
The signal band (on primary working pages), then underlined tabs on a rule.
A controls row (filters as outline buttons, a segmented view toggle, the primary action as the only ink block), closed by a border hairline.
Full-width rows grouped under NAME / 04 labels, with mono columns and hand-built marks.
The focused row is inverted. Nothing else on the screen is.
If any of these is a card with a shadow, a coloured pill, a gradient, a rounded panel or an accent button, it is off-direction.

16. Adapting Datamatics to a new product
Keep these as they are: tokens, type, shape, hairlines, inversion, the Data Voice Rule, motion grammar, the Do / Don't list.
Choose these for each product:
The signal band. Find the one time series that is the product's pulse, and draw it as hairline bars from real timestamps.
Issue tracker: items created vs completed, last 7 days.
Finance app: transactions in vs out, last 30 days (bar height = amount bucket).
Analytics / API product: requests per minute, last hour; errors full height in destructive.
CMS / writing app: edits and publishes per day.
Trading / market app: trades per interval; buys full height, sells three quarters. Keep two weights at most (full height for "output/important", three quarters at 55% for "input/background").
The status lifecycle. Map your five states onto the five tints (6.2). If you have fewer, drop from the middle. If you have more, group them; never add hues.
The mark. Draw your initial in bars (section 4).
The key block. Pick the identifier users type or copy (project code, ticker, environment, account number tail) and show it inverted beside the page title.
The primary row. Decide the column order: id → status mark → priority/importance mark → title → secondary mono columns → owner. Build marks in currentColor so they invert.
The figure strip. Pick the 3 to 5 numbers that summarise a detail page.
Marketing / landing pages may push the world further: product UI framed as an object on the ground (a hairline window frame, no shadow), a full-bleed signal field, 96 to 128px tight headlines, one inverted section. The colour rules still hold.

17. Do / Don't
Do
Separate everything with 1px hairlines: border between rows, rule around sections and frames.
Set every id, date, count, estimate, price, key and shortcut in Geist Mono with tabular numerals.
Reserve inversion for the active path: focus, selection, the chosen segment, the dragged card, primary buttons, key blocks, tooltips, your own chat messages.
Pair every status tint with a fill count or a text label.
Keep page titles large and tight (64px, -0.04em) against small, dense data.
Build domain marks (gauges, ramps, ticks, bars) from rects in currentColor, so they invert with their row.
Use container queries on the work field, not viewport breakpoints.
Show skeletons that mirror the real layout; update optimistically.
Check contrast in both themes before shipping.
Don't
Add shadows, gradients, glass, glow or blur to any surface.
Round anything past 2px, except avatars of people.
Introduce an accent hue or a "brand colour". Not for links, not for focus, not for charts.
Fill a surface with a status tint, or put text on a tint.
Use pills, chips with coloured backgrounds, or badge counters in red circles.
Use cards as the default container for lists; use rows.
Set prose in mono or data in the grotesk.
Draw the signal band or any chart from invented or placeholder data.
Show a centred spinner for page content.
Animate from invisible, bounce, or scale modals in.
Use colour photos or colourful illustrations inside the product.

18. Token quick reference (YAML)
```yaml
name: Datamatics
colors:
  ground: "#000000"        # light: "#ffffff"
  ink: "#ffffff"           # light: "#000000"
  popover: "#0a0a0a"       # light: "#ffffff"
  tile: "#0d0d0d"          # light: "#f5f5f5"
  chip: "#1a1a1a"          # light: "#ebebeb"
  muted: "#141414"         # light: "#f0f0f0"
  border: "#1f1f1f"        # light: "#e0e0e0"
  rule: "#333333"          # light: "#cccccc"
  input: "#737373"         # light: "#8c8c8c"
  faint: "#6b6b6b"         # light: "#8c8c8c"
  muted-ink: "#a3a3a3"     # light: "#5c5c5c"
  destructive: "#e07a6c"   # light: "#a8372a"
  state-backlog: "#6b6b6b"     # light: "#8c8c8c"
  state-unstarted: "#b8a27a"   # light: "#8a7550"
  state-started: "#8aa3c7"     # light: "#4f6a8f"
  state-completed: "#86b29a"   # light: "#4e7a62"
  state-canceled: "#4d4d4d"    # light: "#8c8c8c"
typography:
  sans: "Geist, ui-sans-serif, system-ui, sans-serif"
  mono: "Geist Mono, ui-monospace, monospace"
  page-title:    { size: 64px, weight: 600, line: 0.95, tracking: -0.04em }
  record-title:  { size: 34px, weight: 600, line: 40px, tracking: -0.035em }
  empty-title:   { size: 20px, weight: 600, line: 28px, tracking: -0.02em }
  section-title: { size: 17px, weight: 600, line: 24px, tracking: -0.02em }
  body:          { size: 14px, weight: 400, line: 24px }
  data:          { family: mono, size: 12px, line: 16px, tracking: 0.02em, numerals: tabular }
  signal-label:  { family: mono, size: 11px, line: 1, tracking: 0.18em, case: upper }
radius: { none: 0, sm: 1px, md: 2px, avatar: 9999px }
spacing:
  gutter-narrow: 12px
  gutter: 24px
  row: 40px
  row-table: 44px
  table-head: 36px
  top-strip: 48px
  sidebar: 240px
  properties-column: 320px
  settings-label-column: 260px
motion:
  ease: cubic-bezier(0.16, 1, 0.3, 1)
  fast: 120ms
  base: 200ms
  signal: 480ms steps(1, end)
elevation: none   # hairlines only
```


19. Prompt block for AI agents
Paste this into a project's CLAUDE.md / AGENTS.md next to a link to this file:
Design system: Datamatics (see docs/design-direction.md). Hard rules:
- Pure black/white. Greys only from the token scale. No accent hue, no gradients, no shadows, no blur.
- 1px hairlines separate everything: `border` between rows, `rule` around sections and frames.
- Corners: 2px max on controls, 0 on panels/dialogs/rows. Only people's avatars are round.
- Geist for words, Geist Mono (`data` utility) for every id, number, date, key and shortcut. Labels use `signal-label` (11px mono, 0.18em, uppercase).
- Page titles 64px / 0.95 / -0.04em / 600. Body 14px/24px.
- Emphasis = inversion (`inverted` utility) and only for the active path: focused/selected row, chosen segment, primary button, key block, tooltip, user's own chat message.
- Status tints are 7-9px marks only, always paired with a fill count or text. Destructive is the only warm colour and stays rare.
- Lists are full-width rows (40px, hover `tile`, focus inverts the whole row), grouped under `NAME / 04` labels. No cards for lists.
- Marks (gauges, priority bars, tick progress, activity bars) are rects in currentColor and come from real data only.
- Layout responds to `@container/main` widths, not viewport breakpoints.
- Motion: 120-200ms ease-out-expo, start from 60% opacity, never from 0. Live changes flash with the 480ms `animate-signal` difference-blend layer. Respect reduced motion.
- WCAG 2.2 AA in both themes; dark is default, light is the exact inversion.
