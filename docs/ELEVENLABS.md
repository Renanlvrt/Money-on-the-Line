# ElevenLabs in Money on the Line

Doubles as the write-up for the "best project built with ElevenLabs" prize. Each feature is here because the product needs it.
Status: ✅ configured and verified · 🔧 wired in code, not yet run · ⏳ planned.

| # | Feature | What it does for us | Where | Status |
|---|---|---|---|---|
| 1 | **ElevenAgents** | 5 agents: 4 mystery-patient callers (one per background environment) + 1 drill coach | `scripts/setup-elevenlabs.ts` | ✅ |
| 2 | **OpenAI GPT inside agents** | Caller and coach brains (`gpt-6-luna`), post-call analysis (`gpt-5.4-mini`). No separate OpenAI key | `state.json` → `llm` | ✅ |
| 3 | **Twilio native outbound calling** | The AI actually rings a phone | `app/api/call` | 🔧 needs Twilio trial |
| 4 | **Answering-machine detection** | Hangs up on voicemail; logged as a "missed call" finding | `telephony_call_config` | 🔧 |
| 5 | **Eleven v4 Turbo + expressive mode** | Most expressive real-time voice; laughs, sighs, hesitations, emotional adaptation | agent `tts` | ✅ |
| 6 | **Audio environment (background sound)** | City / office / cafe beds under the caller's voice; agent does not hear it | agent `conversation.background_sound` | ✅ |
| 7 | **Turn-taking: patient eagerness, speculative turn, soft-timeout fillers** | Pauses like a person, fills LLM latency with "Erm..." / "Sorry, one sec..." | agent `turn` | ✅ |
| 8 | **Scribe realtime ASR + keyword boosting** | Hears "Invisalign", "finance", "consultation" correctly on a phone line | agent `asr` | ✅ |
| 9 | **Dynamic variables + per-call overrides** | New persona, objection, focus, first line and voice on every call | `lib/personas.ts`, overrides | ✅ |
| 10 | **Knowledge base (RAG)** | Practice facts so callers ask realistic questions and the coach checks answers | `knowledge/practice.md` | ✅ |
| 11 | **Post-call analysis: data collection** | 8 rubric scores + would_book, competitor_risk, quotes, ideal rewrite, tip, training plan | `lib/rubric.ts` | ✅ |
| 12 | **Post-call analysis: evaluation criteria** | asked_for_booking, captured_contact, stayed_undetected | `lib/rubric.ts` | ✅ |
| 13 | **Instant Voice Cloning** | Both teammates' voices (with consent) as believable callers | `elevenlabs/voices.json` | ⏳ needs recordings |
| 14 | **Voice Design (text → voice)** | Regional personas: Teesside woman 60s, Geordie dad 40s, Durham student, Yorkshire man | `voices.json` | 🔧 |
| 15 | **Voice Remix** | One clone becomes several callers (older, more Northern) | `voices.json` | 🔧 |
| 16 | **Signed URLs + WebSocket/WebRTC sessions** | Browser mock calls without exposing the key | `app/api/signed-url` | 🔧 |
| 17 | **Text to Dialogue** | "How it should have gone" two-voice training audio | `app/api/ideal` | ⏳ |
| 18 | **Sound effects** | Lesson/ideal-audio ambience, UI stings | `app/api/ideal` | ⏳ |
| 19 | **Conversations API (transcript, audio, analysis)** | Scorecard, recording playback, skill graph updates | `app/api/conversation` | ⏳ |
| 20 | **Scribe v2 (batch STT, diarisation)** | Upload a real recorded call and score it with the same rubric | stretch | ⏳ |
| 21 | **Text to Speech** | Weekly spoken briefing for the manager | stretch | ⏳ |

## Why one agent per environment
`background_sound` cannot be overridden per conversation, so each environment is its own agent (`EL_AGENT_CALLER_STREET|OFFICE|CAFE|HOME`).
Everything else (persona, voice, first line, focus) is overridden per call.

## Realism knobs (see `.agents/skills/motl-tune-realism`)
`tts.stability` 0.35 (more variation), `turn_eagerness: patient`, `speculative_turn: true`, soft timeout 2.5 s with randomised fillers,
`max_duration_seconds: 150`, prompt rules for short turns, fillers, regional phrasing, no jargon, no chatbot phrases.
Phone audio (8 kHz) hides residual artefacts.

## Honesty guardrail
The caller never claims to be human or denies being an AI. If seriously asked, it says it is an authorised training call and ends politely.
Staff are told in advance that test calls happen this term (ICO worker-monitoring guidance).
