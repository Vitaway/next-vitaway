import MetricDetailScreen from "@/app/components/plus/readings/metric-detail";
import RedirectTo from "@/app/components/plus/readings/redirect";

export const metadata = { title: "Health metric" };

export default async function Page({ params }: { params: Promise<{ type: string }> }) {
  const { type } = await params;
  const t = decodeURIComponent(type);
  // The three readings now open in place on My Health; insights screens (activity, meds) keep their page.
  if (t === "glucose" || t === "bp" || t === "weight") return <RedirectTo path={`/metrics?open=${t}`} />;
  return <MetricDetailScreen type={t} />;
}
