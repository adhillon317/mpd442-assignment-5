---
version: 1
slug: "app-page-tsx"
primary_target: "app/page.tsx"
related_targets: ["components/PrintMaster.tsx"]
---

# Surface brief: Print Master, single screen (redesign)
Mode: Operate. Audience: print-farm operator. Job: drop a model, watch the run, read the answer, find the saved row. Constraints: keep all wiring (POST /api/chat SSE, GET /api/settings, out-of-money panel), 4 MB check, localStorage session id. Pin: Apple + Google + Microsoft fused as one system.

## Direction contract
THESIS: The job is a shop traveler. Every run is a routing sheet whose four operations get a rubber stamp as they finish; it refuses the grey page with a dot timeline.
OWN-WORLD: Cool platform ground #E8ECF1, white ruled sheets, navy title band #0E2A47, cobalt #1F4FE0 ink for stamps and action, safety trio (green/amber/red) for verdicts only with shape plus word. Overpass and Overpass Mono, 4 px plates, ruled rows, tabular figures.
STORY: Drop a file, see the traveler with four operations and who does each (code, Reader, Settings, database), watch stamps land in order, read the inspector's note, find the filed row.
FIRST VIEWPORT: Navy band; Job intake panel left (5 cols); Traveler right (7 cols) with all four operations visible as empty stamp boxes before any action; Filed travelers table below.
FORM: Traveler (Impeccable's pick, not the dealt lead). seed: b277be9db758d251
FINISH: "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
