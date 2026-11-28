// Adds the Voice Library voices listed in elevenlabs/voices.json ("library") to My Voices and records them in
// elevenlabs/state.json as kind "library". Idempotent. Real recorded human voices sound more natural than Voice Design.
//   npx tsx scripts/add-library-voices.ts
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

for (const line of readFileSync(".env.local", "utf-8").split(/\r?\n/)) {
  const m = /^([A-Z0-9_]+)=(.*)$/.exec(line);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
}
const KEY = process.env.ELEVENLABS_API_KEY!;
const STATE = path.join("elevenlabs", "state.json");

type Lib = { key: string; voice_id: string; gender: string; persona: string; description: string };

async function el(p: string, init: RequestInit = {}) {
  const r = await fetch("https://api.elevenlabs.io" + p, { ...init, headers: { "xi-api-key": KEY, "Content-Type": "application/json", ...(init.headers ?? {}) } });
  const t = await r.text();
  if (!r.ok) throw new Error(`${p} -> ${r.status}: ${t.slice(0, 200)}`);
  return t ? JSON.parse(t) : {};
}

async function main() {
  const lib: Lib[] = JSON.parse(readFileSync(path.join("elevenlabs", "voices.json"), "utf-8")).library ?? [];
  const state = JSON.parse(readFileSync(STATE, "utf-8"));
  const mine = new Set(((await el("/v2/voices?page_size=100&voice_type=personal")).voices ?? []).map((x: { voice_id: string }) => x.voice_id));
  for (const v of lib) {
    if (state.voices[v.key]) { console.log(`= ${v.key}`); continue; }
    let voiceId = v.voice_id;
    if (!mine.has(v.voice_id)) {
      const shared = await el(`/v1/shared-voices?page_size=50&gender=${v.gender}&search=${encodeURIComponent(v.description.split(":")[1].split(",")[0].trim())}`);
      const hit = (shared.voices ?? []).find((x: { voice_id: string }) => x.voice_id === v.voice_id);
      if (!hit) { console.log(`- ${v.key}: not found in the library`); continue; }
      const added = await el(`/v1/voices/add/${hit.public_owner_id}/${v.voice_id}`, { method: "POST", body: JSON.stringify({ new_name: `MOTL ${v.key}` }) });
      voiceId = added.voice_id ?? v.voice_id;
    }
    state.voices[v.key] = { voiceId, kind: "library", gender: v.gender, persona: v.persona };
    console.log(`+ ${v.key} -> ${voiceId}`);
  }
  writeFileSync(STATE, JSON.stringify(state, null, 2) + "\n");
}
main().catch((e) => { console.error(e.message); process.exit(1); });
