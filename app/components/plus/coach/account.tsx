"use client";

import { useEffect, useState } from "react";
import { signOutCoach } from "@/lib/plus/coach";
import { coachAlertsOn, disableCoachAlerts, enableCoachAlerts } from "@/lib/plus/coach-push";
import { usePlusAuth } from "@/lib/plus/auth-context";
import { usePlusPaths } from "@/lib/plus/plus-paths";
import { displayAccountName } from "@/lib/plus/session";
import { roleTitle } from "@/lib/plus/coach-rules";
import { ActionButton, AppBar, Card, Page, Scroll, useFeedback } from "../ui/vita";
import { useCoach } from "./frame";

export default function CoachAccount() {
  const coach = useCoach();
  const { push, replace } = usePlusPaths();
  const { toast } = useFeedback();
  // "My health" is a separate member sign-in, which on a shared phone may be someone else's.
  const { session: member, signOut: signOutMember } = usePlusAuth();
  const [alerts, setAlerts] = useState(false);
  useEffect(() => setAlerts(coachAlertsOn()), []);

  const toggleAlerts = async () => {
    try {
      if (alerts) await disableCoachAlerts();
      else await enableCoachAlerts();
      setAlerts(!alerts);
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not change alerts.", { error: true });
    }
  };
  return (
    <Page>
      <AppBar title="Account" back={false} />
      <Scroll dock>
        <Card padding={16} style={{ marginBottom: 16 }}>
          <strong>{coach.name}</strong>
          <p className="coach-note">{roleTitle(coach.role ?? coach.kind)} · {coach.email}</p>
          <p className="coach-note">The care team view signs out after 15 minutes without use.</p>
        </Card>
        <Card padding={16} style={{ marginBottom: 16 }}>
          <strong>Phone alerts {alerts ? "are on" : "are off"}</strong>
          <p className="coach-note">An alert says only that a client wrote, with no name or message.</p>
          <div style={{ marginTop: 10 }}>
            <ActionButton small tone={alerts ? "white" : "primary"} label={alerts ? "Turn off alerts" : "Turn on alerts"} onClick={toggleAlerts} />
          </div>
        </Card>
        <Card padding={16} style={{ marginBottom: 16 }}>
          <strong>My health</strong>
          <p className="coach-note">
            {member
              ? `The member app here is signed in as ${displayAccountName(member)}. Continue only if that is you.`
              : "Your own member account has a separate sign-in."}
          </p>
          <div style={{ marginTop: 10, display: "flex", flexWrap: "wrap", gap: 10 }}>
            {member ? (
              <>
                <ActionButton small tone="teal" label={`Continue as ${displayAccountName(member)}`} onClick={() => push("/home")} />
                <ActionButton
                  small
                  tone="white"
                  label="Use another account"
                  onClick={async () => {
                    await signOutMember();
                    push("/signin");
                  }}
                />
              </>
            ) : (
              <ActionButton small tone="teal" label="Sign in to My health" onClick={() => push("/signin")} />
            )}
          </div>
        </Card>
        <ActionButton
          full
          tone="white"
          label="Sign out"
          onClick={async () => {
            await disableCoachAlerts().catch(() => undefined);
            await signOutCoach();
            replace("/coach/signin");
          }}
        />
      </Scroll>
    </Page>
  );
}
