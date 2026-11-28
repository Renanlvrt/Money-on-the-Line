import Scorecard from "./Scorecard";

export default async function ScorePage(props: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { id } = await props.params;
  const sp = await props.searchParams;
  const receptionist = typeof sp.receptionist === "string" ? sp.receptionist : "receptionist:sarah";
  return <Scorecard id={id} receptionist={receptionist} />;
}
