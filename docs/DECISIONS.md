# Decisions (append-only; supersede, never rewrite)

## D1 2026-11-28 - Product and niche
Private/mixed dental practices in Durham/NE first; private schools, aesthetics, vets, estate agents on the scale slide. Security/vishing dropped (user).
## D2 2026-11-28 - Consent model
Signed agreement with the practice; the manager tells staff "test calls happen this term"; never which call. No cold calling (user + teammate summary).
## D3 2026-11-28 - Pricing
£495 onboarding, then Full £149/mo or Maintenance £39/mo with an upsell when the score drops. Hybrid of the teammate's (upfront + £100/£20) and the first draft (£249/£79) (user).
## D4 2026-11-28 - Stack
Next.js 16 (App Router, TS, Tailwind) on Vercel; no database; ElevenLabs conversations are the source of truth for calls; skill graph in `knowledge/graph.json` (user).
## D5 2026-11-28 - OpenAI only via ElevenLabs
No OpenAI key of our own (none found in the user's other projects; user chose this). Agents use `gpt-6-luna`; analysis uses `gpt-5.4-mini` because `gpt-6.1-sol` was rejected for analysis (HTTP 422). Verified via `/v1/convai/llm/list`.
## D6 2026-11-28 - One caller agent per background environment
`background_sound` cannot be overridden per conversation (docs + API schema), so street/office/cafe/home are 4 agents. Presets available: office1/2, restaurant, city, typing, elevator1-4. Custom beds are not supported.
## D7 2026-11-28 - TTS model
`eleven_v4_turbo` with `expressive_mode: true` (current default, "most expressive real-time model" per the official skill reference); stability 0.35 for variation.
## D8 2026-11-28 - Honesty guardrail (assistant decision, user to confirm)
The user wants the caller to be undetectable. The caller is designed to sound fully human, but it never claims to be human or denies being an AI; if seriously asked, it discloses that it is an authorised training call and ends politely. Reason: denying being an AI when directly asked is deceptive toward a person who did not individually consent to that call; mystery-shopper disguise is kept for everything else. Tracked by the `stayed_undetected` criterion.
## D9 2026-11-28 - Telephony
Twilio free trial with the teammate's verified number (trial plays a short notice and needs a key press). Browser signed-URL session as fallback (user: no paid account).
## D10 2026-11-28 - Knowledge graph format
Pattern reused from an earlier private project: JSON data first, generated markdown view, append-only dated evidence, re-read on every use. Mastery = EMA (alpha 0.5) of per-skill % scores. Local filesystem while demoing from the laptop.
## D11 2026-11-28 - Analysis descriptions
Data-collection descriptions do not use `{{dynamic_variables}}` (unverified that analysis interpolates them); personal context is merged by the app from the graph instead.

## D12 2026-11-28 - Phone Link audio handoff
The live iPhone call worked on PC speakers and microphone. Switching Windows defaults to the virtual cables after transfer made the receptionist audible on CABLE Output and delivered the test voice through Hi-Fi Cable Input. Establish the PC call with normal laptop audio first, then switch to cable mode and connect the browser agent. Phone Link UI automation did not confirm dial/transfer, so the cable flow uses explicit manual Phone Link steps.

## D13 2026-11-28 - Latency diagnosis and transport trial
The first working calls had server time to first agent audio of roughly 1.2–2.7 seconds, while the user heard 3–4 seconds plus jerky playback. A faster LLM service tier and more eager turn detection reduced the later call's second and third server turns to about 0.85 seconds, but did not fix perceived delay. The browser now attempts ElevenLabs WebRTC first, shows the active transport, and falls back to WebSocket if WebRTC connection fails. A live comparison is still required; do not claim sub-second end-to-end latency from server metrics alone. GreatUniHack routes Twilio calls directly to ElevenLabs, removing the Phone Link and virtual-cable relay. Twilio permits a verified personal number as outbound caller ID, but this account has no verified caller IDs and trial calls require verified recipients.

## D14 2026-11-28 - Free demo route
The user confirmed that their Twilio trial blocks at verified caller ID and requires payment in their account. Do not ask them to verify numbers or pursue a Twilio path for this demo. Keep the live demo on the free Phone Link and virtual-cable route, and measure whether WebRTC improves audible latency before making further changes. The user's requirement remains a responsive, smooth conversation; server time-to-first-audio alone is insufficient evidence.

## D15 2026-11-28 - Revert WebRTC after live regression
The user reported that neither side could hear audio on the first WebRTC comparison call. Revert to the previously audible WebSocket transport and remove the extra WebRTC token request. Confirm both directions again before pursuing further latency changes. Do not use the WebRTC path for the demo without an isolated audio fix and a successful live retest.

## D16 2026-11-28 - Do not mask a silent phone line
Two failed comparison sessions contained only the browser's synthetic "Hello?" as their first user message; ElevenLabs produced agent audio in about 0.5 seconds, while the local audio diagnostic showed Chrome on the Hi-Fi output cable but no Phone Link activity on CABLE Input. Remove the automatic synthetic greeting so a broken input route is visible immediately. Preserve the active PC call and retry button if the browser session fails before connecting instead of automatically restoring laptop audio and leaving both sides silent. The Phone Link-to-cable handoff needs a live retest.

## D17 2026-11-28 - One-click call initiation
The user requires a single click in the app to place the demo call and connect AI. The local Phone Link API can inspect the interactive Phone Link window and sees its Call button. The app now asks the server to launch the configured, consented demo number, press Call and Transfer to PC via UI Automation, switch Windows to the cables, and connect the WebSocket agent with a greeting. The server rejects other numbers. This flow needs a live test; Phone Link's own pairing and call window remain external dependencies.

## D18 2026-11-28 - Browser call for sub-second target
The user prioritizes under-one-second audible latency and explicitly accepts a browser call if the Phone Link route cannot meet it. The one-click Phone Link trial still had audio on the laptop and no AI audio or transcription on the friend's phone. Use the agent's public ElevenLabs talk-to page on the friend's phone as the immediate free browser test: it removes the Phone Link, Bluetooth, and virtual-cable relay. The caller_home agent is public and its hosted link needs no repo deployment or API credentials in the browser. Measure the live call before claiming the threshold is met.

## D19 2026-11-28 - Twilio trial can dial but cannot stream
The dashboard test reached the verified demo phone with Twilio's speech recognition template. Read-only checks against that same account returned no provisioned phone number or verified outbound caller ID, and the ElevenLabs workspace has no imported phone number. Twilio's Voice trial documentation lists Stream among blocked TwiML verbs. The native outbound integration is available in the app once an outbound phone number ID is configured. The browser conversation remains the free low-latency route.

## D20 2026-11-28 - Speakerphone stays the demo route; call sound must stay on the iPhone
The user rejected the virtual-cable route again (3-4 s per answer). The fast free route is the iPhone on speaker next to the laptop. Logs at 18:04-18:05 showed it fails only when Phone Link plays the call on the PC: the laptop's echo cancellation then removes both the receptionist's hello (quiet 100 ms blips, Alex never starts) and Alex's voice from the line. dialphone now presses a "transfer to phone" button for 6 s and logs every Phone Link button it sees, so the real button name can be read after the next live call. Never default to the cable route.

## D21 2026-11-28 - Browser simulator on port 5555 with the FrontDoor design
For the pitch, a browser-only simulator (`/sim`) shows a phone mock-up ringing with the AI mystery patient; the receptionist answers on screen and talks to the laptop. It runs as a second dev server (`NEXT_DIST_DIR=.next-sim SIM_HOME=1 npx next dev -p 5555`), where "/" opens the simulator and every page uses the friend's FrontDoor theme (`html.fd-theme`). Port 3000 is unchanged. Alex's default scenario is the Invisalign price objection ("cheaper down the road").
