// Audio test: transcribe a short recording with ElevenLabs Speech-to-Text (Scribe). Local test page only.
import { elKey } from "@/lib/server/el";

export async function POST(req: Request) {
  const audio = await req.blob();
  for (const model of ["scribe_v2", "scribe_v1"]) {
    const fd = new FormData();
    fd.append("model_id", model);
    fd.append("file", audio, "clip.webm");
    const res = await fetch("https://api.elevenlabs.io/v1/speech-to-text", { method: "POST", headers: { "xi-api-key": elKey() }, body: fd });
    if (res.ok) {
      const j = (await res.json()) as { text?: string };
      return Response.json({ text: j.text ?? "", model });
    }
    if (res.status !== 400 && res.status !== 422) return Response.json({ error: `STT HTTP ${res.status}: ${(await res.text()).slice(0, 200)}` }, { status: 500 });
  }
  return Response.json({ error: "no STT model accepted" }, { status: 500 });
}
