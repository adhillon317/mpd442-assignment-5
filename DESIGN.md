---
name: Print Master
description: A job-runner console that measures a 3D model in code and returns print settings, in one calm system-native look.
colors:
  page-grey: "#f5f5f7"
  surface-white: "#ffffff"
  surface-tint: "#f0f1f4"
  ink: "#1d1d1f"
  ink-secondary: "#5e5e66"
  hairline: "#e3e3e8"
  hairline-strong: "#8e8e96"
  signal-blue: "#0b57d0"
  on-signal-blue: "#ffffff"
  blue-container: "#d3e3fd"
  on-blue-container: "#0842a0"
  verdict-green: "#146c2e"
  verdict-green-bg: "#e6f4ea"
  verdict-amber: "#8a4b00"
  verdict-amber-bg: "#fef3e0"
  verdict-red: "#b3261e"
  verdict-red-bg: "#fce8e6"
typography:
  title:
    fontFamily: "-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Segoe UI Variable Text', 'Segoe UI', Roboto, 'Helvetica Neue', sans-serif"
    fontSize: "17px"
    fontWeight: 600
    lineHeight: "24px"
  body:
    fontFamily: "-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Segoe UI Variable Text', 'Segoe UI', Roboto, 'Helvetica Neue', sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: "22px"
  label:
    fontFamily: "-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Segoe UI Variable Text', 'Segoe UI', Roboto, 'Helvetica Neue', sans-serif"
    fontSize: "13px"
    fontWeight: 500
    lineHeight: "18px"
  caption:
    fontFamily: "-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Segoe UI Variable Text', 'Segoe UI', Roboto, 'Helvetica Neue', sans-serif"
    fontSize: "12px"
    fontWeight: 400
  data-mono:
    fontFamily: "ui-monospace, 'SF Mono', 'Cascadia Mono', 'Roboto Mono', monospace"
    fontSize: "13px"
    fontWeight: 400
rounded:
  sm: "8px"
  md: "12px"
  full: "9999px"
spacing:
  xs: "8px"
  sm: "12px"
  md: "16px"
  lg: "20px"
  xl: "24px"
components:
  card:
    backgroundColor: "{colors.surface-white}"
    rounded: "{rounded.md}"
    padding: "20px"
  button-primary:
    backgroundColor: "{colors.signal-blue}"
    textColor: "{colors.on-signal-blue}"
    typography: "{typography.body}"
    rounded: "{rounded.sm}"
    height: "40px"
  button-tonal:
    backgroundColor: "{colors.blue-container}"
    textColor: "{colors.on-blue-container}"
    typography: "{typography.body}"
    rounded: "{rounded.sm}"
    height: "40px"
    padding: "0 16px"
  button-text:
    backgroundColor: "{colors.surface-white}"
    textColor: "{colors.signal-blue}"
    typography: "{typography.label}"
    rounded: "{rounded.sm}"
    height: "36px"
    padding: "0 12px"
  input-text:
    backgroundColor: "{colors.surface-tint}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.sm}"
    height: "40px"
    padding: "0 12px"
  drop-zone:
    backgroundColor: "{colors.surface-tint}"
    rounded: "{rounded.md}"
    height: "220px"
  chip-ok:
    backgroundColor: "{colors.verdict-green-bg}"
    textColor: "{colors.verdict-green}"
    typography: "{typography.label}"
    rounded: "{rounded.full}"
    padding: "2px 10px"
  chip-warn:
    backgroundColor: "{colors.verdict-amber-bg}"
    textColor: "{colors.verdict-amber}"
    typography: "{typography.label}"
    rounded: "{rounded.full}"
    padding: "2px 10px"
  chip-bad:
    backgroundColor: "{colors.verdict-red-bg}"
    textColor: "{colors.verdict-red}"
    typography: "{typography.label}"
    rounded: "{rounded.full}"
    padding: "2px 10px"
  alert-error:
    backgroundColor: "{colors.verdict-red-bg}"
    textColor: "{colors.verdict-red}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    padding: "16px"
  reply-quote:
    backgroundColor: "{colors.surface-tint}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    padding: "16px"
  table-header:
    backgroundColor: "{colors.surface-tint}"
    textColor: "{colors.ink-secondary}"
    typography: "{typography.label}"
    height: "40px"
    padding: "0 12px"
---

