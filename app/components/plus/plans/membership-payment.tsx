"use client";

import { useEffect, useState } from "react";
import { Clock, Warning2 } from "@/lib/plus/icons";
import { useT } from "@/lib/plus/i18n";
import { usePlusPaths } from "@/lib/plus/plus-paths";
import { mobileRequest } from "@/lib/plus/client/api";
import { CREDIT_KEY } from "@/lib/plus/client/care-plan";
import { invalidate } from "@/lib/plus/client/use-resource";
import { ActionButton, AppBar, Card } from "../ui/vita";

/** Waits for IremboPay while the member pays in the checkout tab, then asks them to choose a programme. */
export function MembershipPayment({ reference, checkoutUrl, testPayment, title, price }: { reference: string; checkoutUrl: string | null; testPayment?: boolean; title: string; price: number }) {
  const t = useT();
  const { replace } = usePlusPaths();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let live = true;
    let timer: number | null = null;
    const check = async () => {
      if (timer) window.clearTimeout(timer);
      try {
        const body = await mobileRequest<{ status?: string }>(`/api/v1/mobile/membership-packages/payments/${encodeURIComponent(reference)}`);
        if (!live) return;
        if (body?.status === "completed") {
          invalidate(CREDIT_KEY, "/transactions/");
          replace("/programmes");
          return;
        }
        if (body?.status === "failed") return setFailed(true);
      } catch {
        /* keep checking */
      }
      if (live) timer = window.setTimeout(check, 5000);
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") void check();
    };
    void check();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      live = false;
      if (timer) window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [reference, replace]);

  return (
    <div className="vita-page w-narrow" style={{ background: "var(--vc-canvas)" }}>
      <AppBar title={t("payment")} backTo="/plans" />
      <div style={{ flex: 1, overflowY: "auto", padding: "16px 16px 28px", display: "flex", flexDirection: "column", gap: 12 }}>
        <Card padding={20} style={{ textAlign: "center" }}>
          <div style={{ display: "flex", justifyContent: "center", marginBottom: 10 }}>
            {failed ? <Warning2 size={56} color="#C2410C" variant="Bold" /> : <Clock size={56} color="#F5A623" variant="Bulk" />}
          </div>
          <p style={{ margin: 0, fontSize: 19, fontWeight: 800, color: "var(--vc-ink)" }}>{failed ? t("programme_payment_failed") : t("payment_waiting")}</p>
          <p style={{ margin: "8px 0 0", fontSize: 14, lineHeight: 1.45, color: "rgba(var(--vc-navy-rgb),0.6)" }}>
            {failed ? t("payment_failed_body") : testPayment ? t("payment_test_waiting_body") : t("payment_waiting_body")}
          </p>
          <p style={{ margin: "12px 0 0", fontSize: 15, fontWeight: 700, color: "var(--vc-ink)" }}>{title}</p>
          <p style={{ margin: "4px 0 0", fontSize: 22, fontWeight: 800, color: "var(--vc-amount)" }}>{price.toLocaleString("en-US")} RWF</p>
        </Card>
        {failed ? (
          <ActionButton full label={t("payment_try_again")} onClick={() => replace("/plans")} />
        ) : checkoutUrl ? (
          <ActionButton full tone="teal" label={t("paid_open_checkout")} onClick={() => void window.open(checkoutUrl, "_blank", "noopener")} />
        ) : null}
      </div>
    </div>
  );
}
