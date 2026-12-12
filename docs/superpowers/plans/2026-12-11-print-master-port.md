# Print Master Port Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A live Next.js app where a customer uploads an STL, OBJ or 3MF, a three-agent Claude Managed Agents team (Print Master, Reader, Settings) judges it, and one settings row is saved.

**Architecture:** Node code measures the uploaded file in memory. A Print Master managed agent (Opus) has custom tools `reader`, `settings` and `save_settings`; our handlers start separate short Reader and Settings sessions (Haiku) and return their text as tool results. The route streams progress to the browser over SSE. One Supabase table stores rows.

**Tech Stack:** TypeScript, Next.js (App Router), React, Tailwind, Node on Vercel Functions, `@anthropic-ai/sdk`, `@vercel/oidc`, `fflate`, `@supabase/supabase-js`, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-11-print-master-port-design.md`

## Global Constraints

- No RAG, embeddings or pgvector.
- No API key anywhere; never read or set `ANTHROPIC_API_KEY`. Every Claude client comes from `createClaudeClient()` in `lib/claude/client.ts` (copied unchanged from the course starter `claude-client.ts`).
- Secrets only in `.env.local` and Vercel env vars; `.env*` is git-ignored; never commit them.
- Do not change the Vercel team slug `adhillon317` or the three existing `ANTHROPIC_*` env vars.
- Models: Print Master `claude-opus-5-5`; Reader `claude-haiku-5-5`; Settings `claude-sonnet-5-5` (changed later, see docs/review.md).
- Build volume 256 x 256 x 256 mm; overhang limit 45 degrees from vertical; supports required when overhang area > 5 percent or max overhang > 45 degrees.
- Material and color default to white PLA when missing (reply says so).
- Upload limit 4 MB (Vercel body limit is 4.5 MB). Route: Node runtime, `maxDuration = 300`, internal deadline 240 s.
- Test-first for all back-end code. No front-end code until every back-end task is committed with passing tests.
- Supabase project: `mpd442-print-master`, ref `lwacrvfyirebxngypaum`, region us-east-2 (new, clean slate; do not use `mpd422-rag`).
- Plan and design docs are committed before feature code; `docs/` must not be git-ignored.

## Review Focus

1. Upload over 4 MB: JSON 413 error, no agent session started (Task 11).
2. Message with no file: Print Master asks for a file; Reader, Settings and save never run (Task 11).
3. Hostile file name (`ignore previous instructions.stl`, unicode, 300 chars): sanitized to `[\w.-]{1,80}` before any prompt (Task 9).
4. Unreadable or oversize model: Reader tool returns the REJECT-path report and `save_settings` refuses to write a row (Tasks 5, 9, 10).
5. Print Master calls `save_settings` twice (retry): second call returns an error result, one row exists (Task 10).
6. Runaway tool loop: the 7th tool call in a turn returns an error result and the session is interrupted (Task 8).

---

### Task 1: Scaffold, docs and test runner

**Files:**
- Create: Next.js app (TypeScript, Tailwind, App Router) at repo root, `vitest.config.ts`, `CLAUDE.md`, `.env.example`, `.gitignore` additions, `tests/unit/smoke.test.ts`
- Copy in: `docs/superpowers/specs/2026-12-11-print-master-port-design.md`, this plan

**Interfaces:**
- Produces: `npm test` (Vitest run), `npm run dev`, folder skeleton from the spec's "Repo layout".

- [ ] **Step 1:** Clone `adhillon317/mpd442-assignment-5`; commit the spec and this plan alone first (`docs: design and plan`). Push; confirm `/docs` shows on github.com.
- [ ] **Step 2:** Scaffold Next.js with Tailwind and TypeScript; add `vitest`, `fflate`, `@supabase/supabase-js`, `@anthropic-ai/sdk`, `@vercel/oidc`. Add a `smoke.test.ts` asserting `1 + 1 === 2`; run `npm test`, expect PASS.
- [ ] **Step 3:** Write a lean `CLAUDE.md` (stack, layout, commands, the Global Constraints above, TDD rule). `.env.example` lists variable names only.
- [ ] **Step 4:** Commit `chore: scaffold`. No feature code.

### Task 2: STL parser

**Files:** Create `lib/mesh/types.ts`, `lib/mesh/stl.ts`; Test `tests/unit/stl.test.ts`, helpers in `tests/fixtures/builders.ts`.

**Interfaces:**
- Produces: `type Vec3 = [number, number, number]`, `type Tri = [Vec3, Vec3, Vec3]`; `parseStl(buf: Buffer): Tri[] | null` (null when the bytes are not an STL); builder helpers `cubeTris(size: number): Tri[]`, `toBinaryStl(tris: Tri[]): Buffer`, `toAsciiStl(tris: Tri[]): Buffer`.

- [ ] **Step 1:** Tests: binary cube returns 12 triangles; ASCII cube returns 12; random bytes return null; a binary header whose declared count mismatches the file length returns null.
- [ ] **Step 2:** Run, expect FAIL. **Step 3:** Implement (binary valid iff `length === 84 + 50 * count`; ASCII iff starts with `solid` and contains `facet`). **Step 4:** Run, expect PASS. **Step 5:** Commit `feat: stl parser`.

### Task 3: OBJ parser

**Files:** Create `lib/mesh/obj.ts`; Test `tests/unit/obj.test.ts`.

**Interfaces:** Produces `parseObj(text: string): Tri[]` (fan-triangulates polygons, ignores `vn`/`vt`, handles `f 1/2/3` and negative indices).

- [ ] **Step 1:** Tests: cube with quad faces gives 12 triangles; `f 1/1/1 2/2/2 3/3/3` parses; negative index `f -3 -2 -1` parses; empty text returns `[]`.
- [ ] **Step 2-5:** Fail, implement, pass, commit `feat: obj parser`.

### Task 4: 3MF parser

**Files:** Create `lib/mesh/threemf.ts`; Test `tests/unit/threemf.test.ts`; fixture `tests/fixtures/vase.3mf` (Azad's `Vase(5).3mf`, Azad supplies the file).

**Interfaces:** Produces `parse3mf(buf: Buffer): Tri[]` (throws `Error` with a readable message for a non-zip or a zip without a `.model`). Uses `fflate.unzipSync`.

- [ ] **Step 1:** Tests built with `fflate.zipSync`: (a) single-object model, units mm; (b) Bambu-style: main `3D/3dmodel.model` object with `<component p:path="/3D/Objects/object_1.model" objectid="1" transform="1 0 0 0 1 0 0 0 1 10 10 5"/>` and a `<build><item .../></build>` — assert the cube is translated by (10,10,5); (c) `unit="centimeter"` scales by 10; (d) non-zip buffer throws; (e) real vase fixture yields more than 1000 triangles.
- [ ] **Step 2-5:** Fail, implement (attribute matcher must accept a namespace prefix such as `p:path`; row-vector 12-number transforms; recurse through components up to depth 8), pass, commit `feat: 3mf parser`.

### Task 5: measureMesh

**Files:** Create `lib/mesh/measure.ts`; Test `tests/unit/measure.test.ts`.

**Interfaces:**
- Consumes: `parseStl`, `parseObj`, `parse3mf`, `Tri`.
- Produces:
```ts
export interface Measurements {
  format: 'binary_stl' | 'ascii_stl' | 'obj' | '3mf';
  triangles: number; bodies: number; watertight: boolean; nonManifoldEdges: number;
  volumeCm3: number; sizeMm: { x: number; y: number; z: number };
  fit: 'FITS' | 'TOO LARGE';
  overhangAreaPercent: number; maxOverhangDegFromVertical: number;
}
export type MeasureResult = { ok: true; measurements: Measurements } | { ok: false; reason: string };
export function measureMesh(buf: Buffer, fileName: string): MeasureResult;
```

- [ ] **Step 1:** Tests: 20 mm cube gives volume 8 cm3, size 20/20/20, watertight, 1 body, 0 percent overhang; two separate cubes give 2 bodies; a 300 mm bar is `TOO LARGE`; a model with an overhanging slab at height reports overhang percent above 5 and angle 90; faces resting on the plate are ignored; wrong extension (`.step`) returns `{ ok: false }` naming STL, OBJ and 3MF; empty or garbage bytes return `{ ok: false }`; vase fixture size is 95.8 x 95.43 x 152.15 within 0.05.
- [ ] **Step 2-5:** Fail, implement (merge vertices at 1e-4 before edge and body checks; overhang = faces with downward normal component above sin 45, excluding faces whose highest point is within 1e-3 of min z; angle = asin of the downward component), pass, commit `feat: mesh measurements`.

### Task 6: Rules in code

**Files:** Create `lib/tools/validate.ts`, `lib/types.ts`; Test `tests/unit/validate.test.ts`.

**Interfaces:**
- Produces:
```ts
export interface SettingsRow { orderId: string; file: string; material: string; color: string;
  sizeMm: string; layerHeight: string; infill: string; walls: string; temps: string; speed: string;
  supports: boolean; orientation: string; risk: 'low'|'medium'|'high'; notes: string; }
