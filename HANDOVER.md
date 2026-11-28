# HANDOVER - briefing for a fresh session

Money on the Line: AI mystery-patient calls to private dental receptionists, scored /100, then lessons and AI mock calls, with a
per-receptionist skill graph. Hackathon build, hard deadline 19:00 on 2026-11-28. Read CLAUDE.md -> docs/PRD.md -> PROGRESS.md -> TASKS.md.
Everything ElevenLabs is config-as-code (`npm run el:setup`). IDs (non-secret) in `elevenlabs/state.json`; secrets only in `.env.local`.
Fastest way to see the system: `npx tsx scripts/check-agent.ts caller_street`, open `knowledge/receptionists/receptionist_sarah.md`.
