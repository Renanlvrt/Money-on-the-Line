// Voice lab (local only): re-clone the founder's voice from a fresh casual recording, preview, and switch the demo voice.
import { promises as fs } from "node:fs";
import path from "node:path";
import { elKey } from "./el";

const STATE = path.join(process.cwd(), "elevenlabs", "state.json");

type VoiceRec = { voiceId: string; kind: string; gender: string };
type State = { voices: Record<string, VoiceRec>; [k: string]: unknown };

export async function readState(): Promise<State> {
  return JSON.parse(await fs.readFile(STATE, "utf-8"));
}
async function writeState(s: State) {
  const tmp = STATE + ".tmp";
  await fs.writeFile(tmp, JSON.stringify(s, null, 2) + "\n", "utf-8");
  await fs.rename(tmp, STATE);
}

export const PREVIEW_TEXT =
  "Hi, yes, I was wondering about Invisalign. Could you tell me roughly how much it costs, and whether you offer a payment plan? I'm just ringing a few places to compare.";

/** Listening variants: what calls use now vs. held closer to the recorded voice (less drift to a generic accent). */
export const VARIANTS = {
  calls_now: { label: "Like calls now", model: "eleven_v4_turbo", settings: { stability: 0.5, similarity_boost: 0.7 } },
  closer: { label: "Closer to my voice", model: "eleven_v4_turbo", settings: { stability: 0.6, similarity_boost: 0.95, style: 0 } },
  closest: { label: "Closest (steadier)", model: "eleven_v4_turbo", settings: { stability: 0.75, similarity_boost: 1, style: 0 } },
} as const;
export type VariantId = keyof typeof VARIANTS;

/** Saves the recording (gitignored folder) and creates a new Instant Voice Clone with background-noise removal. */
export async function createClone(audio: Blob, key: string): Promise<string> {
  const dir = path.join(process.cwd(), "recordings");
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(path.join(dir, `${key}.webm`), Buffer.from(await audio.arrayBuffer()));
  const fd = new FormData();
  fd.append("name", `MOTL ${key}`);
  fd.append("description", "Founder (consented). Casual phone-style recording, re-clone for naturalness.");
  fd.append("remove_background_noise", "false"); // ElevenLabs: noise removal can degrade clean samples
  fd.append("files", audio, `${key}.webm`);
  const res = await fetch("https://api.elevenlabs.io/v1/voices/add", { method: "POST", headers: { "xi-api-key": elKey() }, body: fd });
  if (!res.ok) throw new Error(`clone HTTP ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const { voice_id } = (await res.json()) as { voice_id: string };
  const s = await readState();
  s.voices[key] = { voiceId: voice_id, kind: "clone", gender: "male" };
  await writeState(s);
  return voice_id;
}

/** Makes `key` the demo voice: clone_founder points at it; the previous one is kept as clone_founder_previous. */
export async function setDemoVoice(key: string) {
  const s = await readState();
  if (!s.voices[key]) throw new Error(`unknown voice ${key}`);
  if (key === "clone_founder") return;
  if (!s.voices.clone_founder_original) s.voices.clone_founder_original = s.voices.clone_founder;
  s.voices.clone_founder = { ...s.voices[key] };
  await writeState(s);
}

export async function preview(voiceId: string, variant: VariantId = "closer", text = PREVIEW_TEXT) {
  const v = VARIANTS[variant] ?? VARIANTS.closer;
  for (const model of [v.model, "eleven_multilingual_v2"]) {
    const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}?output_format=mp3_44100_128`, {
      method: "POST",
      headers: { "xi-api-key": elKey(), "Content-Type": "application/json" },
      body: JSON.stringify({ text, model_id: model, voice_settings: v.settings }),
    });
    if (res.ok) return res;
  }
  throw new Error("preview failed");
}
