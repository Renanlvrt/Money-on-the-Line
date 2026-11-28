// Blocks commits that contain secrets, env files, recordings or personal info.
// Runs as a git pre-commit hook (npm run hooks:install) and via `npm run secrets:check`.
import { execSync } from "node:child_process";

const staged = execSync("git diff --cached --name-only --diff-filter=ACM", { encoding: "utf8" }).split("\n").filter(Boolean);
const badFile = /(^|\/)\.env(?!\.example$)|\.(mov|mp4|mp3|wav|m4a|webm|ogg|pem|key|p12)$|(^|\/)recordings\/|elevenlabs\/state\.json$/i;
const badContent = [
  /sk_[a-f0-9]{30,}/i, // ElevenLabs API key
  /\bAC[a-f0-9]{32}\b/, // Twilio Account SID
  /\bSK[a-f0-9]{32}\b/, // Twilio API key
  /(api[_-]?key|auth[_-]?token|secret)\s*[:=]\s*["']?[A-Za-z0-9_\-]{20,}/i,
  /[A-Za-z0-9._%+-]+@gmail\.com/i,
  /\+44\s?7\d{3}\s?\d{6}/, // UK mobile numbers
  /C:\Users\[^\]+|\/c\/Users\/[^/]+/i, // local user paths
];
const problems = [];
for (const f of staged) {
  if (badFile.test(f)) { problems.push(`blocked file: ${f}`); continue; }
  let diff = "";
  try { diff = execSync(`git diff --cached -U0 -- "${f}"`, { encoding: "utf8", maxBuffer: 50e6 }); } catch { continue; }
  const added = diff.split("\n").filter((l) => l.startsWith("+") && !l.startsWith("+++")).join("\n");
  for (const re of badContent) if (re.test(added)) problems.push(`possible secret/personal data in ${f}: ${re}`);
}
if (problems.length) {
  console.error("Commit blocked by scripts/check-secrets.mjs:\n- " + problems.join("\n- "));
  process.exit(1);
}
console.log(`secrets check ok (${staged.length} staged files)`);
