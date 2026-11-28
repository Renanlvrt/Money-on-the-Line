// Test page telemetry: prints what the browser measures into the dev-server log (local only).
import { isLocalRequest } from "@/lib/server/el";

export async function POST(req: Request) {
  if (!isLocalRequest(req)) return new Response(null, { status: 403 });
  const { msg } = (await req.json()) as { msg: string };
  console.log(`[audio-test ${new Date().toLocaleTimeString("en-GB")}] ${String(msg).slice(0, 2000)}`);
  return new Response(null, { status: 204 });
}
