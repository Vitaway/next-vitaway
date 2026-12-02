"use client";

import { useEffect, useState } from "react";
import { requestSmsInstead } from "@/lib/plus/auth-api";
import { useT } from "@/lib/plus/i18n";

/**
 * "No WhatsApp? Send the code by SMS". Codes go out on WhatsApp first; if the person has no WhatsApp, this sends
 * the SMS the server already had queued, right away. It shows after a short wait so people give WhatsApp a moment.
 */
export function SmsInstead({ phone, afterSeconds = 30 }: { phone: string; afterSeconds?: number }) {
  const t = useT();
  const [wait, setWait] = useState(afterSeconds);
  const [state, setState] = useState<"idle" | "sending" | "sent" | "soon" | "already" | "failed">("idle");
  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);
  if (!phone || wait > 0) return null;
  const send = async () => {
    setState("sending");
    try {
      const result = await requestSmsInstead(phone);
      setState(result.sent ? "sent" : result.reason === "too_soon" ? "soon" : result.reason === "sms_failed" ? "failed" : "already");
    } catch {
      setState("failed");
    }
  };
  return (
    <div className="vita-sms-instead" data-testid="sms-instead" style={{ textAlign: "center" }}>
      {state === "sent" ? (
        <p role="status" style={{ margin: "8px 0 0", fontSize: 14, fontWeight: 700 }}>{t("sms_instead_sent")}</p>
      ) : (
        <>
          <button type="button" className="vita-tap" disabled={state === "sending"} onClick={() => void send()} style={{ minHeight: 44, padding: "0 12px", fontSize: 14, fontWeight: 800, textDecoration: "underline", background: "transparent", border: 0, color: "inherit" }}>
            {state === "sending" ? "…" : t("sms_instead")}
          </button>
          {state === "soon" ? <p role="status" style={{ margin: "4px 0 0", fontSize: 13 }}>{t("sms_instead_soon")}</p> : null}
          {state === "already" ? <p role="status" style={{ margin: "4px 0 0", fontSize: 13 }}>{t("sms_instead_already")}</p> : null}
          {state === "failed" ? <p role="alert" style={{ margin: "4px 0 0", fontSize: 13 }}>{t("sms_instead_failed")}</p> : null}
        </>
      )}
    </div>
  );
}
