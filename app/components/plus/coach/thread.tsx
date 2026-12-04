"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { coachGet, coachSend, needsAccessReason } from "@/lib/plus/coach";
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

const REASON_KEY = (id: string) => `vitaway.care.reason.${id}`;

export default function CoachThread({ id }: { id: string }) {
  const { replace } = usePlusPaths();
  const { toast } = useFeedback();
  const params = useSearchParams();
  // Admins and clinical leads open chats from the "Everyone" or discipline view; the list is polled in that scope.
  const scope = params?.get("scope") === "all" || params?.get("scope") === "discipline" ? params.get("scope") : "mine";
  const [data, setData] = useState<Thread | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  // A clinical lead who is not on this client's team must say why they are opening the record (audited).
  const [askReason, setAskReason] = useState(false);
  const [reasonText, setReasonText] = useState("");
  const reason = useRef<string>("");
  const end = useRef<HTMLDivElement>(null);
  const shown = useRef<string | null>(null);
  // Opening a chat is recorded as viewing the client's record, so the list is polled and the chat is only
  // fetched again when there is something new.
  const inbox = useLive<{ items: InboxItem[] }>(`/ehr/care-inbox?scope=${scope}`, 8_000);
  const newest = inbox.data?.items.find((item) => String(item.id) === id)?.last_message?.at ?? null;

  useEffect(() => {
    try {
      reason.current = window.sessionStorage.getItem(REASON_KEY(id)) ?? "";
    } catch {
      reason.current = "";
    }
  }, [id]);

  const load = useCallback(async () => {
    try {
      const next = await coachGet<Thread>(`/ehr/care-inbox/${id}`, { reason: reason.current || undefined });
      shown.current = next.conversation?.last_message?.at ?? null;
      setData(next);
      setError(null);
      setAskReason(false);
    } catch (err) {
      if ((err as { statusCode?: number }).statusCode === 401) replace("/coach/signin");
      else if (needsAccessReason(err)) setAskReason(true);
      else setError(err instanceof Error ? err.message : "Could not open this chat.");
    }
  }, [id, replace]);

  const giveReason = () => {
    const why = reasonText.trim();
    if (why.length < 5) {
      toast("Say in a few words why you are opening this chat.", { error: true });
      return;
    }
    reason.current = why;
    try {
      window.sessionStorage.setItem(REASON_KEY(id), why);
    } catch {
      // Session storage may be unavailable; the reason still travels with this screen's requests.
    }
    void load();
  };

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
      const next = await coachSend<Thread>(`/ehr/care-inbox/${id}/messages`, { text: reply }, "POST", { reason: reason.current || undefined });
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
        {askReason && !data ? (
          <form
            className="coach-reason"
            onSubmit={(event) => {
              event.preventDefault();
              giveReason();
            }}
            style={{ display: "grid", gap: 10, padding: 14 }}
          >
            <strong>Why are you opening this chat?</strong>
            <p className="coach-note">This client is not on your list. Your reason is kept in the access log, as in the care console.</p>
            <textarea value={reasonText} onChange={(event) => setReasonText(event.target.value)} rows={3} placeholder="e.g. Covering for the coach on leave" style={{ width: "100%", padding: 10, borderRadius: 10 }} />
            <ActionButton type="submit" label="Open chat" />
          </form>
        ) : null}
        {error && !data ? <ErrorState message={error} onRetry={load} /> : null}
        {!data && !error && !askReason ? <CenterSpinner label="Opening chat" /> : null}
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
