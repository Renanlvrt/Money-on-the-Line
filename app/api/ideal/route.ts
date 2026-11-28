// "How it should have gone": turns the call's ideal_rewrite (RECEPTIONIST:/PATIENT: lines from the post-call analysis)
// into two-voice audio with ElevenLabs Text to Dialogue. Cached in memory per conversation.
import { el, elKey, voices } from "@/lib/server/el";

const cache = new Map<string, ArrayBuffer>();

type Conv = { analysis?: { data_collection_results?: Record<string, { value?: unknown }> } | null };

export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get("id") ?? "";
  if (!/^[\w-]+$/.test(id)) return new Response("bad id", { status: 400 });
  const hit = cache.get(id);
  if (hit) return new Response(hit, { headers: { "Content-Type": "audio/mpeg" } });

  const c = await el<Conv>(`/v1/convai/conversations/${encodeURIComponent(id)}`);
  const raw = String(c.analysis?.data_collection_results?.ideal_rewrite?.value ?? "");
  const all = voices();
  const recVoice = (all.find((v) => v.key === "lib_gemma_northern") ?? all.find((v) => v.gender === "female"))?.voiceId;
  const patVoice = (all.find((v) => v.key === "clone_founder") ?? all.find((v) => v.gender === "male"))?.voiceId;
  const inputs = raw
    .split(/\n|(?=(?:RECEPTIONIST|PATIENT)\s*:)/i)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const m = /^(RECEPTIONIST|PATIENT)\s*:\s*(.+)$/i.exec(l);
      if (!m) return null;
      return { text: m[2].trim(), voice_id: m[1].toUpperCase() === "RECEPTIONIST" ? recVoice : patVoice };
    })
    .filter((x): x is { text: string; voice_id: string | undefined } => Boolean(x && x.voice_id))
    .slice(0, 8);
  if (!inputs.length) return new Response("no ideal rewrite for this call", { status: 404 });

  const res = await fetch("https://api.elevenlabs.io/v1/text-to-dialogue?output_format=mp3_44100_128", {
    method: "POST",
    headers: { "xi-api-key": elKey(), "Content-Type": "application/json" },
    body: JSON.stringify({ inputs, model_id: "eleven_v3" }),
  });
  if (!res.ok) return new Response(`dialogue HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`, { status: 502 });
  const buf = await res.arrayBuffer();
  cache.set(id, buf);
  return new Response(buf, { headers: { "Content-Type": "audio/mpeg" } });
}
