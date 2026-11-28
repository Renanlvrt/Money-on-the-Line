"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ConversationProvider, useConversation } from "@elevenlabs/react";
import { SCENARIOS, ENVIRONMENTS, PERSONA_SEEDS, DEMO_CALLER, type EnvironmentId, type CallerChoice } from "@/lib/personas";
import { ROUTES, resolveDevices, setAudioMode, type Route } from "@/lib/client/audio";
import { waitForGreeting, type GreetingWatch } from "@/lib/client/greeting";
import { watchForAnswer, phoneLink, phoneLinkResult, type AnswerWatch } from "@/lib/client/answer";

type Line = { role: "agent" | "user"; text: string };
type PhoneRoute = Route | "twilio";

interface SessionInfo {
  signedUrl: string;
  dynamicVariables: Record<string, string | number>;
  firstMessage: string;
  tts?: { modelId: string; stability: number; similarityBoost: number; speed?: number };
  voice?: { key: string; voiceId: string; kind: string };
  plan: { environment: EnvironmentId; scenario: { label: string; treatment: string }; persona: { name: string; age: number; area: string }; focus: string };
}

export default function CallConsoleWrapper({ twilioConfigured }: { twilioConfigured: boolean }) {
  return (
    <ConversationProvider>
      <CallConsole twilioConfigured={twilioConfigured} />
    </ConversationProvider>
  );
}

