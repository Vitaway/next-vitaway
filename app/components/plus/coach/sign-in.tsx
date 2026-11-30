"use client";

import { useEffect, useState } from "react";
import { Lock, MdLogin, Sms } from "@/lib/plus/icons";
import { coachConfirmCode, coachSignIn, loadCoachSession } from "@/lib/plus/coach";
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
    } finally {
      setBusy(false);
    }
  };

  const submit = () =>
    run(async () => {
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
          title="Coach sign in"
          subtitle={challenge ? `Enter the code we emailed to ${email.trim()}.` : "Use your care team email and password."}
          error={error}
        />
        <Gap h={28} />
        {challenge ? (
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
        <ActionButton full type="submit" label={challenge ? "Confirm code" : "Sign in"} loading={busy} icon={<MdLogin size={16} />} />
        {challenge ? <AuthTextButton label="Start again" onClick={startAgain} /> : null}
      </form>
    </AuthScreen>
  );
}
