"use client";

import { coachGet, coachSend } from "@/lib/plus/coach";
import { notificationRoom, type InboxItem } from "@/lib/plus/coach-inbox";
import { usePlusPaths } from "@/lib/plus/plus-paths";
import { ActionButton, AppBar, Card, CenterSpinner, EmptyState, ErrorState, Page, Scroll } from "../ui/vita";
import { useLive } from "./use-live";

type Note = { id: string; title: string; message: string; read: boolean; createdAt: string; data: Record<string, unknown> };

export default function CoachNotifications() {
  const { push } = usePlusPaths();
  const { data, error, load } = useLive<Note[]>("/notifications", 30_000);

  const open = async (note: Note) => {
    if (!note.read) await coachSend(`/notifications/${note.id}/read`, {}, "PATCH").catch(() => undefined);
    const room = notificationRoom(note.data);
    if (!room) return void load();
    const inbox = await coachGet<{ items: InboxItem[] }>("/ehr/care-inbox?scope=mine").catch(() => null);
    const chat = inbox?.items.find((item) => item.room_id === room);
    push(chat ? `/coach/inbox/${chat.id}` : "/coach/inbox");
  };

  return (
    <Page>
      <AppBar title="Notifications" backTo="/coach" />
      <Scroll dock>
        {error && !data ? <ErrorState message={error} onRetry={load} /> : null}
        {!data && !error ? <CenterSpinner label="Loading notifications" /> : null}
        {data && data.length === 0 ? <EmptyState compact title="Nothing new" subtitle="New messages from your clients show here." /> : null}
        {data?.some((note) => !note.read) ? (
          <div style={{ marginBottom: 12 }}>
            <ActionButton
              small
              tone="white"
              label="Mark all as read"
              onClick={async () => {
                await coachSend("/notifications/read-all").catch(() => undefined);
                await load();
              }}
            />
          </div>
        ) : null}
        {data?.map((note) => (
          <Card key={note.id} padding={14} style={{ marginBottom: 10 }} onClick={() => void open(note)}>
            <div className="coach-row">
              <strong>
                {note.read ? null : <i className="coach-dot" aria-label="Unread" />}
                {note.title}
              </strong>
              <span className="coach-note">{new Date(note.createdAt).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span>
            </div>
            <p className="coach-note">{note.message}</p>
          </Card>
        ))}
      </Scroll>
    </Page>
  );
}
