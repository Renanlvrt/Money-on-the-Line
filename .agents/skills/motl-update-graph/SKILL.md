---
name: motl-update-graph
description: Use when writing scored calls or drills into the receptionist skill knowledge graph, reading mastery or the next focus, reseeding demo data, or changing the graph schema.
---

# Skill knowledge graph

- Data: `knowledge/graph.json` (source of truth). View: `knowledge/receptionists/<id>.md` (generated, never edit by hand).
- Nodes: practice, receptionist, skill (8 rubric skills), call (mystery|drill|retest), evidence (quote + polarity).
  Edges: WORKS_AT, HAS_SKILL {mastery 0-100, trend, n}, SCORED {score %, points}, ABOUT, SUPPORTS, NEXT_FOCUS.
- API (`lib/graph.ts`): `recordCall(call)` = load fresh -> `addCall` (idempotent per conversation id) -> save atomically -> regenerate markdown.
  `contextFor(g, id)` -> `{ focus, weak_skills, last_score }` for agent dynamic variables. Also `masteryOf`, `weakestSkills`, `callsFor`.
- Mastery = EMA with alpha 0.5 of the per-skill percentage (D10). Evidence is append-only and dated.
- Mapping ElevenLabs analysis -> `CallRecord`: `scoreFromAnalysis(analysis.data_collection_results)` gives `bySkill`; add
  `worst_moment_quote` (bad) and `best_moment_quote` (good) as evidence; use `call_summary` as the summary.
- Reset demo data: `npm run seed:graph` (fictional; seeded calls are tagged `seeded: true`).
- Storage is the local filesystem (the demo runs on the laptop). On Vercel the file is read-only: skip writes there or move them to a KV store.
