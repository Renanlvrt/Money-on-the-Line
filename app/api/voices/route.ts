// Lists the caller voice roster (keys and kinds only; ids stay server-side).
import { voices } from "@/lib/server/el";


export async function GET(req: Request) {
  void req.url; // request-time handler (no caching)
  return Response.json({ voices: voices().map((v) => ({ key: v.key, kind: v.kind, gender: v.gender })) });
}
