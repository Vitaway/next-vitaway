"use client";

import { Notification } from "@/lib/plus/icons";
import { usePlusPaths } from "@/lib/plus/plus-paths";
import { CircleButton } from "../ui/vita";
import { useLive } from "./use-live";

export default function CoachBell() {
  const { push } = usePlusPaths();
  const { data } = useLive<number | { count?: number; unread?: number }>("/notifications/unread-count", 30_000);
  const unread = typeof data === "number" ? data : (data?.count ?? data?.unread ?? 0);
  return (
    <CircleButton label={unread ? `Notifications, ${unread} unread` : "Notifications"} onClick={() => push("/coach/notifications")}>
      <span className="coach-bell">
        <Notification size={18} color="currentColor" />
        {unread ? <i aria-hidden>{unread > 9 ? "9+" : unread}</i> : null}
      </span>
    </CircleButton>
  );
}
