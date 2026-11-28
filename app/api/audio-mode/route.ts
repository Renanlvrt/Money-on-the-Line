// Local-only: switches Windows default audio devices for "call from my phone" (Phone Link) demo.
// call   -> Phone Link plays the call into CABLE Input and records from Hi-Fi Cable Output.
// normal -> laptop speakers + built-in microphone.
import { execFile } from "node:child_process";
import path from "node:path";
import { isLocalRequest } from "@/lib/server/el";


export async function POST(req: Request) {
  if (!isLocalRequest(req)) return Response.json({ error: "local only" }, { status: 403 });
  const { mode } = (await req.json()) as { mode: "call" | "normal" | "speaker" };
  if (mode !== "call" && mode !== "normal" && mode !== "speaker") return Response.json({ error: "bad mode" }, { status: 400 });
  const script = path.join(process.cwd(), "scripts", "audio", "set-mode.ps1");
  return new Promise<Response>((resolve) => {
    execFile("pwsh", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", script, mode], { timeout: 20000 }, (err, stdout, stderr) => {
      if (err) resolve(Response.json({ ok: false, error: (stderr || err.message).slice(0, 400) }, { status: 500 }));
      else resolve(Response.json({ ok: true, output: stdout.trim() }));
    });
  });
}