# Design System: Print Master

## Overview

**Creative North Star: "The Shop-Floor Console"**

Print Master is an Operate-mode tool: an operator drops a model file, watches four honest steps advance, reads a short reply, and checks a saved row. The surface is a soft grey page carrying white cards, set in each platform's own system typeface, with one blue accent. The client's brief was Apple, Google and Microsoft collaborating on one product, and the build reads that as a single system: Apple's restraint and spacing, Material's tonal color roles and state layers, Fluent's layered card shadow and double focus ring.

Numbers come from code and the screen says so by showing them: tabular figures, monospaced file names and order ids, a table of real saved rows. The AI is presented as a job runner with a log, never as a conversation. It supports a light theme by default (bright desk and projector use) with a full dark token set under `prefers-color-scheme`.

It rejects chatbot furniture (bubbles, avatars, typing dots), decorative color, and sample data.

**Key Characteristics:**
- One accent (signal blue); green, amber and red are reserved for risk and verdict.
- System font stack, no webfonts, tabular figures everywhere.
- Flat grey page, white cards, one soft two-layer shadow.
- Status is always icon plus word, never color alone.
- Motion is short (150 to 250 ms) and fully off under reduced motion.

## Colors

A cool neutral field with one saturated blue; semantic colors appear only as small verdict chips and the error panel.

