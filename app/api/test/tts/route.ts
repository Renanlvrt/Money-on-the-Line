// Audio test: a short line in the demo caller's voice (ElevenLabs TTS), to check the receptionist hears the AI.
import { elKey, voices } from "@/lib/server/el";

export async function GET(req: Request) {
  void req.url;
  const v = voices().find((x) => x.key === "clone_founder") ?? voices()[0];
  if (!v) return new Response("no voice", { status: 500 });
  const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${v.voiceId}?output_format=mp3_44100_128`, {
    method: "POST",
    headers: { "xi-api-key": elKey(), "Content-Type": "application/json" },
    body: JSON.stringify({ text: "Hiya, this is a sound test. If you can hear me, say: yes, I can hear you.", model_id: "eleven_multilingual_v2" }),
  });
  if (!res.ok) return new Response(`TTS HTTP ${res.status}`, { status: 500 });
  return new Response(res.body, { headers: { "Content-Type": "audio/mpeg" } });
}
