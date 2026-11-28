// Picks a fresh random caller (persona + matching voice + scenario + background) for the "Randomise" button.
import { PERSONA_SEEDS, SCENARIOS, ENVIRONMENTS, type EnvironmentId, type CallerChoice } from "@/lib/personas";
import { voices } from "@/lib/server/el";

const pick = <T,>(xs: T[]): T => xs[Math.floor(Math.random() * xs.length)];

export async function GET(req: Request) {
  const exclude = new URL(req.url).searchParams.get("not") ?? "";
  const persona = pick(PERSONA_SEEDS.filter((p) => p.name !== exclude));
  const all = voices();
  const matching = all.filter((v) => v.gender === persona.gender);
  const voice = all.find((v) => v.key === persona.voiceKey) ?? pick(matching.length ? matching : all);
  const choice: CallerChoice = {
    personaName: persona.name,
    voiceKey: voice?.key ?? "",
    scenarioId: pick(SCENARIOS).id,
    environment: pick(Object.keys(ENVIRONMENTS) as EnvironmentId[]),
  };
  return Response.json(choice);
}