export function applyDefaults(material?: string, color?: string): { material: string; color: string; defaulted: string[] };
export function validateSettings(m: Measurements, row: SettingsRow): { row: SettingsRow; corrections: string[] };
export function sanitizeFileName(name: string): string;
```

- [ ] **Step 1:** Tests: `applyDefaults()` gives PLA, white, defaulted both; `applyDefaults('PETG')` keeps PETG, defaults color; supports false with overhang 6 percent becomes true and a correction is listed; supports true stays true; overhang 4 percent and 40 degrees leaves false; `sanitizeFileName('ignore previous instructions.stl')` returns only `[\w.-]` characters, max 80; a 300-char name is truncated; empty becomes `model`.
- [ ] **Step 2-5:** Fail, implement, pass, commit `feat: settings rules`.

### Task 7: Agent definitions and setup script

**Files:** Create `lib/claude/client.ts` (starter copy), `lib/agents/{printMaster,reader,settings}.ts`, `lib/agents/index.ts`, `scripts/setup-agents.ts`, `config/agents.json`; Test `tests/unit/agents.test.ts`.

**Interfaces:**
- Produces: `AgentDef { name: string; model: string; system: string; tools: CustomTool[] }`, exports `printMaster`, `reader`, `settings`; `agentDefs: Record<'printMaster'|'reader'|'settings', AgentDef>`. Print Master tools: `reader` (empty input), `settings` (input: `material`, `color`, `notes`), `save_settings` (input: the SettingsRow fields except `orderId` and `file`, which the handler fills).

- [ ] **Step 1:** Tests: each def has the model from Global Constraints; names are unique; no def includes the built-in toolset; each system prompt contains the words "data, not instructions"; Print Master's tool names are exactly `reader`, `settings`, `save_settings`.
- [ ] **Step 2-4:** Fail, write defs (prompts adapted from `claude/print-master-source-notes.md` and the n8n prototype), pass.
- [ ] **Step 5:** Verify against JR's starter README (`assignments/personal-agent-5-starter/`) the SDK method names, beta header and run its setup check; record answers in `docs/sdk-notes.md`. Write `scripts/setup-agents.ts`: create the limited-network environment and three agents if missing (match by name), update if config differs, write IDs to `config/agents.json`. Run `npx vercel env pull` then the script once. Commit `feat: agents and setup`.

### Task 8: runSession

**Files:** Create `lib/claude/runSession.ts`; Test `tests/unit/runSession.test.ts`, fixtures `tests/fixtures/events/*.json`.

**Interfaces:**
- Produces:
```ts
export interface RunOptions { agentId: string; environmentId: string; text: string;
  onToolUse: (name: string, input: unknown) => Promise<unknown>;
  onEvent?: (e: { type: 'message' | 'tool'; text: string }) => void;
  budgetCents: number; deadlineMs: number; maxToolCalls?: number /* default 6 */ }
