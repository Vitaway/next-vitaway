"use client";

import { usePlusPaths } from "@/lib/plus/plus-paths";
import type { InboxItem } from "@/lib/plus/coach-inbox";
import { ActionButton, AppBar, Card, CenterSpinner, ErrorState, Page, Scroll, SectionHead } from "../ui/vita";
import { clientName, type CareClient } from "./clients";
import { useCoach } from "./frame";
import { MealRow, type CareMeal } from "./meals";
import { useLive } from "./use-live";

type Summary = {
  counts: {
    readings?: { last_7_days: number; last_30_days: number };
    meals?: { sent_7_days: number; waiting: number };
    medicines?: { active: number; to_confirm: number };
  };
  care_plan: { programmes: { name: string; status: string; review_date: string | null }[] };
};
type Reading = { id: number; type: string; value: number | null; systolic: number | null; diastolic: number | null; unit: string; effective_at: string; alert_reason?: string | null };

const READING_LABEL: Record<string, string> = { blood_pressure: "Blood pressure", glucose: "Blood sugar", weight: "Weight", steps: "Steps", sleep_hours: "Sleep", water_glasses: "Water" };
const HABITS = ["steps", "sleep_hours", "water_glasses"];

/** One client at a glance. Each part shows only if the server lets this person see it. */
export default function CareClientScreen({ id }: { id: string }) {
  const coach = useCoach();
  const { push } = usePlusPaths();
  const base = `/ehr/patients/${encodeURIComponent(id)}`;
  const summary = useLive<Summary>(`${base}/profile-summary`, 60_000);
  const readings = useLive<{ results: Reading[] }>(`${base}/observations?limit=100`, 60_000);
  const meals = useLive<{ results: CareMeal[] }>(`${base}/meal-photos`, 60_000);
  const list = useLive<CareClient[]>("/ehr/patients", 300_000);
  const inbox = useLive<{ items: InboxItem[] }>("/ehr/care-inbox?scope=mine", 60_000);
  const client = list.data?.find((c) => String(c.account_id) === id);
  const chat = inbox.data?.items.find((item) => String(item.client.account_id) === id);

  const latest = new Map<string, Reading>();
  for (const r of readings.data?.results ?? []) {
    const seen = latest.get(r.type);
    if (READING_LABEL[r.type] && (!seen || r.effective_at > seen.effective_at)) latest.set(r.type, r);
  }
  // Coaches work on habits first; nutritionists on clinical readings first.
  const first = (type: string) => Number(HABITS.includes(type) !== (coach.kind === "coach"));
  const shown = [...latest.values()].sort((a, b) => first(a.type) - first(b.type));
  const c = summary.data?.counts;

  return (
    <Page>
      <AppBar title="Client" backTo="/coach/clients" />
      <Scroll dock>
        <p className="coach-hello">{client ? clientName(client) : "Client"}</p>
        {client ? <p className="coach-note" style={{ margin: "-8px 0 12px" }}>{[client.user_identifier, client.reported_conditions, client.health_goals].filter(Boolean).join(" · ")}</p> : null}
        {chat ? <ActionButton full label="Message" onClick={() => push(`/coach/inbox/${chat.id}`)} /> : null}
        {summary.error && !summary.data ? <ErrorState message={summary.error} onRetry={summary.load} /> : null}
        {!summary.data && !summary.error ? <CenterSpinner label="Loading client" /> : null}
        {c ? (
          <div className="coach-tiles" style={{ marginTop: 12 }}>
            {c.readings ? <div><b>{c.readings.last_7_days}</b><span>Readings, 7 days</span></div> : null}
            {c.meals ? <div><b>{c.meals.sent_7_days}</b><span>Meals, 7 days</span></div> : null}
            {c.meals ? <div><b>{c.meals.waiting}</b><span>Meals waiting</span></div> : null}
            {c.medicines ? <div><b>{c.medicines.active}</b><span>Medicines</span></div> : null}
          </div>
        ) : null}
        {summary.data?.care_plan.programmes.length ? (
          <>
            <SectionHead title="Programmes" />
            {summary.data.care_plan.programmes.map((p) => (
              <Card key={p.name} padding={12} style={{ marginBottom: 8 }}>
                <strong>{p.name}</strong>
                <p className="coach-note">{p.status.replace(/_/g, " ")}{p.review_date ? ` · review ${p.review_date}` : ""}</p>
              </Card>
            ))}
          </>
        ) : null}
        {shown.length ? (
          <>
            <SectionHead title="Latest readings" />
            {shown.map((r) => (
              <Card key={r.type} padding={12} style={{ marginBottom: 8 }}>
                <div className="coach-row">
                  <span>{READING_LABEL[r.type]}</span>
                  <strong>{r.systolic != null ? `${r.systolic}/${r.diastolic}` : r.value} {r.unit.replace(/_/g, " ")}</strong>
                </div>
                <p className="coach-note">{new Date(r.effective_at).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}{r.alert_reason ? ` · ${r.alert_reason}` : ""}</p>
              </Card>
            ))}
          </>
        ) : null}
        {meals.data?.results.length ? (
          <>
            <SectionHead title="Recent meals" />
            {meals.data.results.slice(0, 6).map((meal) => (
              <MealRow key={meal.id} meal={meal} onClick={() => push(`/coach/meals/${meal.id}`)} />
            ))}
          </>
        ) : null}
      </Scroll>
    </Page>
  );
}
