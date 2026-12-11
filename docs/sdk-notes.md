# SDK notes (Managed Agents, TypeScript)

Read directly from the types shipped in `@anthropic-ai/sdk` (installed version at time of writing: 1.20.0), 2026-12-11. These answer the design doc's UNVERIFIED list, except where marked.

| Question | Answer |
|---|---|
| Create an agent | `client.beta.agents.create({ name, model, system, tools })`; also `retrieve`, `update(id, params)`, `list`, `archive` |
| Tool shape | `{ type: 'custom', name, description, input_schema }` (`BetaManagedAgentsCustomToolParams`). `tools` may be empty. |
| Environment | `client.beta.environments.create({ name, config: { type: 'cloud', networking: { type: 'limited' } } })`; also `list`, `retrieve`, `update` |
| Session | `client.beta.sessions.create({ agent: <agent id>, environment_id, budget })` |
| Budget | `budget: { type: 'limit', max_list_cost: { amount: '50', currency: 'USD' } }`, amount in minor units as a string ("50" is fifty cents) |
| Stream events | `await client.beta.sessions.events.stream(sessionId)` returns an async iterable |
| Send events | `client.beta.sessions.events.send(sessionId, { events: [...] })` |
| User message | `{ type: 'user.message', content: [{ type: 'text', text }] }` |
| Tool request | event `agent.custom_tool_use` with `id`, `name`, `input` |
| Tool answer | `{ type: 'user.custom_tool_result', custom_tool_use_id, content: [{type:'text', text}], is_error? }` |
| Interrupt | `{ type: 'user.interrupt' }` |
| Turn end | `session.status_idle` with `stop_reason.type` of `end_turn`, `requires_action`, `retries_exhausted`, `budget_reached` or `refusal` |
| Agent text | event `agent.message` with `content: [{ type: 'text', text }]` |
| Beta header | The SDK adds `anthropic-beta: managed-agents-2026-04-01` itself on these calls. |

Still UNVERIFIED until the first live run: whether an agent with no built-in toolset is accepted, session start time, whether `createClaudeClient()` refreshes the OIDC token on Vercel, model prices, and whether Vercel fluid compute (300 s) is on. JR's starter README was not needed for method names; its setup check still has to be run by Azad on his laptop.
