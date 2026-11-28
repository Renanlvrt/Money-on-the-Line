// Local-only: presses buttons in the Phone Link call window (Windows UI Automation).
// dial -> press "Call" then "Transfer to PC"; transfer -> "Transfer to PC" so the call audio flows through the laptop (and the AI); hangup -> "End".
import { execFile } from "node:child_process";
import path from "node:path";
import { isLocalRequest } from "@/lib/server/el";

export async function POST(req: Request) {
  if (!isLocalRequest(req)) return Response.json({ error: "local only" }, { status: 403 });
  const { action } = (await req.json()) as { action: "dial" | "transfer" | "hangup" };
  if (!["dial", "transfer", "hangup"].includes(action)) return Response.json({ error: "bad action" }, { status: 400 });
  const script = path.join(process.cwd(), "scripts", "audio", "phonelink.ps1");
  const timeout = action === "hangup" ? "5" : "45";
  return new Promise<Response>((resolve) => {
    execFile("pwsh", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", script, action, "-TimeoutSec", timeout], { timeout: 60000 }, (err, stdout) => {
      const out = stdout.trim();
      resolve(Response.json({ ok: !err, output: out }));
    });
  });
}
