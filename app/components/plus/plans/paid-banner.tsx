"use client";

import { TickCircle } from "@/lib/plus/icons";
import { useT } from "@/lib/plus/i18n";
import { usePaidCredit } from "@/lib/plus/client/care-plan";
import { ActionButton } from "../ui/vita";

/** Shown while a paid package is waiting for the member to choose a programme. Renders nothing otherwise. */
export function PaidBanner({ onChoose, style }: { onChoose?: () => void; style?: React.CSSProperties }) {
  const t = useT();
  const credit = usePaidCredit().data;
  if (!credit) return null;
  return (
    <div data-testid="paid-banner" style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 12, padding: 16, borderRadius: 10, background: "var(--vc-tile-mint)", color: "var(--vc-navy)", ...style }}>
      <TickCircle size={28} color="#1d9e75" variant="Bold" />
      <div style={{ flex: "1 1 200px", minWidth: 0 }}>
        <div style={{ fontSize: 15, fontWeight: 800 }}>{t("paid_title", { name: credit.name })}</div>
        <div style={{ marginTop: 3, fontSize: 13, fontWeight: 600, opacity: 0.7 }}>{t("paid_choose_body")}</div>
      </div>
      {onChoose ? <ActionButton small tone="teal" label={t("paid_choose")} onClick={onChoose} /> : null}
    </div>
  );
}
