// Streams the call recording from ElevenLabs without exposing the API key.
import { elKey } from "@/lib/server/el";


export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const res = await fetch(`https://api.elevenlabs.io/v1/convai/conversations/${encodeURIComponent(id)}/audio`, {
    headers: { "xi-api-key": elKey() },
    cache: "no-store",
  });
  if (!res.ok) return new Response("audio not ready", { status: res.status });
  return new Response(res.body, { headers: { "Content-Type": res.headers.get("content-type") ?? "audio/mpeg" } });
}
