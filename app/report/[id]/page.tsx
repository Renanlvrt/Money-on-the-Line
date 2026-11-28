import { readFile } from "node:fs/promises";
import path from "node:path";
import { Suspense } from "react";
import Report from "./Report";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

// The friend's FrontDoor manager-portal stylesheet, reused as-is so the report matches his design.
async function portalCss() {
  const html = await readFile(path.join(process.cwd(), "public", "frontdoor", "manager-portal.html"), "utf8");
  return html.match(/<style>([\s\S]*?)<\/style>/)?.[1] ?? "";
}

async function Content(props: Props) {
  const { id } = await props.params;
  const sp = await props.searchParams;
  const receptionist = typeof sp.receptionist === "string" ? sp.receptionist : "receptionist:sarah";
  return <Report id={id} receptionist={receptionist} css={await portalCss()} />;
}

export default function ReportPage(props: Props) {
  return (
    <Suspense fallback={<p>Loading report…</p>}>
      <Content {...props} />
    </Suspense>
  );
}
