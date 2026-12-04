"use client";

import { roleTitle } from "@/lib/plus/coach-rules";
import { usePlusPaths } from "@/lib/plus/plus-paths";
import { AppBar, Card, CenterSpinner, EmptyState, ErrorState, Page, Scroll, SectionHead } from "../ui/vita";
import CoachBell from "./bell";
import { useCoach } from "./frame";
import { useLive } from "./use-live";

type Today = {
  assigned_clients: number;
  summary: { open_items: number; support_needed: number; meal_photos_to_check: number; calls_today: number; readings_to_check: number; unread_messages: number };
  items: Array<{ key: string; kind: string; title: string; rule: string; reason?: string; bucket_label: string; client: { account_id: number; name: string } }>;
};

export default function CoachToday() {
  const coach = useCoach();
  // The server refuses health data to the front desk, so their Today never asks for it.
  if (coach.kind === "front_desk") return <FrontDeskToday />;
  return <CareToday />;
}

/** Front desk: messages addressed to them and the client list, no readings, meals, notes or medicines. */
function FrontDeskToday() {
  const coach = useCoach();
  const { push } = usePlusPaths();
  const { data, error, load } = useLive<{ items: Array<{ unread?: boolean }> }>("/ehr/care-inbox?scope=mine", 30_000);
  const unread = data?.items.filter((item) => item.unread).length;
  return (
    <Page>
      <AppBar title="Today" back={false} actions={<CoachBell />} />
      <Scroll dock>
        <p className="coach-hello">Hello {coach.name.split(/\s+/)[0]}</p>
        <p className="coach-note" style={{ margin: "-8px 0 12px" }}>{roleTitle(coach.role)}</p>
        {error && !data ? <ErrorState message={error} onRetry={load} /> : null}
        <div className="coach-tiles">
          <button type="button" onClick={() => push("/coach/inbox")}>
            <b>{unread ?? 0}</b>
            <span>Unread messages</span>
          </button>
          <button type="button" onClick={() => push("/coach/clients")}>
            <b>{data?.items.length ?? 0}</b>
            <span>Chats with you</span>
          </button>
        </div>
        <Card padding={14} style={{ marginBottom: 10 }}>
          <strong>Always on the care team list</strong>
          <p className="coach-note">Clients see the front desk as available every day, for bookings and general questions. Health questions go to the clinicians and coaches on duty.</p>
        </Card>
        <Card padding={14} style={{ marginBottom: 10 }} onClick={() => push("/coach/clients")}>
          <strong>Clients</strong>
          <p className="coach-note">Names and record numbers. Readings, meals, notes and medicines are not shown to the front desk.</p>
        </Card>
      </Scroll>
    </Page>
  );
}

function CareToday() {
  const coach = useCoach();
  const { push } = usePlusPaths();
  const { data, error, load } = useLive<Today>("/ehr/today", 30_000);
  const nutritionist = coach.kind === "nutritionist";
  const s = data?.summary;
  // Each role starts with its own work: plates and readings for nutritionists, people and messages for coaches.
  const tiles: Array<[number | undefined, string, string]> = nutritionist
    ? [
        [s?.meal_photos_to_check, "Meals to check", "/coach/meals"],
        [s?.readings_to_check, "Readings to check", "/coach/clients"],
        [s?.unread_messages, "Unread messages", "/coach/inbox"],
        [s?.calls_today, "Calls today", "/coach/clients"],
      ]
    : [
        [s?.support_needed, "Support needed", "/coach/clients"],
        [s?.unread_messages, "Unread messages", "/coach/inbox"],
        [s?.calls_today, "Calls today", "/coach/clients"],
        [s?.meal_photos_to_check, "Meals to check", "/coach/meals"],
      ];

  return (
    <Page>
      <AppBar title="Today" back={false} actions={<CoachBell />} />
      <Scroll dock>
        <p className="coach-hello">Hello {coach.name.split(/\s+/)[0]}</p>
        <p className="coach-note" style={{ margin: "-8px 0 12px" }}>{roleTitle(coach.role ?? (nutritionist ? "nutritionist" : "coach"))}</p>
        {error && !data ? <ErrorState message={error} onRetry={load} /> : null}
        {!data && !error ? <CenterSpinner label="Loading today" /> : null}
        {data ? (
          <>
            <div className="coach-tiles">
              {tiles.map(([count, label, to]) => (
                <button key={label} type="button" onClick={() => push(to)}>
                  <b>{count ?? 0}</b>
                  <span>{label}</span>
                </button>
              ))}
            </div>
            <SectionHead title={`Needs you · ${data.assigned_clients} client${data.assigned_clients === 1 ? "" : "s"}`} />
            {data.items.length === 0 ? <EmptyState compact title="Nothing waiting" subtitle="Clients who need you will show here." /> : null}
            {data.items.map((item) => (
              <Card key={item.key} padding={14} style={{ marginBottom: 10 }} onClick={() => push(item.kind === "meal_photos_waiting" ? "/coach/meals" : `/coach/clients/${item.client.account_id}`)}>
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
