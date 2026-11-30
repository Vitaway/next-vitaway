/** Shapes and wording of the care inbox as a coach sees it. Pure, so node --test can load it. */

export type InboxItem = {
  id: number;
  room_id: number;
  client: { account_id: number; name: string };
  status: "waiting" | "answered" | "closed" | string;
  triage: string;
  waiting_minutes: number | null;
  last_message: { preview: string | null; at: string; from: string | null } | null;
  unread: boolean;
};

export function waitLabel(minutes: number): string {
  if (minutes < 60) return `${Math.max(1, Math.round(minutes))} min`;
  if (minutes < 24 * 60) return `${Math.floor(minutes / 60)} h`;
  return `${Math.floor(minutes / (24 * 60))} d`;
}

/** Every state carries a word, not only a colour. */
export function inboxBadge(item: Pick<InboxItem, "triage" | "status" | "waiting_minutes">): { text: string; tone: "bad" | "warn" | "ok" } {
  if (item.triage === "urgent") return { text: "Urgent", tone: "bad" };
  if (item.triage === "support_needed") return { text: "Support needed", tone: "bad" };
  if (item.status === "waiting") return { text: item.waiting_minutes == null ? "Waiting" : `Waiting ${waitLabel(item.waiting_minutes)}`, tone: "warn" };
  if (item.status === "closed") return { text: "Closed", tone: "ok" };
  return { text: "Answered", tone: "ok" };
}

/** The chat a notification points to, from the console-style link data the server saves. */
export function notificationRoom(data: Record<string, unknown> | null | undefined): number | null {
  const id = Number(data?.chatId);
  return data?.source === "vitaway" && Number.isInteger(id) && id > 0 ? id : null;
}
