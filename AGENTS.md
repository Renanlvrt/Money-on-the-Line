<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Money on the Line - agent guide (all vendors)

Read `CLAUDE.md` first (hard rules: consent, no real bookings or data, honesty guardrail, secrets, voice-clone consent), then
`docs/PRD.md`, `PROGRESS.md`, `TASKS.md`. Record decisions in `docs/DECISIONS.md`. Skills: `.agents/skills/*/SKILL.md`.

## System map
```
Launch page ──POST /api/call──> ElevenLabs Twilio outbound (caller_<environment> agent, voice override, dynamic vars)
                                    │  phone rings on a verified phone; GPT (via ElevenLabs) plays the persona
                                    ▼
                         call ends ─> ElevenLabs post-call analysis (16 data-collection fields + 3 evaluation criteria)
                                    │
Call page polls /api/conversation/[id] ◄─ GET /v1/convai/conversations/{id}
                                    ▼
Scorecard (/100, quotes, £ at risk) ─> lib/graph.ts recordCall() ─> knowledge/graph.json + receptionists/*.md
                                    ▼
Lesson (tips + Text-to-Dialogue ideal audio) ─> Mock call (drill agent, signed URL in browser, or ring my phone)
                                    ▼
Drill analysis (drill_score) ─> graph ─> NEXT_FOCUS ─> {{focus}} of the next unannounced mystery call
```

## Workflows
### W1 Mystery call (unannounced test)
1. Preconditions: practice has a signed agreement; manager has notified staff; time is inside the practice's quiet-time windows.
2. `contextFor(graph, receptionistId)` gives `focus` (weakest skill). `planCall()` in `lib/personas.ts` picks scenario, persona, environment.
3. Choose a voice matching the persona gender from `elevenlabs/state.json` (rotate; never the same voice twice in a row for one practice).
4. `POST /v1/convai/twilio/outbound-call` with `agent_id` = `EL_AGENT_CALLER_<ENV>`, `agent_phone_number_id`, `to_number`,
   `conversation_initiation_client_data.dynamic_variables` = plan vars, `conversation_config_override.tts.voice_id`, `agent.first_message`
   = scenario first message, and `telephony_call_config.twilio_machine_detection` hang-up on machine (voicemail = "missed call" finding).
5. Poll the conversation until `status == "done"` and `analysis` exists; `scoreFromAnalysis()` gives /100.
6. `recordCall()` writes the call + evidence quotes into the graph and regenerates the markdown view.

### W2 Lesson -> mock call -> feedback (receptionist knows it is AI)
1. Lesson card: 3 tips (weakest rubric items' `tip` + `coaching_tip`), `training_plan`, Text-to-Dialogue audio of `ideal_rewrite`.
2. "Give me a mock call": browser session with the drill agent via `/api/signed-url` (key stays server-side), dynamic vars
   `receptionist_name, focus, weak_skills, last_score, persona_name, treatment, objection`. Option: ring the receptionist's phone instead.
3. Drill analysis `drill_score`, `drill_feedback`, `still_struggling_with` -> graph (kind `drill`) -> "better" / "still struggling on X".

### W3 Re-test
Same as W1 ~10 days later, new persona/voice/environment, focus on the previously weakest skill. Graph kind `retest`. Show before/after.

### W4 Maintenance + upsell
Maintenance plan (£39/mo): 2 W1 calls a month, scores only. If total drops >= 10 points vs the 3-call average or any skill mastery
falls below 50, flag "score dropped" on the dashboard with an upgrade offer (Full £149/mo: lessons + drills again).

## Ownership (parallel agents)
- `lib/` + `knowledge/`: data model (rubric, personas, graph). Changing `lib/rubric.ts` requires `npm run el:setup -- --only=agents`.
- `elevenlabs/` + `scripts/`: ElevenLabs config-as-code.
- `app/`: UI and API routes.
