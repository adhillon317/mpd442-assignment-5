# Whole-branch review (fresh Opus reviewer) and what was done

Reviewed `main` at 5df07e8, read-only. Tests and lint were green before the review.

## Fixed (each with a test that failed first, `tests/unit/review-fixes.test.ts`, `runSession.test.ts`)
| Finding | Fix |
|---|---|
| Critical: a 649-byte 3MF fanning out components stalled the server for seconds (4M triangles) | unzip refuses entries over 50 MB; parser stops past 1M triangles with a readable error |
| Important: "too large" was only enforced by the Reader model | Reader tool rejects in code; `save_settings` refuses when the model does not fit |
| Important: 240 s deadline did not fire on a truly hung stream | cleanup no longer awaits `return()` behind the pending read; stream is aborted |
| Important: saved size, material and color came from the AI | size built from the measurements; empty material and color default to PLA and white |
| Important: raw file extension reached the Reader prompt | extension reduced to 8 letters and digits |
| Minor: save allowed before the Settings helper answered | `save_settings` needs a Settings report |
| Minor: two requests in the same millisecond could share an order id | random suffix added |
| Minor: UI showed Save as done even when nothing was saved | Save step follows the `saved` flag |

## Not fixed (decisions)
- **Abuse and cost (no rate limit).** The app is public and each run costs money against a fixed budget. A rate limit would be a Vercel Firewall rule or a Supabase counter; not done for this assignment. Risk: someone scripts requests and uses up the budget.
- **Over-4 MB uploads** return HTTP 200 with an error event after the body is buffered. No session starts.
- **Client disconnect** does not cancel the managed session.
- **Public settings table** shows every saved row's file name and agent-written text (escaped, no XSS).
- **`sessionId`** is stored but does not continue a managed session; each request starts fresh.
- **Raw error messages** from the database or SDK can reach the browser.

## Out of money (added at Azad's request)
When the Claude API says the account is out of money (HTTP 402, or a 400/403/429 whose message mentions credits, usage or spend limits, budget or billing), the chat route sends an error event with `code: out_of_money`. The server instance then stops calling Claude and answers every request the same way. The page replaces the form with "We ran out of money". Saved rows stay visible.

Limits: the stop is per server instance and resets when the instance restarts, and the error shapes are matched by message because the exact spend-cap error could not be triggered live. The per-session managed-agent budget (50 cents) is separate and is not treated as out of money.

## Settings model and temperature checks (added at Azad's request)
- Settings now uses `claude-sonnet-5-5` (was haiku). To hold cost, the Reader and Settings helpers each run at most once per request (a repeat call returns the earlier report), and the per-session budget and 6-call cap stay.
- `validateSettings` now checks nozzle and bed temperature per material (PLA, PETG, ABS/ASA, TPU, nylon, PC; sanity limits for others) and print speed (10 to 300 mm/s, TPU at most 40). Out-of-range values are moved to the nearest limit and reported; unreadable values fall back to the material default.
- Sonnet's price was not verified; check spend after a few runs.
