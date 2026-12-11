# Front-end design notes

Built after every back-end task was committed and green, as the assignment requires. Designed with the Impeccable skill in **Operate** mode (a tool the operator completes a task in, not a landing page).

## Who it is for
A print-farm operator at a desk or on the shop floor who holds a model file and needs to know quickly: can it print on a 256 mm printer, and with which settings. The instructor demo is the second audience. See `PRODUCT.md`.

## The brief
The client asked for a look "as if Apple, Google and Microsoft collabed on a product." I read that as one system, not three looks stitched together:

| Borrowed from | What we took |
|---|---|
| Apple | Restraint, a soft grey page with white cards, SF/system type, generous spacing |
| Google (Material 3) | Tonal color roles (primary, primary-container), state layers (hover 8%, pressed 12%, drag-over tint), a text-only tertiary button |
| Microsoft (Fluent) | Two-layer card shadow, the double focus ring (white gap plus blue ring), a connected progress rail |

Fable was asked for the direction first but was unavailable (it needs usage credits), so the direction came from an Opus design advisor, then I applied it. No comps or decision tournament were produced: Operate is code-led.

## Decisions
- **Light theme by default**, with `prefers-color-scheme: dark` tokens. Desk and shop lighting, projector demo.
- **One accent** (blue `#0B57D0`). Green, amber and red mean risk and verdict only, always with an icon and a word, never color alone.
- **Type:** the system stack (`-apple-system`, Segoe UI Variable, Roboto). That is the literal collab: each platform shows its own native face, with no webfont and no layout shift. Numbers use tabular figures.
- **Layout:** header, then Job (5 columns) beside Run (7 columns), then the Recent settings table. On a phone it becomes one column with a sticky 48 px primary button, and table rows turn into cards.
- **Signature interaction:** the drop zone becomes a file chip, and the Run card's four-step timeline (Measure, Read, Choose settings, Save) advances from the real SSE `progress` events. The reply fades in under it. The new table row flashes for 1.5 s.
- **Motion:** 150 to 250 ms, ease-out, and none of it under `prefers-reduced-motion`. A polite live region announces each step.
- **No chatbot UI.** No bubbles, avatars or typing dots. It is a job runner with a log.

## Wiring (all real, no sample data)
- `POST /api/chat` with `file`, `message`, `sessionId`. `lib/client/sse.ts` parses the stream (unit-tested: split frames, JSON string payloads, malformed frames).
- `GET /api/settings` fills the table. Empty, loading and error states are all designed.
- The session id lives in `localStorage`, wrapped in try/catch.
- Client-side checks before upload: file type (.stl, .obj, .3mf) and the 4 MB limit, with a message that says what to do. The server enforces the same limits.

## Checks run
- `npm test`: 86 passed, 2 skipped. `npm run lint`: clean. `next build`: passes.
- `impeccable detect --changed`: no findings.
- Screenshots at 1440x900 and 390x844 reviewed. The "Missing SUPABASE..." banner in them is the local machine having no env vars; the deployed app has them.
- Not done: the Impeccable finish-reviewer and documenter subagents were not run, so there is no `DESIGN.md`. This file is the design record. A live upload through the finished UI (including the vase 3MF) is the next check on the Vercel preview.
