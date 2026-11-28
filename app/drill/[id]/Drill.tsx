"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ConversationProvider, useConversation } from "@elevenlabs/react";

type Line = { role: "agent" | "user"; text: string };

export default function DrillWrapper(props: { fromCall: string; receptionist: string }) {
  return (
    <ConversationProvider>
      <Drill {...props} />
    </ConversationProvider>
  );
}

function Drill({ fromCall, receptionist }: { fromCall: string; receptionist: string }) {
  const router = useRouter();
  const [lines, setLines] = useState<Line[]>([]);
  const [phase, setPhase] = useState<"idle" | "starting" | "live" | "ending">("idle");
  const [error, setError] = useState("");
  const [focus, setFocus] = useState("");
  const idRef = useRef("");
  const endedRef = useRef(false);

  const conversation = useConversation({
    onMessage: (m) => setLines((ls) => [...ls, { role: (m as { role?: string }).role === "agent" ? "agent" : "user", text: m.message }]),
    onDisconnect: () => finish(),
    onError: (msg) => setError(String(msg)),
  });

  function finish() {
    if (endedRef.current) return;
    endedRef.current = true;
    setPhase("ending");
    const id = idRef.current;
    if (id) router.push(`/score/${id}?receptionist=${encodeURIComponent(receptionist)}&kind=drill&from=${fromCall}`);
    else setPhase("idle");
  }

  async function start() {
    setError("");
    setLines([]);
    endedRef.current = false;
    setPhase("starting");
    try {
      const res = await fetch("/api/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "drill", receptionistId: receptionist }),
      });
      const s = await res.json();
      if (s.error) throw new Error(s.error);
      setFocus(String(s.dynamicVariables?.focus ?? ""));
      conversation.startSession({
        signedUrl: s.signedUrl,
        connectionType: "websocket",
        dynamicVariables: s.dynamicVariables,
        overrides: s.voice?.voiceId ? { tts: { voiceId: s.voice.voiceId } } : undefined,
        onConnect: () => {
          idRef.current = conversation.getId();
          setPhase("live");
        },
      });
    } catch (e) {
      setError((e as Error).message);
      setPhase("idle");
    }
  }

  function end() {
    try {
      if (!idRef.current) idRef.current = conversation.getId();
      conversation.endSession();
    } catch {
      /* not started */
    }
    finish();
  }

  const live = phase === "live" || phase === "starting";

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1.2fr]">
      <section className="card space-y-4">
        <p className="text-sm text-money">Mock call · you know it&apos;s AI</p>
        <h1 className="text-3xl font-semibold tracking-tight">Practise with the AI coach.</h1>
        <p className="text-muted">
          The coach plays a patient with the same objection and pushes on your weakest skill{focus ? ` (${focus})` : ""}. Say &quot;feedback&quot; any time to step out
          of the role-play. Two minutes, then you get a score.
        </p>
        {error && <p className="rounded-xl border border-bad/40 bg-bad/10 p-3 text-sm text-bad">{error}</p>}
        {!live ? (
          <button className="btn-money w-full text-lg" onClick={start} disabled={phase === "ending"}>
            {phase === "ending" ? "Scoring your practice…" : "🎧 Start mock call"}
          </button>
        ) : (
          <button className="btn-bad w-full text-lg" onClick={end}>End &amp; get my score</button>
        )}
      </section>
      <section className="card flex min-h-[420px] flex-col">
        <div className="flex items-center justify-between">
          <p className="font-semibold">AI coach</p>
          <span className={`rounded-full px-3 py-1 text-xs ${live ? "bg-money/15 text-money" : "bg-white/5 text-muted"}`}>
            {phase === "live" ? (conversation.isSpeaking ? "coach speaking" : "listening") : phase}
          </span>
        </div>
        <div className="mt-4 flex-1 space-y-3 overflow-y-auto">
          {lines.length === 0 && <p className="text-sm text-muted">The conversation appears here.</p>}
          {lines.map((l, i) => (
            <div key={i} className={`max-w-[85%] rounded-2xl px-4 py-2 text-sm ${l.role === "agent" ? "bg-money/10" : "ml-auto bg-white/5"}`}>
              <p className="mb-0.5 text-[10px] uppercase tracking-wider text-muted">{l.role === "agent" ? "Coach / patient" : "You"}</p>
              {l.text}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
