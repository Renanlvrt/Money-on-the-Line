# PROGRESS (short-lived handoff; overwrite freely)

_Updated 2026-11-28 ~16:11 during live Phone Link test._

## Green
- Repo cloned, Next.js 16 scaffolded, deps: `@elevenlabs/react`, `@elevenlabs/elevenlabs-js`, `tsx`, `dotenv`.
- `.env.local` has ELEVENLABS_API_KEY (Creator tier, ~61k credits left at 14:40). Agent IDs written by `el:setup`.
- ElevenLabs: knowledge base + 5 agents created and verified (`npx tsx scripts/check-agent.ts caller_street`).
- Knowledge graph seeded (`npm run seed:graph`), markdown views in `knowledge/receptionists/`.
- Docs + skills in place.
- Phone Link PC call works with normal laptop mic/speakers. Live cable test confirmed receptionist audio on CABLE Output and test voice on Hi-Fi Cable Input; friend confirmed hearing it.
- Main call screen now establishes PC audio in normal mode, then offers a button to switch to cables and join the AI. `npm run typecheck` and `npm run lint` pass.
- One main-page AI session completed: 47 seconds, 4 receptionist turns, 4 AI turns, 16 analysis fields, scorecard 3/100, and a `call:<conversation_id>` node written to the graph. User confirmation of audibility is pending.

## Red / not started
- No voices yet: agents use the default ElevenLabs voice. Need `recordings/clone_founder.mp3`, `recordings/clone_teammate.mp3` (consented), then `npm run el:setup -- --only=voices` and `--only=agents`.
- Twilio trial not set up: fill TWILIO_* + DEMO_TARGET_NUMBER, then `npm run el:setup -- --only=phone`.
- Main UI and API routes exist; the live Phone Link AI path still needs end-to-end verification.
- Phone Link dial/transfer automation did not confirm, so press Call and Transfer to PC manually. The live session completed, but audibility and scorecard appearance on the friend's and user's screens await user confirmation.

## Next command
With `npm run dev` at http://localhost:3000, end the audio test call, then use the main page: Call the receptionist → Phone Link Call + Transfer to PC → PC call is working — connect AI. Check transcript and scorecard.
