"use client";

import { useState } from "react";
import { coachSend } from "@/lib/plus/coach";
import { inboxBadge, type InboxItem } from "@/lib/plus/coach-inbox";
import { usePlusPaths } from "@/lib/plus/plus-paths";
import { AppBar, Card, CenterSpinner, EmptyState, ErrorState, Page, Pill, Scroll, useFeedback } from "../ui/vita";
import CoachBell from "./bell";
import { useCoach } from "./frame";
import { useLive } from "./use-live";

const PRESENCE = [
  { id: "online", label: "Online" },
  { id: "busy", label: "Busy" },
  { id: "off", label: "Off" },
];

function PresenceRow() {
  const coach = useCoach();
  const { toast } = useFeedback();
  const { data, load } = useLive<{ status?: string }>("/ehr/presence", 60_000);
  const [saving, setSaving] = useState(false);
  const choose = async (status: string) => {
    if (saving) return;
    setSaving(true);
    try {
      await coachSend("/ehr/presence", { status }, "PUT");
      await load();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not change your status.", { error: true });
    } finally {
      setSaving(false);
    }
  };
  // The front desk is always listed as available; a status choice would change nothing.
  if (coach.kind === "front_desk") {
    return (
      <div className="coach-presence" aria-label="Your status">
        <span>Clients always see the front desk as available.</span>
      </div>
    );
  }
  return (
    <div className="coach-presence" role="group" aria-label="Your status">
      <span>Clients see you as</span>
      {PRESENCE.map((p) => (
        <Pill key={p.id} on={data?.status === p.id} onClick={() => void choose(p.id)}>
          {p.label}
        </Pill>
      ))}
    </div>
  );
}

export default function CoachInbox() {
  const { push } = usePlusPaths();
  const { data, error, load } = useLive<{ items: InboxItem[] }>("/ehr/care-inbox?scope=mine", 15_000);
  return (
    <Page>
      <AppBar title="Inbox" back={false} actions={<CoachBell />} />
      <Scroll dock>
        <PresenceRow />
        {error && !data ? <ErrorState message={error} onRetry={load} /> : null}
        {!data && !error ? <CenterSpinner label="Loading your chats" /> : null}
        {data && data.items.length === 0 ? <EmptyState compact title="No chats yet" subtitle="Messages from your clients show here." /> : null}
        {data?.items.map((item) => {
          const badge = inboxBadge(item);
          return (
            <Card key={item.id} padding={14} style={{ marginBottom: 10 }} onClick={() => push(`/coach/inbox/${item.id}`)}>
              <div className="coach-row">
                <strong>
                  {item.unread ? <i className="coach-dot" aria-label="Unread" /> : null}
                  {item.client.name}
                </strong>
                <span className={`coach-pill ${badge.tone}`}>{badge.text}</span>
              </div>
              <p className="coach-note coach-clip">
                {item.last_message?.from === "staff" ? "You: " : ""}
                {item.last_message?.preview ?? ""}
              </p>
            </Card>
          );
        })}
      </Scroll>
    </Page>
  );
}
