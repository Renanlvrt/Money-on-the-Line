// Voice lab API (local only).
// GET  ?preview=<key>        -> mp3 of the preview line in that voice
// GET                         -> list of founder clone keys
// POST multipart audio        -> new clone (key in ?key=, default clone_founder_v2)
// PUT  {use: key}             -> make that voice the demo caller voice
import { isLocalRequest } from "@/lib/server/el";
import { createClone, preview, readState, setDemoVoice, type VariantId } from "@/lib/server/voicelab";

export async function GET(req: Request) {
  if (!isLocalRequest(req)) return new Response(null, { status: 403 });
  const key = new URL(req.url).searchParams.get("preview");
  const s = await readState();
  if (key) {
    const v = s.voices[key];
    if (!v) return new Response("unknown voice", { status: 404 });
    const res = await preview(v.voiceId, (new URL(req.url).searchParams.get("variant") ?? "v3_plain") as VariantId);
    return new Response(res.body, { headers: { "Content-Type": "audio/mpeg" } });
  }
  const demoId = s.voices.clone_founder?.voiceId;
  return Response.json({
    clones: Object.entries(s.voices)
      .filter(([k, v]) => v.kind === "clone" && k.startsWith("clone_founder"))
      .map(([k, v]) => ({ key: k, isDemo: v.voiceId === demoId })),
  });
}

export async function POST(req: Request) {
  if (!isLocalRequest(req)) return new Response(null, { status: 403 });
  const key = new URL(req.url).searchParams.get("key") || "clone_founder_v2";
  if (!/^clone_founder_[a-z0-9_]+$/.test(key)) return Response.json({ error: "bad key" }, { status: 400 });
  try {
    const id = await createClone(await req.blob(), key);
    return Response.json({ ok: true, key, created: Boolean(id) });
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  if (!isLocalRequest(req)) return new Response(null, { status: 403 });
  const { use } = (await req.json()) as { use: string };
  try {
    await setDemoVoice(use);
    return Response.json({ ok: true });
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 400 });
  }
}
