/* eslint-disable @typescript-eslint/no-explicit-any -- untyped ElevenLabs REST responses in a dev script */
// Prints the key settings ElevenLabs stored for one agent. Usage: npx tsx scripts/check-agent.ts caller_street
import { config } from "dotenv";
import { readFileSync } from "node:fs";
config({ path: ".env.local", quiet: true } as any);
const st = JSON.parse(readFileSync("elevenlabs/state.json", "utf-8"));
async function main() {
const r = await fetch("https://api.elevenlabs.io/v1/convai/agents/" + st.agents[process.argv[2] ?? "caller_street"], { headers: { "xi-api-key": process.env.ELEVENLABS_API_KEY! } });
const a: any = await r.json();
const c = a.conversation_config, p = a.platform_settings;
console.log(JSON.stringify({ status: r.status, llm: c?.agent?.prompt?.llm, kb: c?.agent?.prompt?.knowledge_base?.length, tts: { m: c?.tts?.model_id, expr: c?.tts?.expressive_mode }, turn: { e: c?.turn?.turn_eagerness, spec: c?.turn?.speculative_turn, soft: c?.turn?.soft_timeout_config?.timeout_seconds }, bg: c?.conversation?.background_sound, maxdur: c?.conversation?.max_duration_seconds, dc: Object.keys(p?.data_collection || {}).length, evals: (p?.evaluation?.criteria || []).length, ai: { dc: p?.analysis_items?.data_collection?.length, ev: p?.analysis_items?.evaluation_criteria?.length }, analysis_llm: p?.analysis_llm, ov: p?.overrides?.conversation_config_override }, null, 1));
}
main();
