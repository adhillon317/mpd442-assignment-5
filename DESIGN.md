---
name: Print Master
description: A shop-floor job traveler that measures a 3D model in code and stamps each operation as it finishes, on ruled white sheets under a navy title band.
colors:
  ground: "#e8ecf1"
  sheet: "#ffffff"
  well: "#f1f4f8"
  sign-navy: "#0e2a47"
  sign-mist: "#9fb3c8"
  ink: "#101820"
  ink-secondary: "#4a5563"
  rule: "#d5dbe3"
  rule-strong: "#7d8794"
  route-cobalt: "#1f4fe0"
  route-cobalt-hover: "#1a43c4"
  route-cobalt-pressed: "#1637a0"
  route-container: "#e4ebfd"
  on-route: "#ffffff"
  ok: "#0b6b3a"
  ok-bg: "#e3f4ea"
  warn: "#8a4b00"
  warn-bg: "#fff1d6"
  bad: "#b42318"
  bad-bg: "#fde7e4"
typography:
  wordmark:
    fontFamily: "Overpass, 'Segoe UI', system-ui, sans-serif"
    fontSize: "20px"
    fontWeight: 800
    letterSpacing: "-0.025em"
  headline:
    fontFamily: "Overpass, 'Segoe UI', system-ui, sans-serif"
    fontSize: "24px"
    fontWeight: 800
    lineHeight: "32px"
    letterSpacing: "-0.025em"
  title:
    fontFamily: "Overpass, 'Segoe UI', system-ui, sans-serif"
    fontSize: "17px"
    fontWeight: 700
    lineHeight: "24px"
  body:
    fontFamily: "Overpass, 'Segoe UI', system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: "22px"
  label:
    fontFamily: "Overpass, 'Segoe UI', system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 600
    lineHeight: "18px"
  caption:
    fontFamily: "Overpass, 'Segoe UI', system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 400
  data-mono:
    fontFamily: "'Overpass Mono', ui-monospace, 'Cascadia Mono', monospace"
    fontSize: "13px"
    fontWeight: 600
  stamp:
    fontFamily: "'Overpass Mono', ui-monospace, 'Cascadia Mono', monospace"
    fontSize: "15px"
    fontWeight: 800
    lineHeight: "20px"
    letterSpacing: "0.08em"
rounded:
  plate: "4px"
  stamp: "3px"
spacing:
  xs: "8px"
  sm: "12px"
  md: "16px"
  lg: "20px"
  xl: "24px"
components:
  sheet:
    backgroundColor: "{colors.sheet}"
    rounded: "{rounded.plate}"
    padding: "20px"
  title-band:
    backgroundColor: "{colors.sign-navy}"
    textColor: "{colors.sheet}"
    height: "64px"
  button-primary:
    backgroundColor: "{colors.route-cobalt}"
    textColor: "{colors.on-route}"
    typography: "{typography.label}"
    rounded: "{rounded.plate}"
    height: "40px"
  button-primary-hover:
    backgroundColor: "{colors.route-cobalt-hover}"
  button-primary-pressed:
    backgroundColor: "{colors.route-cobalt-pressed}"
  button-tonal:
    backgroundColor: "{colors.route-container}"
    textColor: "{colors.sign-navy}"
    rounded: "{rounded.plate}"
    height: "40px"
    padding: "0 16px"
  button-text:
    textColor: "{colors.route-cobalt}"
    typography: "{typography.label}"
    rounded: "{rounded.plate}"
    height: "36px"
    padding: "0 12px"
  input-text:
    backgroundColor: "{colors.well}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.plate}"
    height: "40px"
    padding: "0 12px"
  drop-zone:
    backgroundColor: "{colors.well}"
    rounded: "{rounded.plate}"
    height: "200px"
  drop-zone-over:
    backgroundColor: "{colors.route-container}"
  operation-row:
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    padding: "12px 4px"
  operation-row-active:
    backgroundColor: "{colors.route-container}"
  stamp-ok:
    textColor: "{colors.route-cobalt}"
    typography: "{typography.stamp}"
    rounded: "{rounded.stamp}"
    padding: "3px 10px"
  stamp-running:
    textColor: "{colors.sign-navy}"
    typography: "{typography.stamp}"
    rounded: "{rounded.stamp}"
    padding: "3px 10px"
  stamp-stopped:
    textColor: "{colors.bad}"
    typography: "{typography.stamp}"
    rounded: "{rounded.stamp}"
    padding: "3px 10px"
  stamp-not-saved:
    textColor: "{colors.warn}"
    typography: "{typography.stamp}"
    rounded: "{rounded.stamp}"
    padding: "3px 10px"
  plate-ok:
    backgroundColor: "{colors.ok-bg}"
    textColor: "{colors.ok}"
    typography: "{typography.label}"
    rounded: "{rounded.plate}"
    padding: "2px 8px"
  plate-warn:
    backgroundColor: "{colors.warn-bg}"
    textColor: "{colors.warn}"
    typography: "{typography.label}"
    rounded: "{rounded.plate}"
    padding: "2px 8px"
  plate-bad:
    backgroundColor: "{colors.bad-bg}"
    textColor: "{colors.bad}"
    typography: "{typography.label}"
    rounded: "{rounded.plate}"
    padding: "2px 8px"
  alert-error:
    backgroundColor: "{colors.bad-bg}"
    textColor: "{colors.bad}"
    typography: "{typography.body}"
    rounded: "{rounded.plate}"
    padding: "16px"
  table-header:
    backgroundColor: "{colors.sign-navy}"
    textColor: "{colors.sheet}"
    typography: "{typography.label}"
    height: "40px"
    padding: "0 10px"
