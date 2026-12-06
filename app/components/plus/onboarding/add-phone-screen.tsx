"use client";

import { useEffect, useState } from "react";
import PhoneInput from "@/app/components/inputs/PhoneInput";
import { isValidFullPhone } from "@/lib/phone";
import { usePlusAuth } from "@/lib/plus/auth-context";
import { nextAuthPath } from "@/lib/plus/auth-flow";
import { useAuthGate } from "@/lib/plus/use-auth-gate";
import { usePlusPaths } from "@/lib/plus/plus-paths";
import { useT } from "@/lib/plus/i18n";
import { mobileRequest, MobileApiError } from "@/lib/plus/client/api";
import { applyMobileUserToSession } from "@/lib/plus/mobile-auth";
import PlusLoading from "../plus-loading";
import { ActionButton, useFeedback } from "../ui/vita";
import { AuthHeader, AuthScreen, AuthTextButton, CodeField, Gap, friendlyAuthError } from "../auth/auth-ui";

/** The API sends one code a minute. */
const RESEND_SECONDS = 59;

/**
 * Email and Google sign-ups have no phone, so visit reminders, codes and receipts by WhatsApp or SMS cannot reach
 * them. Asked once after sign-in (skippable); Home keeps a reminder until a number is confirmed.
 */
export default function AddPhoneScreen() {
  const t = useT();
  const { toast } = useFeedback();
  const { completeSignIn, session: live } = usePlusAuth();
  // Someone who already skipped reaches this screen from the Home reminder, so the gate is checked against the un-skipped path.
  const { session, allowed } = useAuthGate("/add-phone", "/signin");
  const { replace } = usePlusPaths();
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"phone" | "code">("phone");
  const [sentOn, setSentOn] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [wait, setWait] = useState(0);

  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  const current = session ?? live;
  if (!current) return <PlusLoading label="Opening Vitaway Plus…" />;
  // Reached from the Home reminder after a skip: the gate wants to send them on, but they asked for this screen.
  if (!allowed && current.phoneSkipped !== true) return <PlusLoading label="Opening Vitaway Plus…" />;

  const fail = (err: unknown, fallback: string) => {
    // A 4xx from the API already says what is wrong ("Invalid or expired verification code", "wait a minute"); show it.
    const apiMessage = err instanceof MobileApiError && err.status >= 400 && err.status < 500 ? err.message.trim() : "";
    const message =
      err instanceof MobileApiError && err.status === 0
        ? t("network_error")
        : apiMessage && apiMessage.length < 200
          ? apiMessage
          : friendlyAuthError(t, err instanceof Error ? err.message : String(err), fallback);
    setError(message);
    toast(message, { error: true });
  };

  const sendCode = async () => {
    if (busy) return;
    if (!isValidFullPhone(phone)) {
      setError(t("invalid_phone"));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const data = await mobileRequest<{ sent_on?: string }>("/api/v1/mobile/auth/phone-add", { method: "POST", body: { phone_number: phone } });
      setSentOn(data.sent_on ?? "");
      setCode("");
      setStep("code");
      setWait(RESEND_SECONDS);
    } catch (err) {
      fail(err, "signup_failed");
    } finally {
      setBusy(false);
    }
  };

  const confirm = async () => {
    if (busy) return;
    if (code.trim().length !== 6) {
      toast(t("code_incomplete"), { error: true });
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const data = await mobileRequest<Record<string, unknown>>("/api/v1/mobile/auth/phone-add-confirm", { method: "POST", body: { phone_number: phone, validation_code: code.trim() } });
      // The mobile key lives in an HttpOnly cookie, so current.mobileToken is empty after a reload or an app reopen.
      // The server has already saved the number by now; merge its answer into the session instead of rebuilding one from a token.
      const fresh = applyMobileUserToSession(current, data);
      const next = { ...fresh, token: current.token, verified: current.verified ?? fresh.verified, needsPhone: false, phoneSkipped: false };
      completeSignIn(next);
      toast(t("add_phone_done"));
      replace(current.phoneSkipped ? "/home" : nextAuthPath(next));
    } catch (err) {
      fail(err, "signup_failed");
    } finally {
      setBusy(false);
    }
  };

  const skip = () => {
    const next = { ...current, phoneSkipped: true };
    completeSignIn(next);
    replace(nextAuthPath(next));
  };

  return (
    <AuthScreen onBack={current.phoneSkipped ? () => replace("/home") : undefined}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void (step === "phone" ? sendCode() : confirm());
        }}
        style={{ display: "flex", flexDirection: "column" }}
      >
        <AuthHeader title={t("add_phone_title")} subtitle={step === "phone" ? t("add_phone_body") : `${t("add_phone_code_body")} ${phone}${sentOn ? ` (${sentOn})` : ""}`} error={error} />
        <Gap h={28} />
        {step === "phone" ? (
          <>
            <PhoneInput label={t("phone")} required value={phone} onChange={setPhone} compact />
            <Gap h={36} />
            <ActionButton full type="submit" label={t("add_phone_send")} loading={busy} />
            <Gap h={12} />
            <AuthTextButton label={t("skip_for_now")} onClick={skip} disabled={busy} />
          </>
        ) : (
          <>
            <CodeField value={code} onChange={setCode} onEnter={() => void confirm()} />
            <Gap h={36} />
            <ActionButton full type="submit" label={t("continue")} loading={busy} />
            <Gap h={12} />
            <AuthTextButton label={wait > 0 ? `${t("resend_code")} (${wait})` : t("resend_code")} onClick={() => void sendCode()} disabled={busy || wait > 0} />
            <AuthTextButton label={t("add_phone_change")} onClick={() => setStep("phone")} disabled={busy} />
          </>
        )}
      </form>
    </AuthScreen>
  );
}
