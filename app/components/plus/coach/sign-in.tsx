"use client";

import { useEffect, useState } from "react";
import { Lock, MdLogin, Sms } from "@/lib/plus/icons";
import { coachConfirmCode, coachForgotPassword, coachSignIn, loadCoachSession } from "@/lib/plus/coach";
import { usePlusPaths } from "@/lib/plus/plus-paths";
import { ActionButton } from "../ui/vita";
import { AuthField } from "../ui/fields";
import { AuthHeader, AuthScreen, AuthTextButton, CodeField, EyeToggle, Gap } from "../auth/auth-ui";

export default function CoachSignInScreen() {
  const { push, replace } = usePlusPaths();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [hidden, setHidden] = useState(true);
  const [challenge, setChallenge] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [forgot, setForgot] = useState(false);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    if (loadCoachSession()) replace("/coach");
  }, [replace]);

  const run = async (work: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await work();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
      // A code that was accepted is spent: after a refusal, start again rather than leave a dead code box.
      if (err instanceof Error && (err as { statusCode?: number }).statusCode === 403) {
        setChallenge(null);
        setCode("");
        setPassword("");
      }
    } finally {
      setBusy(false);
    }
  };

  const submit = () =>
    run(async () => {
      if (forgot) {
        if (!email.trim()) throw new Error("Enter your email.");
        await coachForgotPassword(email.trim());
        setSent(true);
        return;
      }
      if (challenge) {
        if (code.trim().length !== 6) throw new Error("Enter the 6-digit code.");
        await coachConfirmCode(challenge, code.trim());
        replace("/coach");
        return;
      }
      if (!email.trim() || !password) throw new Error("Enter your email and password.");
      const result = await coachSignIn(email.trim(), password);
      if (result.kind === "code") setChallenge(result.challengeToken);
      else replace("/coach");
    });

  const startAgain = () => {
    setChallenge(null);
    setCode("");
    setPassword("");
    setError(null);
  };

  return (
    <AuthScreen onBack={challenge ? startAgain : () => push("/signin")}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
        style={{ display: "flex", flexDirection: "column", flex: 1 }}
      >
        <AuthHeader
          title={forgot ? "Reset your password" : "Care team sign in"}
          subtitle={
            forgot
              ? sent
                ? `If ${email.trim()} has an account, we sent a link to it. It works once, for 30 minutes. Open the newest email.`
                : "Enter your care team email and we will email you a link."
              : challenge
                ? `Enter the code we emailed to ${email.trim()}. If you asked for more than one, use the newest.`
                : "Use the email and password you use for the Vitaway care console."
          }
          error={error}
        />
        <Gap h={28} />
        {forgot ? (
          sent ? null : <AuthField label="Email" required hint="Email" icon={<Sms size={22} color="currentColor" />} type="email" inputMode="email" autoComplete="email" name="email" value={email} onChange={setEmail} onEnter={() => void submit()} />
        ) : challenge ? (
          <CodeField value={code} onChange={setCode} onEnter={() => void submit()} />
        ) : (
          <>
            <AuthField label="Email" required hint="Email" icon={<Sms size={22} color="currentColor" />} type="email" inputMode="email" autoComplete="email" name="email" value={email} onChange={setEmail} />
            <Gap h={12} />
            <AuthField
              label="Password"
              required
              hint="Password"
              icon={<Lock size={22} color="currentColor" />}
              type={hidden ? "password" : "text"}
              autoComplete="current-password"
              name="password"
              value={password}
              onChange={setPassword}
              onEnter={() => void submit()}
              suffix={<EyeToggle visible={!hidden} onToggle={() => setHidden((value) => !value)} />}
            />
          </>
        )}
        <Gap h={28} />
        {forgot && sent ? (
          <AuthTextButton label="Back to sign in" onClick={() => { setForgot(false); setSent(false); setError(null); }} />
        ) : (
          <ActionButton full type="submit" label={forgot ? "Email me a link" : challenge ? "Confirm code" : "Sign in"} loading={busy} icon={<MdLogin size={16} />} />
        )}
        {challenge ? <AuthTextButton label="Start again" onClick={startAgain} /> : null}
        {!challenge && !forgot ? <AuthTextButton label="Forgot password?" onClick={() => { setForgot(true); setError(null); }} /> : null}
        {forgot && !sent ? <AuthTextButton label="Back to sign in" onClick={() => { setForgot(false); setError(null); }} /> : null}
      </form>
    </AuthScreen>
  );
}
