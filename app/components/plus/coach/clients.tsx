"use client";

import { useState } from "react";
import { usePlusPaths } from "@/lib/plus/plus-paths";
import { AppBar, Card, CenterSpinner, EmptyState, ErrorState, Page, Scroll } from "../ui/vita";
import CoachBell from "./bell";
import { useLive } from "./use-live";

export type CareClient = {
  id: string;
  account_id: number | null;
  first_name: string | null;
  last_name: string | null;
  user_identifier?: string | null;
  reported_conditions?: string | null;
  health_goals?: string | null;
  is_test?: boolean;
};

export const clientName = (c: CareClient) => `${c.first_name ?? ""} ${c.last_name ?? ""}`.trim() || c.user_identifier || "Client";

/** Everyone this person may open; the server decides who that is. */
export default function CareClients() {
  const { push } = usePlusPaths();
  const { data, error, load } = useLive<CareClient[]>("/ehr/patients", 120_000);
  const [q, setQ] = useState("");
  const rows = (data ?? [])
    .filter((c) => c.account_id != null && !c.is_test)
    .filter((c) => `${clientName(c)} ${c.user_identifier ?? ""}`.toLowerCase().includes(q.trim().toLowerCase()))
    .sort((a, b) => clientName(a).localeCompare(clientName(b)));
  return (
    <Page>
      <AppBar title="Clients" back={false} actions={<CoachBell />} />
      <Scroll dock>
        <input className="care-input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or record number" aria-label="Search clients" />
        {error && !data ? <ErrorState message={error} onRetry={load} /> : null}
        {!data && !error ? <CenterSpinner label="Loading clients" /> : null}
        {data && rows.length === 0 ? <EmptyState compact title="No clients" subtitle={q ? "Nothing matches that search." : "Clients you look after show here."} /> : null}
        <p className="coach-note" style={{ margin: "10px 2px" }}>{data ? `${rows.length} client${rows.length === 1 ? "" : "s"}` : ""}</p>
        {rows.slice(0, 100).map((c) => (
          <Card key={c.id} padding={14} style={{ marginBottom: 10 }} onClick={() => push(`/coach/clients/${c.account_id}`)}>
            <strong>{clientName(c)}</strong>
            <p className="coach-note">{[c.user_identifier, c.reported_conditions || c.health_goals].filter(Boolean).join(" · ")}</p>
          </Card>
        ))}
        {rows.length > 100 ? <p className="coach-note">Showing the first 100. Search to find others.</p> : null}
      </Scroll>
    </Page>
  );
}
