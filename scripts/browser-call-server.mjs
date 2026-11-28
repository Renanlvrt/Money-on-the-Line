// Temporary browser-call demo: local host controls a phone-like guest page.
// Audio runs directly from the guest browser to ElevenLabs; this server only signals ringing.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { randomBytes } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

dotenv.config({ path: ".env.local", quiet: true });

const PORT = Number(process.env.BROWSER_CALL_PORT || 3001);
const AGENT_ID = process.env.EL_AGENT_CALLER_HOME;
if (!/^agent_[A-Za-z0-9]+$/.test(AGENT_ID || "")) throw new Error("EL_AGENT_CALLER_HOME is missing");
const HOST_KEY = randomBytes(24).toString("base64url");
const GUEST_KEY = randomBytes(24).toString("base64url");
const here = path.dirname(fileURLToPath(import.meta.url));
const asset = (name) => path.join(here, "browser-call", name);
const sdkPath = path.join(process.cwd(), "node_modules", "@elevenlabs", "client", "dist", "lib.iife.js");
let publicBase = "";
let call = { version: 0, status: "idle", conversationId: "", startedAt: 0 };

function send(res, status, body, type = "application/json") {
  res.writeHead(status, { "Content-Type": type, "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" });
  res.end(type === "application/json" ? JSON.stringify(body) : body);
}

async function bodyOf(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 4096) throw new Error("Request too large");
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}");
}

function authorised(key) { return key === HOST_KEY || key === GUEST_KEY; }
function guestUrl() { return publicBase ? `${publicBase}/guest?key=${encodeURIComponent(GUEST_KEY)}` : ""; }

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url || "/", "http://localhost");
    if (req.method === "GET" && url.pathname === "/host" && url.searchParams.get("key") === HOST_KEY) {
      return send(res, 200, await readFile(asset("host.html"), "utf8"), "text/html; charset=utf-8");
    }
    if (req.method === "GET" && url.pathname === "/guest" && url.searchParams.get("key") === GUEST_KEY) {
      const html = (await readFile(asset("guest.html"), "utf8"))
        .replace("__AGENT_ID__", AGENT_ID)
        .replace("__GUEST_KEY__", GUEST_KEY);
      return send(res, 200, html, "text/html; charset=utf-8");
    }
    if (req.method === "GET" && url.pathname === "/sdk.js" && authorised(url.searchParams.get("key"))) {
      return send(res, 200, await readFile(sdkPath), "application/javascript; charset=utf-8");
    }
    if (req.method === "GET" && url.pathname === "/api/state" && authorised(url.searchParams.get("key"))) {
      return send(res, 200, { ...call, guestUrl: url.searchParams.get("key") === HOST_KEY ? guestUrl() : undefined });
    }
    if (req.method === "POST" && url.pathname.startsWith("/api/")) {
      const data = await bodyOf(req);
      const host = data.key === HOST_KEY;
      const guest = data.key === GUEST_KEY;
      if (!host && !guest) return send(res, 403, { error: "Invalid call link" });
      if (url.pathname === "/api/public-url" && host) {
        const candidate = new URL(data.url);
        if (candidate.protocol !== "https:" || !candidate.hostname.endsWith(".trycloudflare.com"))
          return send(res, 400, { error: "Expected the temporary HTTPS tunnel URL" });
        publicBase = candidate.origin;
        return send(res, 200, { ok: true, guestUrl: guestUrl() });
      }
      if (url.pathname === "/api/start" && host) {
        call = { version: call.version + 1, status: "ringing", conversationId: "", startedAt: Date.now() };
        return send(res, 200, { ok: true, ...call });
      }
      if (url.pathname === "/api/answer" && guest && call.status === "ringing") {
        call.status = "live";
        return send(res, 200, { ok: true });
      }
      if (url.pathname === "/api/conversation" && guest && call.status === "live" && /^conv_[A-Za-z0-9]+$/.test(data.id || "")) {
        call.conversationId = data.id;
        return send(res, 200, { ok: true });
      }
      if (url.pathname === "/api/end" && (host || guest)) {
        call.status = call.status === "ringing" ? "declined" : "ended";
        return send(res, 200, { ok: true });
      }
      if (url.pathname === "/api/failed" && guest) {
        call.status = "failed";
        return send(res, 200, { ok: true });
      }
    }
    return send(res, 404, { error: "Not found" });
  } catch (error) {
    return send(res, 500, { error: error instanceof Error ? error.message : "Server error" });
  }
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`Browser call host: http://127.0.0.1:${PORT}/host?key=${HOST_KEY}`);
  console.log(`Local guest preview: http://127.0.0.1:${PORT}/guest?key=${GUEST_KEY}`);
});
