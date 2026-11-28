---
name: motl-skill-maintenance
description: Use when creating or improving a skill in this repo. Prevents duplicates, secrets and stale instructions.
---

# Skill maintenance
- Real skill: `.agents/skills/<name>/SKILL.md` with YAML `name` and `description` (say WHEN to use it). Wrapper: `.claude/skills/<name>/SKILL.md`,
  which only says "Read and follow ...". Add the skill to the catalog in `CLAUDE.md`.
- Improve an existing skill rather than adding a near-duplicate. Record verified commands and real failure causes; mark unverified ideas as unverified.
- Never store secrets, phone numbers, recordings, transcripts of real people or private details in skills.
- `elevenlabs-*` skills are upstream copies (MIT). Do not edit them; put project specifics in `motl-*` skills.
