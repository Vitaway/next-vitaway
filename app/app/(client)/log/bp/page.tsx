import RedirectTo from "@/app/components/plus/readings/redirect";

export const metadata = { title: "bp" };

export default function Page() {
  return <RedirectTo path="/metrics?open=bp&log=1" />;
}
