// Local-only Phone Link UI automation. Dial opens the configured demo number,
// presses Call, then transfers the answered call to the PC.
import { execFile } from "node:child_process";
import path from "node:path";
import { isLocalRequest } from "@/lib/server/el";

export async function POST(req: Request) {
  if (!isLocalRequest(req)) return Response.json({ error: "local only" }, { status: 403 });
  const { action, phone } = (await req.json()) as { action: "dial" | "dialphone" | "transfer" | "hangup" | "inspect"; phone?: string };
  if (!["dial", "dialphone", "transfer", "hangup", "inspect"].includes(action)) return Response.json({ error: "bad action" }, { status: 400 });
  const number = phone?.replace(/[\s()-]/g, "") ?? "";
  const demoNumber = process.env.DEMO_TARGET_NUMBER?.replace(/[\s()-]/g, "") ?? "";
  if ((action === "dial" || action === "dialphone") && (!/^\+?\d{8,15}$/.test(number) || !demoNumber || number !== demoNumber))
    return Response.json({ error: "Only the configured, consented demo number can be dialled" }, { status: 403 });
  const script = path.join(process.cwd(), "scripts", "audio", "phonelink.ps1");
  const timeout = action === "hangup" ? "5" : "45";
  return new Promise<Response>((resolve) => {
    execFile("pwsh", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", script, action, "-Phone", number, "-TimeoutSec", timeout], { timeout: 70000 }, (err, stdout, stderr) => {
      const out = stdout.trim();
      console.log(`[phonelink ${action}] ${err ? "FAILED " : ""}${out}`);
      resolve(Response.json({ ok: !err, output: out, error: err ? (stderr || out || err.message).slice(0, 300) : undefined }, { status: err ? 502 : 200 }));
    });
  });
}
