import RedirectTo from "@/app/components/plus/readings/redirect";

export const metadata = { title: "weight" };

export default function Page() {
  return <RedirectTo path="/metrics?open=weight&log=1" />;
}