---

# Design System: Print Master

## Overview

**Creative North Star: "The Job Traveler"**

Print Master is an Operate-mode tool built as a shop traveler, the routing sheet that rides with a part through a factory. A run is a sheet with four numbered operations (10 Measure, 20 Read, 30 Choose settings, 40 Save), each naming who does the work (Code, Reader agent, Settings agent, Database). When an operation finishes it gets a rubber stamp. The finished row is filed in a ruled table of travelers below. The ground is a cool platform grey, the sheets are white and ruled, and a navy title band carries the wordmark like a sign over a workstation. The brief asked for Apple, Google and Microsoft fused as one system; the build reads that as quiet platform-neutral chrome (4 px plates, tonal containers, a double-ring focus) with the stamp as the one expressive device.

The stamp is the only place the interface performs. It is a mono, uppercase, double-ruled box in cobalt ink with a slightly displaced edge, tilted 3 degrees, and it lands with a small overshoot in 260 ms. Everything else is still and ruled. Numbers come from code and the screen shows it: tabular figures everywhere, Overpass Mono for file names, order ids and operation numbers, and a real table of saved rows.

It supports a light theme only, by design: a bright shop floor and a desk under overhead light. It rejects chatbot furniture (bubbles, avatars, typing dots), the grey page with a dot timeline, decorative color, and sample data.

**Key Characteristics:**
- Cool grey ground, white ruled sheets with a 3 px navy top edge, navy title band and table header.
- One action ink, cobalt, used for the primary button, the OK stamp, icons and focus; green, amber and red are for verdicts and failures only.
- Overpass and Overpass Mono, tabular figures on the body.
- 4 px plates and sheets; flat, no drop shadows.
- Status is always shape plus word, never color alone.
- Motion is short (150 to 260 ms) and fully off under reduced motion.

## Colors

A cool neutral field with a navy sign color and one saturated cobalt; the safety trio appears only on verdict plates, failed or unsaved stamps, and the error panel.

