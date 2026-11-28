---
name: motl-run-test-call
description: Use when placing a real outbound mystery-patient call (demo or test) to a verified phone and checking that the scorecard and skill graph update. Covers preconditions, the API call, polling, and what to verify.
---

# Run a test call

## Preconditions (stop if any fails)
1. Target is a **team member's verified phone** (Twilio trial only calls verified numbers) or a practice with a signed agreement. Never anyone else.
2. `.env.local` has `EL_PHONE_NUMBER_ID`, `EL_AGENT_CALLER_*`, `DEMO_TARGET_NUMBER`. If not: `npm run el:setup -- --only=phone`.
3. Credits: `npm run el:llms` prints the account tier and character usage. A 2-minute call uses agent minutes; do not spam calls.

## Steps
1. `npm run dev`, open http://localhost:3000, pick a scenario (or random), press "Call".
   Without UI: `POST /api/call` with `{ "to": "+44...", "scenarioId": "price_invisalign", "environment": "street" }`.
2. Twilio trial: the person answers, hears the trial notice, presses a key; then the AI speaks first.
3. The receptionist plays the scene (for the demo: forget to take a number, quote a bare price).
4. Hang up. The call page polls `/api/conversation/<id>` until `status=done` and `analysis` is present (usually under 30 s).

## Verify
- The scorecard total equals the sum of the 8 rubric fields (clamped by `scoreFromAnalysis`).
- `would_book`, `competitor_risk`, quotes, `ideal_rewrite` and `training_plan` are filled.
- `knowledge/graph.json` gained a `call:<conversation_id>` node; `knowledge/receptionists/*.md` was regenerated.
- Evaluation `stayed_undetected` = success. If failure, run `motl-tune-realism`.

## Failure causes seen
- 422 on agent create with `analysis_llm`: some OpenAI models are not allowed for analysis; the setup script walks the preference list (D5).
- Analysis missing right after hang-up: keep polling; status goes `processing` -> `done`.
