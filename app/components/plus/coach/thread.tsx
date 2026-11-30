"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { coachGet, coachSend } from "@/lib/plus/coach";
import type { InboxItem } from "@/lib/plus/coach-inbox";
import { usePlusPaths } from "@/lib/plus/plus-paths";
import { ActionButton, AppBar, CenterSpinner, ErrorState, Page, Scroll, useFeedback } from "../ui/vita";
import { useLive } from "./use-live";

type Message = {
  id: number;
  sender: { id: number; first_name: string; staff: boolean };
  content: string | null;
  at: string;
  kind: string;
  attachment: { kind: string; name: string } | null;
  image: string | null;
  deleted: boolean;
  safety: boolean;
};

type Thread = { conversation: InboxItem | null; messages: Message[] };

function body(m: Message): string {
  if (m.deleted) return "Message deleted";
  if (m.content?.trim()) return m.content;
  if (m.attachment || m.image) return "Sent a file. Open it in the care console.";
  return "";
}

const time = (at: string) => new Date(at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export default function CoachThread({ id }: { id: string }) {
  const { replace } = usePlusPaths();
  const { toast } = useFeedback();
  const [data, setData] = useState<Thread | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const shown = useRef<string | null>(null);
  // Opening a chat is recorded as viewing the client's record, so the list is polled and the chat is only
  // fetched again when there is something new.
  const inbox = useLive<{ items: InboxItem[] }>("/ehr/care-inbox?scope=mine", 8_000);
  const newest = inbox.data?.items.find((item) => String(item.id) === id)?.last_message?.at ?? null;

  const load = useCallback(async () => {
    try {
      const next = await coachGet<Thread>(`/ehr/care-inbox/${id}`);
      shown.current = next.conversation?.last_message?.at ?? null;
      setData(next);
      setError(null);
    } catch (err) {
      if ((err as { statusCode?: number }).statusCode === 401) replace("/coach/signin");
      else setError(err instanceof Error ? err.message : "Could not open this chat.");
    }
  }, [id, replace]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (newest && shown.current && newest > shown.current) void load();
  }, [newest, load]);

  const count = data?.messages.length ?? 0;
  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [count]);

  const send = async () => {
    const reply = text.trim();
    if (!reply || sending) return;
    setSending(true);
    try {
      const next = await coachSend<Thread>(`/ehr/care-inbox/${id}/messages`, { text: reply });
      shown.current = next.conversation?.last_message?.at ?? null;
      setData(next);
      setText("");
    } catch (err) {
      toast(err instanceof Error ? err.message : "Your reply was not sent.", { error: true });
    } finally {
      setSending(false);
    }
  };

  return (
    <Page>
      <AppBar title={data?.conversation?.client.name ?? "Chat"} backTo="/coach/inbox" />
      <Scroll dock>
        {error && !data ? <ErrorState message={error} onRetry={load} /> : null}
        {!data && !error ? <CenterSpinner label="Opening chat" /> : null}
        {data?.messages.map((m) =>
          m.kind === "system" ? (
            <p key={m.id} className="coach-system">{body(m)}</p>
          ) : (
            <div key={m.id} className={m.sender.staff ? "coach-msg mine" : "coach-msg"}>
              {m.safety ? <span className="coach-pill bad">Check on this client</span> : null}
              <p>{body(m)}</p>
              <time>{time(m.at)}</time>
            </div>
          ),
        )}
        <div ref={end} />
      </Scroll>
      {data ? (
        <form
          className="coach-composer"
          onSubmit={(event) => {
            event.preventDefault();
            void send();
          }}
        >
          <textarea aria-label="Your reply" placeholder="Write a reply" rows={2} value={text} maxLength={4000} onChange={(event) => setText(event.target.value)} />
          <ActionButton type="submit" label="Send" tone="teal" small loading={sending} disabled={!text.trim()} />
        </form>
      ) : null}
    </Page>
  );
}
