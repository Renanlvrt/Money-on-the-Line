import { contextFor, loadGraph } from "@/lib/graph";
import { DEMO_CALLER, ENVIRONMENTS, planCall, type CallerChoice } from "@/lib/personas";
import { agentId, el, isLocalRequest, pickVoice } from "@/lib/server/el";

let placingCall = false;

export async function POST(req: Request) {
  // This demo can dial only the configured, consented test phone.
  const origin = req.headers.get("origin");
  if (!isLocalRequest(req) || !origin || origin !== new URL(req.url).origin) {
    return Response.json({ error: "Open the app on localhost to place a demo call." }, { status: 403 });
  }
  const target = process.env.DEMO_TARGET_NUMBER;
  const phoneNumberId = process.env.EL_PHONE_NUMBER_ID;
  if (!target || !/^\+[1-9]\d{7,14}$/.test(target) || !phoneNumberId) {
    return Response.json({ error: "Twilio calling needs an outbound number connected to ElevenLabs and a verified demo destination." }, { status: 503 });
  }
  if (placingCall) return Response.json({ error: "A call is already being placed." }, { status: 409 });
  placingCall = true;
  try {
    const body = await req.json() as Partial<CallerChoice> & { receptionistId?: string };
    const { focus } = contextFor(await loadGraph(), body.receptionistId ?? "receptionist:sarah");
    const environment = body.environment && Object.hasOwn(ENVIRONMENTS, body.environment)
      ? body.environment : DEMO_CALLER.environment;
    const plan = planCall({
      practiceName: "Durham Smile Studio",
      scenarioId: body.scenarioId ?? DEMO_CALLER.scenarioId,
      personaName: body.personaName ?? DEMO_CALLER.personaName,
      environment,
      focus,
    });
    const voice = pickVoice(plan.persona.gender, body.voiceKey ?? plan.persona.voiceKey);
    const call = await el<{ success: boolean; conversation_id?: string }>(
      "/v1/convai/twilio/outbound-call",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          agent_id: agentId(`caller_${environment}`),
          agent_phone_number_id: phoneNumberId,
          to_number: target,
          call_recording_enabled: false,
          conversation_initiation_client_data: {
            dynamic_variables: plan.dynamicVariables,
            conversation_config_override: {
              agent: { first_message: "" },
              ...(voice ? { tts: { voice_id: voice.voiceId } } : {}),
            },
          },
        }),
      },
    );
    if (!call.success || !call.conversation_id) {
      return Response.json({ error: "ElevenLabs did not confirm the call. Check the call logs before retrying." }, { status: 502 });
    }
    return Response.json({ conversationId: call.conversation_id, plan });
  } catch {
    return Response.json({ error: "Could not confirm the AI call. Check ElevenLabs and Twilio call logs before retrying." }, { status: 502 });
  } finally {
    placingCall = false;
  }
}