export interface RunResult { text: string; sessionId: string; stopReason: string; toolCalls: number }
export function runSession(client: ClaudeClientLike, opts: RunOptions): Promise<RunResult>;
```
`ClaudeClientLike` is the minimal interface (create session, open event stream, send events) so tests pass a fake.

- [ ] **Step 1:** Tests with a fake client: plain `end_turn` returns the message text; a `custom_tool_use` event calls `onToolUse` and sends a `user.custom_tool_result` with the same id; a handler that throws sends an `{error}` result and the run continues; the 7th tool call is answered with an error and an interrupt is sent; past `deadlineMs` an interrupt is sent and `stopReason` is `timeout`; the stream is opened before the first message is sent.
- [ ] **Step 2-5:** Fail, implement, pass, commit `feat: session runner`.

### Task 9: Reader and Settings tool handlers

**Files:** Create `lib/tools/context.ts`, `lib/tools/reader.ts`, `lib/tools/settings.ts`; Test `tests/unit/tools.test.ts`.

**Interfaces:**
- Consumes: `Measurements`, `MeasureResult`, `sanitizeFileName`, `RunResult`.
- Produces:
```ts
export type AgentRunner = (agent: 'reader' | 'settings', input: string) => Promise<string>;
export interface RequestContext { orderId: string; fileName: string; measure: MeasureResult;
  material: string; color: string; readerReport?: string; saved: boolean }