### Primary
- **Route Cobalt** (#1f4fe0; hover #1a43c4, pressed #1637a0): the primary button, the OK stamp ink, upload and file icons, text-button labels, the drop-zone drag border, input focus border, and the focus ring.
- **Route Container** (#e4ebfd): the tonal "Choose a file" button, the active operation row, drag-over fill, text selection, and the 1.5 s flash on a newly filed row. Text on it is Sign Navy.

### Secondary
- **Sign Navy** (#0e2a47): the title band, the table header row, the 3 px top edge of every sheet, the rule above the Inspector's note, the "Running" stamp ink, and the out-of-service panel header. **Sign Mist** (#9fb3c8): the secondary note inside the title band only.

### Neutral
- **Ground** (#e8ecf1): the page. **Sheet** (#ffffff): sheets and the mobile sticky action bar. **Well** (#f1f4f8): drop zone, text input, loading skeleton.
- **Ink** (#101820): primary text. **Ink Secondary** (#4a5563): captions, pending operations, placeholders, descriptive text.
- **Rule** (#d5dbe3): row dividers and light borders. **Rule Strong** (#7d8794): sheet borders, input borders, dashed drop-zone border, empty stamp boxes, and the "/" separators on the traveler header, where the edge itself must be perceivable.

### Semantic (verdict and failure only)
- **OK** (#0b6b3a on #e3f4ea): low risk, Printable. **Warn** (#8a4b00 on #fff1d6): medium risk, With warnings, Not saved. **Bad** (#b42318 on #fde7e4): high risk, Rejected, Stopped, the error panel.

### Named Rules
**The Cobalt Ink Rule.** Cobalt is the only action and stamp ink. Green, amber and red mean risk, verdict or failure and nothing else.
**The Shape Plus Word Rule.** A semantic color never carries meaning alone; every plate pairs a stroke icon (circle-check, triangle, octagon) with a word, and every failure stamp is a word.

## Typography

**Sans:** Overpass (next/font, with Segoe UI and system-ui fallbacks), a highway-signage grotesque. **Mono:** Overpass Mono for file names, order ids, operation numbers, timings and the stamp. Together they read as engineered signage and typed shop paperwork.

The scale is a tool's scale: one display-ish tier (the Traveler heading), no hero type. The visible wordmark and the real `h1` are separate; the `h1` is screen-reader only.

### Hierarchy
- **Wordmark** (800, 20px, tracking -0.025em): "Print Master" in the title band.
- **Headline** (800, 24px, 32px line, tracking -0.025em): the sheet title "Traveler". The one place type is large.
- **Title** (700, 17px, 24px line): sheet headings (Job intake, Filed travelers).
- **Body** (400, 15px, 22px line, tabular figures): default text, inputs, operation names (700 once started, 500 while pending), table cells, the Inspector's note.
- **Label** (600, 13px, 18px line): field labels, plates, buttons other than the primary action text, table headers, the Inspector's note heading.
- **Caption** (400, 12px): helper text, operation owner on mobile, timings.
- **Data Mono** (600, 13px; 12px for size and timing): file names, order ids, operation numbers.
- **Stamp** (800 mono, 15px, 20px line, tracking 0.08em, uppercase): OK, Running, Stopped, Not saved.

## Layout

A centered column, max 1200 px, 16 px side padding (24 px from md). Below the title band (56 px, 64 px from md): a 12-column grid with a 24 px gap, Job intake in 5 columns beside the Traveler in 7, then Filed travelers full width 24 px below. Sheets pad 20 px; internal rhythm steps 8, 12, 16, 20 px.

Each operation row is a ruled grid: operation number (2.5 rem), name, owner (9 rem), stamp slot (7.5 rem); below sm the owner folds under the name and the columns become number, name, stamp. All four rows are visible as empty dashed boxes before any action. Breakpoints used: sm (640 px) for the operation grid, md (768 px) for the two-column layout and the table.

Below md the grid collapses to one column, the primary action becomes a fixed bottom bar (48 px button on a sheet-colored bar with a top rule) and the page reserves 112 px bottom padding; starting a run scrolls the Traveler into view. The filed table becomes stacked rows with a two-column definition list. Targets: 40 px desktop and 48 px mobile primary action, 36 px text buttons, 44 px table rows.

## Elevation & Depth

Flat. Depth comes from the page-to-sheet tonal step, a 1 px strong rule around sheets and a 3 px navy top edge. There are no drop shadows.

**Shadow Vocabulary**
- **Focus ring** (`0 0 0 2px #fff, 0 0 0 4px #1f4fe0`): every focusable element.
- **Stamp double rule** (`inset 0 0 0 2px #fff, inset 0 0 0 3px currentColor`): the inner rule of the stamp, an ink detail rather than elevation.

### Named Rules
**The Flat Sheet Rule.** Sheets, plates, buttons and alerts never cast a shadow. Separate with tint, rule or the navy edge.

## Shapes

Square-leaning and sign-like: 4 px for sheets, plates, buttons, inputs, drop zone and alerts; 3 px for the stamp. Sheets have a 1 px strong border with a 3 px navy top edge. The drop zone is a 2 px dashed strong border that turns cobalt on drag-over; with a file it becomes a borderless well framed by top and bottom rules. Empty operation slots are 1 px dashed 24 by 64 px boxes. The stamp is tilted -3 degrees and edge-displaced with an SVG turbulence filter (`#ink`, declared once in the layout); the Running stamp is untilted.

## Components

### Title Band
Navy, full width, 56 px (64 px from md). Cube icon and the 20 px wordmark on the left, a 13 px Sign Mist note ("Job traveler, build volume 256 mm") on the right from sm.

### Sheet
White, 1 px strong border, 3 px navy top edge, 4 px radius, 20 px padding, headed by a Title or the Headline. The only container.

### Buttons
Rectilinear (4 px radius). **Primary** (Route Cobalt, white text, 15 px 600): one per screen, "Prepare settings"; hover #1a43c4, pressed #1637a0, disabled 40% opacity; label becomes "Working..." while running. **Tonal** (Route Container, Sign Navy text, 40 px): "Choose a file"; hover and pressed darken by brightness. **Text** (cobalt label, 36 px, 12 px padding): Remove, Try again; hover adds a 10% cobalt layer, pressed 15%.

### Inputs
Well-filled, 40 px, 4 px radius, strong rule border; focus swaps to a 2 px cobalt border plus the focus ring; disabled at 40% while running. Label above in Label style, helper in Caption.

### Drop Zone and File Slot
A 200 px well. Empty: dashed strong border, upload icon, instruction, tonal button. With a file: cube icon, mono file name (truncated), mono size, text Remove button; the swap eases in 200 ms.

### Operation Row and Stamp (signature)
The traveler body is an ordered list of four rows between top and bottom rules, divided by Rule hairlines. Pending: secondary-ink name at 500 weight and an empty dashed box. Active: Route Container fill and an untilted "Running" stamp whose border blinks in 1.2 s. Done: elapsed seconds in mono plus a tilted cobalt "OK" stamp that lands (scale 1.5 to 0.95 to 1, 260 ms). Failed: a red "Stopped" stamp on the failed operation. Run finished but row not saved: Save stays pending and shows an amber "Not saved" stamp with a one-line explanation beneath. A polite live region announces each step.

### Plates (Verdict and Risk)
4 px rectangle, 13 px 600, stroke icon at 75% scale plus word, in the OK, Warn or Bad pair. Risk reads "Low risk", "Medium risk", "High risk"; Verdict reads "Printable", "With warnings", "Rejected". On the sheet header a verdict plate rises in beside the heading once the row is filed.

### Inspector's Note and Error Block
The note is a 2 px navy top rule, a 13 px bold heading and the 3 to 5 line reply in body text, rising 4 px over 200 ms. Errors are a Bad-tint panel with octagon icon, message and an underlined Try again text button, role alert. The out-of-money state replaces the two sheets with a navy-headed panel ("Print Master is out of service") above the table.

### Filed Travelers Table
Navy header row, 13 px white labels, 44 px rows with Rule dividers, mono ids and file names (truncated with title), plates for Risk and Verdict. A new row flashes Route Container for 1.5 s. Loading is a pulsing Well block; empty shows a list icon and one sentence naming what a run saves.

## Do's and Don'ts

### Do:
- **Do** keep Route Cobalt (#1f4fe0) as the only action and stamp ink, and use green, amber and red solely for verdicts, risk and failure.
- **Do** pair every status color with a stroke icon and a word.
- **Do** set operation numbers, order ids, file names, sizes and timings in Overpass Mono; keep tabular figures on the body.
- **Do** keep the 4 px radius on every sheet, plate, button and input, and the 3 px navy top edge on sheets.
- **Do** drive the stamps from real stream events; the OK stamp lands only when its operation actually finished.
- **Do** keep motion between 150 and 260 ms and off under `prefers-reduced-motion`.
- **Do** show the focus ring (2 px white gap plus 2 px cobalt) on every focusable element.
- **Do** give empty, loading, error and not-saved states a designed treatment that says what to do next.

### Don't:
- **Don't** use chat bubbles, avatars, typing indicators or any conversational chrome for the AI.
- **Don't** add sample or placeholder data to the filed table.
- **Don't** introduce a second action color, gradients, or drop shadows.
- **Don't** stamp anything that is not an operation outcome; the stamp is not decoration.
- **Don't** rely on color alone to carry risk, verdict or failure.
- **Don't** add a dark theme without redesigning the navy band, ground and ink; the world is a lit shop floor.
