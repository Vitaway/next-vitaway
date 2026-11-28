import RedirectTo from "@/app/components/plus/readings/redirect";

export const metadata = { title: "glucose" };

export default function Page() {
  return <RedirectTo path="/metrics?open=glucose&log=1" />;
}