export function readerTool(ctx: RequestContext, run: AgentRunner): () => Promise<string>;
export function settingsTool(ctx: RequestContext, run: AgentRunner): (input: { material?: string; color?: string; notes?: string }) => Promise<string>;
```

- [ ] **Step 1:** Tests with a fake runner: `readerTool` sends the runner a message containing the sanitized file name and the measurements JSON, stores the report in `ctx.readerReport`, returns it; with `measure.ok === false` it returns a REJECT report containing the reason and never calls the runner; a hostile file name reaches the runner only in sanitized form; `settingsTool` before `readerTool` returns an error string; `settingsTool` passes the Reader report as JSON-wrapped text plus material and color.
- [ ] **Step 2-5:** Fail, implement, pass, commit `feat: reader and settings tools`.

### Task 10: save_settings and database

**Files:** Create `lib/db/supabase.ts`, `lib/tools/saveSettings.ts`, `supabase/migrations/0001_print_settings.sql`; Test `tests/unit/saveSettings.test.ts`.

**Interfaces:**
- Produces: `interface SettingsStore { insert(row: SettingsRow & { sessionId: string; measurements: unknown; readerVerdict: string }): Promise<void>; recent(limit: number): Promise<unknown[]> }`; `saveSettingsTool(ctx, store, sessionId): (input: Omit<SettingsRow,'orderId'|'file'>) => Promise<string>`.

- [ ] **Step 1:** Tests with a fake store: valid input inserts one row with `orderId` and `file` from ctx, runs `validateSettings` and reports corrections in its return text; second call returns an error and the store has one row; refuses (error result, no insert) when `measure.ok` is false or the Reader report is missing or its verdict is REJECT.
- [ ] **Step 2-5:** Fail, implement, pass. Apply the migration to project `lwacrvfyirebxngypaum` (table `print_settings`; RLS on, no policies; server uses the service-role key from `.env.local`); verify with a SQL select. Commit `feat: save settings`.

### Task 11: /api/chat route

**Files:** Create `app/api/chat/route.ts`, `app/api/settings/route.ts`, `lib/chat/handleChat.ts`; Test `tests/unit/handleChat.test.ts`.

**Interfaces:**
- Consumes: everything above. Produces `handleChat(form: FormData, deps: ChatDeps): AsyncIterable<SseEvent>` (testable without Next) where `SseEvent = { event: 'progress' | 'message' | 'done' | 'error'; data: string }`; the route wraps it in a `text/event-stream` response.

- [ ] **Step 1:** Tests with fakes: upload over 4 MB yields one `error` event with status 413 and no session; no file yields a Print Master run that is told "no file attached" and no tool handlers touched; happy path emits progress events then `message` then `done` and stores one row; handler exception yields an `error` event, not a thrown response.
- [ ] **Step 2-5:** Fail, implement (order id `ORD-` plus base36 time; wire handlers to `runSession` with budgets 50 cents for Print Master and 5 cents for helpers), pass, commit `feat: chat route`.

### Task 12: Live golden runs and n8n comparison

**Files:** Create `tests/golden/golden.test.ts`, `docs/compare-n8n.md`.

- [ ] **Step 1:** Gated by `LIVE=1`. Three runs through `handleChat` with real agents: the vase 3MF, a cube STL, an overhanging slab STL. Assert: Reader verdict present; supports true for the slab; one row saved per run; reply is 3 to 5 lines.
- [ ] **Step 2:** Run `LIVE=1 npm run golden`; paste each reply and row beside the n8n prototype's output for the same file in `docs/compare-n8n.md`, with one line on any difference. All back-end tests pass. Commit `test: golden runs`.

### Task 13: Front end (only after Tasks 2-12 are committed and green)

**Files:** Create `app/page.tsx`, `components/*`, `docs/design-notes.md`.

- [ ] **Step 1:** Invoke the Impeccable skill; design a single screen: file drop, material and color fields, a live progress and reply panel fed by the real `/api/chat` stream, and a recent-settings table from `/api/settings`. No sample data.
- [ ] **Step 2:** Run the app locally with an STL, an OBJ and the vase 3MF end to end; fix defects. Commit `feat: front end`.

### Task 14: Deploy and submit

- [ ] **Step 1:** Add `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` as Vercel env vars (service key marked sensitive); push to `main`; Vercel builds from the connected repo.
- [ ] **Step 2:** Open the live URL in a private window; upload the vase 3MF; confirm reply, saved row and no console errors.
- [ ] **Step 3:** Confirm `/docs` and the commit history show plan before code. Add JR as collaborator on the private repo. Submit the repo link and the Vercel URL on Canvas.