function CallConsole({ twilioConfigured }: { twilioConfigured: boolean }) {
  const router = useRouter();
  const [phone, setPhone] = useState("");
  const [route, setRoute] = useState<PhoneRoute>(twilioConfigured ? "twilio" : "speaker");
  const [caller, setCaller] = useState<CallerChoice>(DEMO_CALLER);
  const [shuffling, setShuffling] = useState(false);
  const [receptionistId, setReceptionistId] = useState("receptionist:sarah");
  const [lines, setLines] = useState<Line[]>([]);
  const [info, setInfo] = useState<Pick<SessionInfo, "plan"> | null>(null);
  const [phoneConversation, setPhoneConversation] = useState("");
  const [error, setError] = useState("");
  const [phase, setPhase] = useState<"idle" | "starting" | "ringing" | "live" | "ending">("idle");
  const [transport, setTransport] = useState<"WebSocket" | "">("");
  const [level, setLevel] = useState(0);
  const watchRef = useRef<AnswerWatch | null>(null);
  const greetRef = useRef<GreetingWatch | null>(null);
  const idRef = useRef<string>("");
  const endedRef = useRef(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- restore saved number after hydration
    setPhone(localStorage.getItem("motl_phone") ?? "");
    fetch("/api/voices").then((r) => r.json()).then((v) => {
      if (v.demoNumber && !localStorage.getItem("motl_phone")) setPhone(v.demoNumber);
    }).catch(() => {});
  }, []);

  useEffect(() => {
    if (!phoneConversation) return;
    const abort = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    const query = new URLSearchParams({ receptionist: receptionistId });
    const deadline = Date.now() + 12 * 60_000;
    async function poll() {
      try {
        const response = await fetch(`/api/conversation/${encodeURIComponent(phoneConversation)}?${query}`, { signal: abort.signal });
        if (response.ok && !abort.signal.aborted) {
          const data = await response.json() as { status?: string; transcript?: Line[] };
          if (abort.signal.aborted) return;
          if (data.transcript) setLines(data.transcript);
          if (data.status === "in-progress") setPhase("live");
          if (data.status === "processing" || data.status === "done") {
            setPhase("ending");
            router.push(`/score/${encodeURIComponent(phoneConversation)}?${query}`);
            return;
          }
          if (data.status === "failed") {
            setError("The phone call did not connect. Check the Twilio Voice logs.");
            setPhoneConversation("");
            setPhase("idle");
            return;
          }
        }
      } catch {
        // A new conversation may take a moment to appear.
      }
      if (abort.signal.aborted) return;
      if (Date.now() >= deadline) {
        setError("Call status timed out. Check the Twilio Voice logs before redialing.");
        setPhoneConversation("");
        setPhase("idle");
        return;
      }
      timer = setTimeout(poll, 1500);
    }
    void poll();
    return () => {
      abort.abort();
      clearTimeout(timer);
    };
  }, [phoneConversation, receptionistId, router]);

  const conversation = useConversation({
    onConnect: () => setPhase("live"),
    onMessage: (m) => {
      setLines((ls) => [...ls, { role: (m as { role?: string; source?: string }).role === "agent" || (m as { source?: string }).source === "ai" ? "agent" : "user", text: m.message }]);
    },
    onDisconnect: () => {
      if (!idRef.current) { setPhase(route === "cables" ? "ringing" : "idle"); return; }
      void finish();
    },
    onError: (msg) => {
      setError(String(msg));
      if (!idRef.current) setPhase(route === "cables" ? "ringing" : "idle");
    },
  });

  async function randomise() {
    setShuffling(true);
    try {
      const r = await fetch(`/api/caller/random?not=${encodeURIComponent(caller.personaName)}`);
      setCaller((await r.json()) as CallerChoice);
    } finally {
      setShuffling(false);
    }
  }

  async function finish() {
    if (endedRef.current) return;
    endedRef.current = true;
    setPhase("ending");
    watchRef.current?.stop();
    greetRef.current?.stop();
    if (route !== "laptop") await phoneLink("hangup");
    if (route !== "twilio" && ROUTES[route].switchDefaults) await setAudioMode("normal").catch((e) => setError((e as Error).message));
    const id = idRef.current;
    if (id) router.push(`/score/${id}?receptionist=${encodeURIComponent(receptionistId)}`);
    else setPhase("idle");
  }

  async function start() {
    setError("");
    setLines([]);
    setTransport("");
    endedRef.current = false;
    idRef.current = "";
    if (route !== "laptop" && !/^\+?\d[\d\s]{7,}$/.test(phone)) return setError("Enter the receptionist's phone number, e.g. +44 7… (receptionist)");
    localStorage.setItem("motl_phone", phone);
    setPhase("starting");
    try {
      if (route === "twilio") {
        const response = await fetch("/api/call", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...caller, receptionistId }),
        });
        const call = await response.json() as { error?: string; conversationId?: string; plan?: SessionInfo["plan"] };
        if (!response.ok || !call.conversationId || !call.plan) throw new Error(call.error ?? "Could not start the phone call.");
        setInfo({ plan: call.plan });
        setPhase("ringing");
        setPhoneConversation(call.conversationId);
        return;
      }
      // Phone Link establishes a usable PC call with the laptop devices first.
      // After transfer, switch its active audio session to the virtual cables.
      if (ROUTES[route].switchDefaults) await setAudioMode("normal");
      const dev = await resolveDevices(route);
      if (dev.missing.length) throw new Error(`Audio device not found: ${dev.missing.join(", ")}`);
      const res = await fetch("/api/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "mystery", receptionistId, ...caller, phoneMode: route === "hfp" || route === "cables" }),
      });
      const s = (await res.json()) as SessionInfo & { error?: string };
      if (s.error) throw new Error(s.error);
      setInfo(s);
      const phoneMode = route === "cables" || route === "hfp";
      const begin = async () => {
        const options = {
          dynamicVariables: s.dynamicVariables,
          overrides: { agent: { firstMessage: s.firstMessage }, tts: s.voice ? { voiceId: s.voice.voiceId, ...(s.tts ?? {}) } : undefined },
          inputDeviceId: dev.inputDeviceId,
          outputDeviceId: dev.outputDeviceId,
        };
        conversation.startSession({
          ...options,
          signedUrl: s.signedUrl,
          connectionType: "websocket",
          onConnect: () => {
            if (endedRef.current) { conversation.endSession(); return; }
            idRef.current = conversation.getId();
            setTransport("WebSocket");
            setPhase("live");
          },
        });
      };
      if (route === "speaker") {
        // Real call from the founder's iPhone on speaker: wait for the receptionist's hello, then Alex opens.
        setPhase("ringing");
        await setAudioMode("speaker").catch(() => {}); // laptop speakers on, 100%, unmuted (Alex is heard through the iPhone)
        // 1) Place the call from the iPhone (Phone Link presses the green button itself). 2) Only then listen for hello.
        const d = await phoneLinkResult("dialphone", phone);
        if (endedRef.current) return;
        if (!d.ok) throw new Error(`Phone Link could not place the call: ${d.error || d.output || "unknown error"}`);
        const g = waitForGreeting(setLevel);
        greetRef.current = g;
        const r = await g.promise;
        if (endedRef.current || r === "cancelled") return;
        if (r === "timeout") throw new Error("Nobody answered within 90 s.");
        await begin();
        return;
      }
      if (!phoneMode) { await begin(); return; }

      if (route === "cables") {
        setPhase("ringing");
        const dial = await phoneLinkResult("dial", phone);
        if (!dial.ok) throw new Error(`Phone Link could not automatically dial and transfer: ${dial.error || dial.output || "check that your phone is paired"}`);
        if (endedRef.current) return;
        await setAudioMode("call");
        // Alex has no first line in phone mode: ElevenLabs waits for the receptionist's hello, then replies.
        await begin();
        return;
      }
      phoneLink("dial", phone).then((ok) => {
        if (!ok && !endedRef.current) setError("Phone Link could not automatically dial and transfer this call.");
      });
      setPhase("ringing");
      const w = watchForAnswer(dev.inputDeviceId, setLevel, 70000);
      watchRef.current = w;
      const r = await w.promise;
      if (endedRef.current) return;
      if (r === "timeout") throw new Error("No answer within 70 s.");
      if (r === "cancelled") return;
      await begin();
    } catch (e) {
      setError((e as Error).message);
      setPhase("idle");
      if (route !== "twilio" && ROUTES[route].switchDefaults) await setAudioMode("normal").catch(() => {});
    }
  }

  function hangUp() {
    watchRef.current?.stop();
    greetRef.current?.stop();
    try {
      if (!idRef.current) idRef.current = conversation.getId();
      conversation.endSession();
    } catch {
      /* session not started yet */
    }
    finish();
  }

  const live = phase === "live" || phase === "starting" || phase === "ringing";
  const busy = live || phase === "ending";

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1.1fr]">
      <section className="card space-y-5">
        <div>
          <p className="text-sm text-money">Authorised mystery-patient call</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight">Test your front desk.</h1>
          <p className="mt-2 text-muted">A new caller, voice, background and objection every time. Staff know test calls happen this term, never which one.</p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="label">Receptionist&apos;s phone number</label>
            <input className="input font-mono text-lg" placeholder="+44 7… (receptionist)" value={phone} onChange={(e) => setPhone(e.target.value)} disabled={busy || route === "twilio"} />
          </div>
          <div>
            <label className="label">Receptionist</label>
            <select className="input" value={receptionistId} onChange={(e) => setReceptionistId(e.target.value)} disabled={busy}>
              <option value="receptionist:sarah">Sarah (front desk)</option>
              <option value="receptionist:jo">Jo (new hire)</option>
            </select>
          </div>
          <div className="sm:col-span-2 rounded-2xl border border-money/30 bg-money/5 p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="label">{caller.personaName === DEMO_CALLER.personaName && caller.voiceKey === DEMO_CALLER.voiceKey ? "Demo caller" : "Random caller"}</p>
                {(() => {
                  const p = PERSONA_SEEDS.find((x) => x.name === caller.personaName);
                  return (
                    <>
                      <p className="text-lg font-semibold">{p ? `${p.name}, ${p.age}, ${p.area}` : caller.personaName}</p>
                      <p className="text-sm text-muted">{p?.situation}</p>
                    </>
                  );
                })()}
              </div>
              <div className="flex shrink-0 flex-col gap-2">
                <button className="btn-ghost px-3 py-2 text-sm" onClick={randomise} disabled={live || shuffling}>🎲 {shuffling ? "…" : "Randomise"}</button>
                {caller !== DEMO_CALLER && (
                  <button className="text-xs text-muted hover:text-foreground disabled:opacity-40" onClick={() => setCaller(DEMO_CALLER)} disabled={live}>Back to demo caller</button>
                )}
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-2 text-xs">
              <span className="rounded-full bg-white/5 px-3 py-1">🎙️ {caller.voiceKey.replace(/^designed_|^remix_|^lib_/, "").replace(/_/g, " ") || "random voice"}{caller.voiceKey.startsWith("clone") ? " (your cloned voice)" : caller.voiceKey.startsWith("remix") ? " (remixed clone)" : caller.voiceKey.startsWith("lib_") ? " (real voice)" : " (designed)"}</span>
              <span className="rounded-full bg-white/5 px-3 py-1">💬 {SCENARIOS.find((x) => x.id === caller.scenarioId)?.label}</span>
              <span className="rounded-full bg-white/5 px-3 py-1">🔊 {ENVIRONMENTS[caller.environment].label}</span>
            </div>
          </div>
          <div className="sm:col-span-2">
            <label className="label">Phone line</label>
            <select className="input" value={route} onChange={(e) => setRoute(e.target.value as PhoneRoute)} disabled={busy}>
              {twilioConfigured && <option value="twilio">Twilio · ElevenLabs AI</option>}
              {(Object.keys(ROUTES) as Route[]).map((r) => <option key={r} value={r}>{ROUTES[r].label}</option>)}
            </select>
            <p className="mt-1 text-xs text-muted">{route === "twilio" ? "Calls the verified demo phone." : ROUTES[route].hint}</p>
          </div>
        </div>

        {error && <p className="rounded-xl border border-bad/40 bg-bad/10 p-3 text-sm text-bad">{error}</p>}

        {!live ? (
          <button className="btn-money w-full text-lg" onClick={start} disabled={phase === "ending"}>
            {phase === "ending" ? "Scoring the call…" : "📞  Call the receptionist"}
          </button>
        ) : route === "twilio" ? (
          <p className="text-sm text-muted">Answer and hang up on the demo phone. The scorecard opens after the call.</p>
        ) : (
          <button className="btn-bad w-full text-lg" onClick={hangUp}>End AI &amp; score</button>
        )}
      </section>

      <section className="card flex min-h-[520px] flex-col">
        <div className="flex items-center gap-4">
          <div className="relative grid h-14 w-14 place-items-center rounded-full bg-money/15 text-2xl">
            {live && <span className="ring-pulse absolute inset-0 rounded-full bg-money/40" />}
            <span className="relative">{conversation.isSpeaking ? "🗣️" : "📱"}</span>
          </div>
          <div>
            <p className="font-semibold">{info ? `${info.plan.persona.name}, ${info.plan.persona.age}, ${info.plan.persona.area}` : "Mystery patient"}</p>
            <p className="text-sm text-muted">
              {info ? `${info.plan.scenario.label} · ${ENVIRONMENTS[info.plan.environment].label} · focus: ${info.plan.focus}` : "Waiting to call"}
            </p>
            {phoneConversation && <p className="text-xs text-muted">Twilio phone call · ElevenLabs voice</p>}
            {transport && <p className="text-xs text-muted">Audio transport: {transport}</p>}
          </div>
          <span className={`ml-auto rounded-full px-3 py-1 text-xs ${live ? "bg-money/15 text-money" : "bg-white/5 text-muted"}`}>
            {phase === "starting" ? "connecting…" : phase === "ringing" ? (route === "twilio" ? "waiting for answer" : "ringing… waiting for answer") : phase === "live" ? (route === "twilio" ? "on the call" : conversation.isSpeaking ? "caller speaking" : "listening") : phase === "ending" ? "scoring" : "idle"}
          </span>
        </div>

        <div className="mt-5 flex-1 space-y-3 overflow-y-auto pr-1">
          {phase === "ringing" && route !== "twilio" && (
            <div className="rounded-2xl border border-line p-4">
              {route === "speaker" ? (
                <>
                  <p className="text-sm">📞 Ringing from your iPhone… tap <b>Speaker</b> on the iPhone and keep it next to the laptop. Alex answers as soon as they&apos;ve said hello.</p>
                </>
              ) : (
                <p className="text-sm">📞 Calling from your mobile… Phone Link is transferring the audio to the PC, then the AI connects automatically.</p>
              )}
              <div className="mt-3 h-2 rounded-full bg-white/5"><div className="h-2 rounded-full bg-money transition-all" style={{ width: `${Math.round(level * 100)}%` }} /></div>
              <p className="mt-1 text-[10px] uppercase tracking-wider text-muted">{route === "speaker" ? "laptop mic (listening for hello)" : "line audio"}</p>
            </div>
          )}
          {lines.length === 0 && <p className="text-sm text-muted">{route === "twilio" ? "The transcript appears when ElevenLabs makes it available." : "The live transcript appears here. In phone mode the caller stays silent until the receptionist answers."}</p>}
          {lines.map((l, i) => (
            <div key={i} className={`max-w-[85%] rounded-2xl px-4 py-2 text-sm ${l.role === "agent" ? "bg-money/10 text-foreground" : "ml-auto bg-white/5"}`}>
              <p className="mb-0.5 text-[10px] uppercase tracking-wider text-muted">{l.role === "agent" ? "Mystery patient (AI)" : "Receptionist"}</p>
              {l.text}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
