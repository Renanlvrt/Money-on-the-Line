// Polls one ElevenLabs conversation. When the post-call analysis is ready, scores it with the rubric
// and records it in the receptionist skill graph (idempotent per conversation id).
import { el } from "@/lib/server/el";
import { scoreFromAnalysis, RUBRIC, type SkillId } from "@/lib/rubric";
import { recordCall, type CallKind } from "@/lib/graph";


interface ElConversation {
  conversation_id: string;
  status: string; // initiated | in-progress | processing | done | failed
  transcript?: { role: "agent" | "user"; message: string | null; time_in_call_secs?: number }[];
  metadata?: { call_duration_secs?: number; start_time_unix_secs?: number };
  analysis?: {
    data_collection_results?: Record<string, { value?: unknown; rationale?: string }>;
    evaluation_criteria_results?: Record<string, { result?: string; rationale?: string }>;
    transcript_summary?: string;
    call_successful?: string;
  } | null;
}

function weakest(bySkill: Record<SkillId, number>): SkillId | undefined {
  return [...RUBRIC].sort((a, b) => bySkill[a.id] / a.max - bySkill[b.id] / b.max)[0]?.id;
}
function strongest(bySkill: Record<SkillId, number>): SkillId | undefined {
  return [...RUBRIC].sort((a, b) => bySkill[b.id] / b.max - bySkill[a.id] / a.max)[0]?.id;
}

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const url = new URL(req.url);
  const kind = (url.searchParams.get("kind") ?? "mystery") as CallKind;
  const receptionistId = url.searchParams.get("receptionist") ?? "receptionist:sarah";
  try {
    const c = await el<ElConversation>(`/v1/convai/conversations/${encodeURIComponent(id)}`);
    const results = c.analysis?.data_collection_results ?? {};
    const ready = c.status === "done" && Object.keys(results).length > 0;
    const transcript = (c.transcript ?? [])
      .filter((t) => t.message)
      .map((t) => ({ role: t.role, text: t.message as string, t: t.time_in_call_secs ?? 0 }));
    if (!ready) return Response.json({ status: c.status, ready: false, transcript });

    // A call where the receptionist never really spoke (didn't connect, voicemail, silence) is not scored
    // and never written into the skill graph.
    const spoken = transcript.filter((t) => t.role === "user" && t.text.replace(/[^a-z]/gi, "").length >= 3);
    if (spoken.length < 2)
      return Response.json({ status: c.status, ready: true, notScored: true, reason: "The receptionist was barely heard (call did not connect or audio was silent). Not scored.", transcript });

    const val = (k: string) => results[k]?.value;
    let score: number | undefined;
    let bySkill: Record<SkillId, number> | undefined;
    if (kind === "drill") {
      score = Math.max(0, Math.min(100, Math.round(Number(val("drill_score") ?? 0))));
    } else {
      const s = scoreFromAnalysis(results);
      score = s.total;
      bySkill = s.bySkill;
    }

    // Write into the knowledge graph (local filesystem; skipped where read-only, e.g. Vercel).
    try {
      const evidence = [];
      if (bySkill && typeof val("worst_moment_quote") === "string")
        evidence.push({ skill: weakest(bySkill), quote: String(val("worst_moment_quote")), polarity: "bad" as const });
      if (bySkill && typeof val("best_moment_quote") === "string")
        evidence.push({ skill: strongest(bySkill), quote: String(val("best_moment_quote")), polarity: "good" as const });
      // Drills are scored as one number: spread it over the practised skills so mastery moves.
      const drillSkills: Partial<Record<SkillId, number>> = {};
      if (kind === "drill") for (const r of RUBRIC.filter((x) => ["value_not_price", "objection_handling", "booking_close"].includes(x.id)))
        drillSkills[r.id] = Math.round(((score ?? 0) / 100) * r.max);
      await recordCall({
        conversationId: c.conversation_id,
        receptionistId,
        kind,
        at: new Date((c.metadata?.start_time_unix_secs ?? Date.now() / 1000) * 1000).toISOString(),
        total: score ?? 0,
        bySkill: bySkill ?? drillSkills,
        evidence,
        summary: String(val("call_summary") ?? val("drill_feedback") ?? c.analysis?.transcript_summary ?? ""),
      });
    } catch (e) {
      console.warn("graph write skipped:", (e as Error).message);
    }

    return Response.json({
      status: c.status,
      ready: true,
      kind,
      score,
      bySkill,
      fields: Object.fromEntries(Object.entries(results).map(([k, v]) => [k, v?.value])),
      evaluations: Object.fromEntries(Object.entries(c.analysis?.evaluation_criteria_results ?? {}).map(([k, v]) => [k, v?.result])),
      summary: c.analysis?.transcript_summary,
      durationSecs: c.metadata?.call_duration_secs,
      transcript,
    });
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 500 });
  }
}
