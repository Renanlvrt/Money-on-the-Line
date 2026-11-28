// Starts a mystery call or a drill: picks persona/scenario/environment/voice, reads the skill graph
// for the receptionist's focus, and returns a signed URL + overrides for the browser session.
import { planCall, SCENARIOS, type EnvironmentId } from "@/lib/personas";
import { loadGraph, contextFor } from "@/lib/graph";
import { agentId, pickVoice, signedUrl, el } from "@/lib/server/el";


interface Body {
  mode: "mystery" | "drill";
  receptionistId?: string;
  scenarioId?: string;
  environment?: EnvironmentId;
  voiceKey?: string;
  personaName?: string;
  /** phone mode: the receptionist speaks first, so the caller waits silently */
  phoneMode?: boolean;
}

async function conversationToken(agent: string): Promise<string> {
  const result = await el<{ token: string }>(`/v1/convai/conversation/token?agent_id=${encodeURIComponent(agent)}`);
  if (!result.token) throw new Error("ElevenLabs did not return a WebRTC token");
  return result.token;
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as Body;
    const receptionistId = body.receptionistId ?? "receptionist:sarah";
    const graph = await loadGraph();
    const ctx = contextFor(graph, receptionistId);
    const receptionist = graph.nodes.find((n) => n.id === receptionistId);
    const plan = planCall({
      practiceName: "Durham Smile Studio",
      scenarioId: body.scenarioId || undefined,
      environment: body.environment || undefined,
      focus: ctx.focus,
      personaName: body.personaName || undefined,
    });
    const voice = pickVoice(plan.persona.gender, body.voiceKey || plan.persona.voiceKey);

    if (body.mode === "drill") {
      const id = agentId("drill");
      return Response.json({
        signedUrl: await signedUrl(id),
        conversationToken: await conversationToken(id).catch(() => undefined),
        voice,
        plan,
        dynamicVariables: {
          receptionist_name: receptionist?.label.split(" ")[0] ?? "there",
          practice_name: "Durham Smile Studio",
          focus: ctx.focus,
          weak_skills: ctx.weak_skills,
          last_score: ctx.last_score,
          persona_name: plan.persona.name,
          treatment: plan.scenario.treatment,
          objection: plan.scenario.objection,
        },
      });
    }

    const id = agentId(`caller_${plan.environment}`);
    return Response.json({
      signedUrl: await signedUrl(id),
      conversationToken: await conversationToken(id).catch(() => undefined),
      voice,
      plan,
      dynamicVariables: plan.dynamicVariables,
      // In phone mode the receptionist answers first ("Durham Smile Studio, Sarah speaking"),
      // so the caller must not speak until it hears them.
      firstMessage: body.phoneMode ? "" : plan.scenario.firstMessage,
      scenarios: SCENARIOS.map((s) => s.id),
    });
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 500 });
  }
}