### Primary
- **Signal Blue** (#0b57d0; dark theme #a8c7fa): the primary button, active and completed step markers, the connecting rail when a step is done, icons in the header, drop zone and file chip, text-button labels, input focus border, and the focus ring.
- **Blue Container** (#d3e3fd; dark #0842a0) with **On Blue Container** (#0842a0; dark #d3e3fd): the tonal "Choose a file" button, text selection, and the 1.5 s flash on a newly saved table row.

### Neutral
- **Page Grey** (#f5f5f7; dark #16171a): the page background.
- **Surface White** (#ffffff; dark #1e1f23): cards and the mobile sticky action bar.
- **Surface Tint** (#f0f1f4; dark #2a2b30): drop zone, file chip, text input, reply block, table header, empty and loading states.
- **Ink** (#1d1d1f; dark #e8eaed): primary text. **Ink Secondary** (#5e5e66; dark #9aa0a6): captions, pending steps, table headers, placeholders.
- **Hairline** (#e3e3e8; dark #34353b): card borders, row dividers, the inactive rail. **Hairline Strong** (#8e8e96; dark #8a8f98): input borders and the dashed drop-zone border, where the edge itself must be perceivable.

### Semantic (verdict only)
- **Verdict Green** (#146c2e on #e6f4ea): low risk, Printable. **Verdict Amber** (#8a4b00 on #fef3e0): medium risk, Printable with warnings. **Verdict Red** (#b3261e on #fce8e6): high risk, Rejected, failed step, error panel. Dark theme swaps to #81c995/#12301c, #fdd663/#3a2c05, #f2b8b5/#4a1613.

### Named Rules
**The One Accent Rule.** Blue is the only brand color. Green, amber and red mean risk or verdict and nothing else.
**The Icon Plus Word Rule.** A semantic color never carries meaning alone; every chip pairs a stroke icon with a word ("Low risk", "Rejected").

## Typography

**Sans:** the native system stack (-apple-system, SF Pro Text, Segoe UI Variable, Segoe UI, Roboto, Helvetica Neue). Each platform shows its own face, so there is no webfont and no layout shift. **Mono:** ui-monospace stack for file names and order ids.

The scale is deliberately narrow and flat, a tool's scale, with no display tier. The page title is visually the 17 px wordmark; the real `h1` is screen-reader only.

### Hierarchy
- **Title** (600, 17px, 24px line): wordmark and card headings (Job, Run, Recent settings).
- **Body** (400, 15px, 22px line): default text, buttons, inputs, table cells, reply block. Tabular figures on the body.
- **Label** (500, 13px, 18px line): field labels, chip text, text buttons, table headers, header note.
- **Caption** (400, 12px): helper text, step timings, file size.
- **Data Mono** (13px): file names and order ids; weight 500 on the file chip.

## Layout

A centered column, max 1200 px, with 16 px side padding (24 px from md). Below the header (56 px tall): a 12-column grid with a 24 px gap, Job in 5 columns beside Run in 7, then Recent settings full width 24 px below. Cards pad 20 px; internal rhythm steps 8, 12, 16, 20 px.

On narrow screens the grid collapses to one column, the primary action becomes a fixed bottom bar (48 px button on a surface with a top hairline) and the page reserves 96 px bottom padding for it. The settings table is replaced by stacked row cards below md; the table scrolls horizontally if needed. Targets are 40 px (desktop) and 48 px (mobile) for the primary action, 36 px for text buttons.

## Elevation & Depth

Mostly flat tonal layering: grey page, white card, tinted wells inside the card. One shadow only, on cards.

**Shadow Vocabulary**
- **Card shadow** (`0 1px 2px rgba(0,0,0,0.06), 0 2px 8px rgba(0,0,0,0.04)`; heavier in dark): the Fluent-style two-layer lift, used on `.card` alone.

### Named Rules
**The Single Lift Rule.** Only cards lift. Wells, chips, buttons and alerts stay flat and are separated by tint or hairline.

## Shapes

Soft but not pill-shaped: 12 px for cards, wells, drop zone, reply and alert blocks; 8 px for buttons, inputs and the focus ring; full radius for status chips only. Hairline 1 px borders on cards; a 2 px dashed strong border marks the drop zone, turning solid-feeling blue with a 10% blue tint on drag-over. The step rail is a 2 px line.

## Components

### Buttons
Calm and rectilinear-soft (8 px radius). **Primary** (Signal Blue fill, white text, 40 px, 48 px on mobile): one per screen, "Prepare settings"; hover brightens 10%, pressed darkens 5%, disabled is 40% opacity. **Tonal** (Blue Container): the secondary action "Choose a file"; hover and pressed darken slightly. **Text** (Signal Blue label, 36 px, 12 px padding): Remove, Try again; hover adds a 10% blue layer, pressed 15%.

### Inputs
Tint-filled, 40 px, 8 px radius, strong hairline border; focus swaps to a 2 px blue border plus the focus ring; disabled at 40% while a run is active. Label above in Label style, helper in Caption.

### Cards
White, 12 px radius, hairline border, card shadow, 20 px padding, headed by a Title.

### Drop Zone and File Chip
A 220 px tinted well. Empty: dashed border, upload icon, instruction, tonal button. With a file: solid hairline, cube icon, mono file name, size, text Remove button; the swap eases in 200 ms.

### Step Timeline (signature)
Four steps (Measure, Read, Choose settings, Save) on a vertical 2 px rail. Pending: hollow grey ring and secondary text. Active: pulsing blue dot (1.2 s) and "working". Done: blue check, medium weight, elapsed seconds, rail turns blue. Failed: red X and "failed". A polite live region announces each step.

### Status Chips
Pill, 13 px medium, icon at 70% scale plus word, in the verdict green, amber or red pair. Used for Risk and Verdict.

### Reply and Error Blocks
Reply is a tinted 12 px block with the 3 to 5 line answer, fading in with a 4 px rise. Errors are a red-tint panel with icon, message and an underlined Try again action, role alert.

### Recent Settings Table
Tint header row with rounded ends, 44 px rows, hairline dividers, mono ids and file names (truncated with title), chips for Risk and Verdict. New row flashes Blue Container for 1.5 s. Loading is a pulsing tinted block; empty teaches the next action with a list icon and one sentence.

## Do's and Don'ts

### Do:
- **Do** keep Signal Blue (#0b57d0) as the only accent and use green, amber and red solely for risk and verdict.
- **Do** pair every status color with an icon and a word.
- **Do** use the system font stack with tabular figures; set file names and ids in the mono stack.
- **Do** keep the 8 px control radius, 12 px container radius and the single card shadow.
- **Do** drive progress from real stream events and keep motion between 150 and 250 ms, off under `prefers-reduced-motion`.
- **Do** show the focus ring (2 px white gap plus 2 px blue) on every focusable element, in both themes.
- **Do** give empty, loading and error states a designed treatment that says what to do next.

### Don't:
- **Don't** use chat bubbles, avatars, typing indicators or any conversational chrome for the AI.
- **Don't** add sample or placeholder data to the table.
- **Don't** introduce a second brand color, gradients, or shadows on anything but cards.
- **Don't** add webfonts or a display face; the platform-native face is the concept.
- **Don't** rely on color alone to carry risk or verdict.
