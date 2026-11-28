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
  "Oh hi, yeah, um, I was just wondering about Invisalign? Like, roughly how much it is, and whether you do the payment plan thing? Sorry, I'm just ringing round a few places.";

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

export async function preview(voiceId: string, text = PREVIEW_TEXT, settings?: { stability?: number; similarity_boost?: number; style?: number; speed?: number }) {
  for (const model of ["eleven_v3", "eleven_multilingual_v2"]) {
    const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}?output_format=mp3_44100_128`, {
      method: "POST",
      headers: { "xi-api-key": elKey(), "Content-Type": "application/json" },
      body: JSON.stringify({ text, model_id: model, voice_settings: settings }),
    });
    if (res.ok) return res;
  }
  throw new Error("preview failed");
}
