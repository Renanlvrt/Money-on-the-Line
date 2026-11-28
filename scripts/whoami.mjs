// Read-only status: ElevenLabs workspace access + Twilio numbers/verified callers. Prints no secrets.
import { readFileSync } from "node:fs";
const env = Object.fromEntries(readFileSync(".env.local", "utf8").split(/\r?\n/).filter((l) => l.includes("=") && !l.startsWith("#")).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim()]));
const mask = (n) => (n ? n.slice(0, 4) + "***" + n.slice(-3) : n);
async function main() {
  const h = { headers: { "xi-api-key": env.ELEVENLABS_API_KEY } };
  const sub = await (await fetch("https://api.elevenlabs.io/v1/user/subscription", h)).json();
  console.log("ElevenLabs tier:", sub.tier, "credits used:", sub.character_count, "/", sub.character_limit);
  try {
    const st = JSON.parse(readFileSync("elevenlabs/state.json", "utf8"));
    const a = await fetch("https://api.elevenlabs.io/v1/convai/agents/" + st.agents.caller_street, h);
    console.log("existing agents visible:", a.status === 200);
  } catch { console.log("no state.json"); }
  if (env.TWILIO_ACCOUNT_SID && env.TWILIO_AUTH_TOKEN) {
    const auth = { headers: { Authorization: "Basic " + Buffer.from(`${env.TWILIO_ACCOUNT_SID}:${env.TWILIO_AUTH_TOKEN}`).toString("base64") } };
    const base = `https://api.twilio.com/2010-04-01/Accounts/${env.TWILIO_ACCOUNT_SID}`;
    const acc = await (await fetch(`${base}.json`, auth)).json();
    console.log("Twilio account type:", acc.type, "status:", acc.status);
    const nums = await (await fetch(`${base}/IncomingPhoneNumbers.json`, auth)).json();
    console.log("Twilio numbers:", (nums.incoming_phone_numbers ?? []).map((n) => `${n.phone_number} voice=${n.capabilities?.voice}`));
    const ids = await (await fetch(`${base}/OutgoingCallerIds.json`, auth)).json();
    console.log("Verified caller IDs:", (ids.outgoing_caller_ids ?? []).map((n) => mask(n.phone_number)));
  }
}
main().then(() => process.exit(0));
