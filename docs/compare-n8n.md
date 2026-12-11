# Live runs: Next.js + Managed Agents app vs the n8n prototype

Live runs on the Vercel preview of branch `build/print-master-port` (2026-12-11), through the real `POST /api/chat` route with real agents (Print Master on `claude-opus-5-5`, Reader and Settings on `claude-haiku-5-5`). Test files were generated in the browser. Rows were read back from `GET /api/settings`.

| File | Time | Reader verdict | Supports | Risk | Rows saved |
|---|---|---|---|---|---|
| cube.stl (20 mm, white PLA) | 16 s | PRINTABLE | no | low | 1 |
| slab.stl (30x30x12 mm, two bodies, black PETG) | 18 s | PRINTABLE WITH WARNINGS | **yes** (code-enforced rule) | high | 1 |
| Vase(5).3mf | pending | pending | pending | pending | pending |

## cube.stl
Reply (4 lines): saved for order ORD-MXJMVXY0, a 20 x 20 x 20 mm cube in white PLA, lying flat with no supports, 0.2 mm layers and 20% fill, low risk.
Saved row: PLA, white, 20 x 20 x 20, 0.2, 20% gyroid, 3 perimeters, supports false, risk low.

## slab.stl
Reply (4 lines): black PETG, flat on its 30 x 30 face, needs supports because about a third of the surface overhangs, two separate pieces so please confirm both are wanted, high risk.
Saved row: PETG, Black, 30 x 30 x 12, 0.2 mm, 20% gyroid, 4 perimeters, supports true, risk high.

## Vase(5).3mf
n8n prototype reply: printable as is, one watertight body, 95.8 x 95.43 x 152.15 mm, fits the 256 mm printer, no overhangs, default white PLA, 0.2 mm layers, 15% infill, 3 walls, 210/60 C, 50 mm/s, no supports, upright, risk low. App run: to be done by uploading the file in the finished UI (the file is on Azad's computer, not in the repo).

## Differences from n8n
- Measuring is plain Node code (same logic as the n8n Code node); the Reader agent only judges the numbers.
- The supports rule is enforced in code as well as in the prompt.
- Rows go to Supabase `print_settings` instead of an n8n data table.
- The n8n prototype has no cube or slab runs to compare with, so those two rows have no n8n column.
