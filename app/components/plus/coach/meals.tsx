"use client";

import { waitLabel } from "@/lib/plus/coach-inbox";
import { usePlusPaths } from "@/lib/plus/plus-paths";
import { AppBar, Card, CenterSpinner, EmptyState, ErrorState, Page, Scroll } from "../ui/vita";
import CoachBell from "./bell";
import { useCoach } from "./frame";
import CareMealImage from "./meal-photo";
import { useLive } from "./use-live";

export type CareMeal = {
  id: number;
  meal_type: string;
  status: string;
  status_label: string;
  eaten_at: string;
  waiting_minutes?: number | null;
  patient: { account_id: number; name: string | null };
};

export function MealRow({ meal, onClick }: { meal: CareMeal; onClick: () => void }) {
  return (
    <Card padding={10} style={{ marginBottom: 10 }} onClick={onClick}>
      <div className="care-meal-row">
        <CareMealImage id={meal.id} />
        <div style={{ minWidth: 0, flex: 1 }}>
          <strong>{meal.patient.name ?? "Client"}</strong>
          <p className="coach-note">
            {meal.meal_type} · {new Date(meal.eaten_at).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
          </p>
          <p className="coach-note">{meal.waiting_minutes != null && ["submitted", "in_review"].includes(meal.status) ? `Waiting ${waitLabel(meal.waiting_minutes)}` : meal.status_label}</p>
        </div>
      </div>
    </Card>
  );
}

/** The meal check queue: the reviewer's own clients, oldest first as the server sends it. */
export default function CareMeals() {
  const coach = useCoach();
  const { push } = usePlusPaths();
  const { data, error, load } = useLive<{ can_review: boolean; results: CareMeal[] }>("/ehr/meal-photos/queue", 30_000);
  return (
    <Page>
      <AppBar title="Meal checks" back={coach.kind !== "nutritionist"} backTo="/coach" actions={<CoachBell />} />
      <Scroll dock>
        {error && !data ? <ErrorState message={error} onRetry={load} /> : null}
        {!data && !error ? <CenterSpinner label="Loading meals" /> : null}
        {data && data.results.length === 0 ? <EmptyState compact title="No meals waiting" subtitle="New meal photos from your clients show here." /> : null}
        {data?.results.map((meal) => (
          <MealRow key={meal.id} meal={meal} onClick={() => push(`/coach/meals/${meal.id}`)} />
        ))}
      </Scroll>
    </Page>
  );
}
