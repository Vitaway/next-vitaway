"use client";

import { useCallback, useEffect, useState } from "react";
import { coachGet } from "@/lib/plus/coach";
import { usePlusPaths } from "@/lib/plus/plus-paths";
import { AppBar, Card, CenterSpinner, EmptyState, ErrorState, Page, Scroll, SectionHead } from "../ui/vita";
import CoachBell from "./bell";
import { useCoach } from "./frame";

type Today = {
  assigned_clients: number;
  summary: { open_items: number; support_needed: number; meal_photos_to_check: number; calls_today: number };
  items: Array<{ key: string; title: string; rule: string; reason?: string; bucket_label: string; client: { name: string } }>;
};

export default function CoachToday() {
  const coach = useCoach();
  const { replace } = usePlusPaths();
  const [data, setData] = useState<Today | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setData(await coachGet<Today>("/ehr/today"));
    } catch (err) {
      if ((err as { statusCode?: number }).statusCode === 401) replace("/coach/signin");
      else setError(err instanceof Error ? err.message : "Could not load today.");
    }
  }, [replace]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <Page>
      <AppBar title="Today" back={false} actions={<CoachBell />} />
      <Scroll dock>
        <p className="coach-hello">Hello {coach.name.split(/\s+/)[0]}</p>
        {error ? <ErrorState message={error} onRetry={load} /> : null}
        {!data && !error ? <CenterSpinner label="Loading today" /> : null}
        {data ? (
          <>
            <div className="coach-tiles">
              <div><b>{data.summary.open_items}</b><span>Open items</span></div>
              <div><b>{data.summary.support_needed}</b><span>Support needed</span></div>
              <div><b>{data.summary.meal_photos_to_check}</b><span>Meals to check</span></div>
              <div><b>{data.summary.calls_today}</b><span>Calls today</span></div>
            </div>
            <SectionHead title={`Your clients · ${data.assigned_clients}`} />
            {data.items.length === 0 ? <EmptyState compact title="Nothing waiting" subtitle="Clients who need you will show here." /> : null}
            {data.items.map((item) => (
              <Card key={item.key} padding={14} style={{ marginBottom: 10 }}>
                <div className="coach-row">
                  <strong>{item.client.name}</strong>
                  <span className="coach-pill">{item.bucket_label}</span>
                </div>
                <p className="coach-title">{item.title}</p>
                <p className="coach-note">{item.reason || item.rule}</p>
              </Card>
            ))}
          </>
        ) : null}
      </Scroll>
    </Page>
  );
}
