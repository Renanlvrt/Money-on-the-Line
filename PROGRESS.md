# PROGRESS (short-lived handoff; overwrite freely)

_Updated 2026-11-28. The direct browser test felt responsive to the user. See HANDOVER.md for the next implementation step and current Twilio limits._

## Green
- Repo cloned, Next.js 16 scaffolded, deps: `@elevenlabs/react`, `@elevenlabs/elevenlabs-js`, `tsx`, `dotenv`.
- `.env.local` has ELEVENLABS_API_KEY (Creator tier, ~61k credits left at 14:40). Agent IDs written by `el:setup`.
- ElevenLabs: knowledge base + 5 agents created and verified (`npx tsx scripts/check-agent.ts caller_street`).
- Knowledge graph seeded (`npm run seed:graph`), markdown views in `knowledge/receptionists/`.
- Docs + skills in place.
- Phone Link PC call works with normal laptop mic/speakers. Live cable test confirmed receptionist audio on CABLE Output and test voice on Hi-Fi Cable Input; friend confirmed hearing it.
- Main call screen now establishes PC audio in normal mode, then offers a button to switch to cables and join the AI. `npm run typecheck` and `npm run lint` pass.
- Several main-page AI sessions completed with transcription and scorecards; the friend clearly heard the AI. The user reported 3–4 seconds of perceived delay and jerky playback.
- ElevenLabs server turn metrics on a tuned comparison call were 1.91 seconds for the first response and about 0.85 seconds for the next two. The remaining perceived delay likely lies in the browser/Windows/Phone Link audio path, but this is not yet isolated.
- The first WebRTC comparison failed audibility in both directions. Browser session is back on the previously working WebSocket transport; session API returns only its signed URL. A short live retest is pending.
- Two failed sessions at 16:37 and 16:41 received only the app's synthetic "Hello?" before generating audio in about 0.5 seconds. The automatic fake greeting was removed so no real phone audio is easier to detect.
- One-click flow now launches `tel:` from the local server, invokes Phone Link Call and Transfer to PC through UI Automation, switches the Windows default devices, and connects AI. Local Phone Link inspection found its Call button; the full sequence still needs a live call test.
- The user tried the Phone Link route again and reported the audio remained on the laptop, with no AI voice or receptionist transcription on the phone. For the under-one-second target, the user accepts a direct browser call instead.
- The friend tested the public `caller_home` talk-to page on her phone. The user described the timing as perfect and asked for a less generic call interface initiated from the laptop.
- The Twilio dashboard test rang the phone using its stock speech recognition template. The native ElevenLabs path is implemented in the app and gated on `EL_PHONE_NUMBER_ID`. The trial blocks real-time streams and no number is imported.

## Red / not started
- Direct Twilio route is blocked by the user's no-payment requirement. Do not ask for caller ID verification again.
- Phone Link remains unreliable for this demo even with one-click automation and adds audio relays. It is not the primary path for the sub-second target.
- The custom browser ringing UI works locally. Its phone link needs public HTTPS and the complete call needs a live phone check.

## Next command
Run `node scripts/browser-call-server.mjs` and finish HTTPS access for the guest page. See HANDOVER.md for the working hosted fallback and tunnel status.
