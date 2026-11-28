import CallConsole from "./CallConsole";

export default function Home() {
  return <CallConsole twilioConfigured={Boolean(process.env.EL_PHONE_NUMBER_ID)} />;
}
