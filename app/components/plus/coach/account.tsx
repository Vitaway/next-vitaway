"use client";

import { useEffect, useState } from "react";
import { signOutCoach } from "@/lib/plus/coach";
import { coachAlertsOn, disableCoachAlerts, enableCoachAlerts } from "@/lib/plus/coach-push";
import { usePlusPaths } from "@/lib/plus/plus-paths";
import { ActionButton, AppBar, Card, Page, Scroll, useFeedback } from "../ui/vita";
import { useCoach } from "./frame";

export default function CoachAccount() {
  const coach = useCoach();
  const { push, replace } = usePlusPaths();
  const { toast } = useFeedback();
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
          <p className="coach-note">{coach.email}</p>
          <p className="coach-note">Coach view signs out after 15 minutes without use.</p>
        </Card>
        <Card padding={16} style={{ marginBottom: 16 }}>
          <strong>Phone alerts {alerts ? "are on" : "are off"}</strong>
          <p className="coach-note">An alert says only that a client wrote, with no name or message.</p>
          <div style={{ marginTop: 10 }}>
            <ActionButton small tone={alerts ? "white" : "primary"} label={alerts ? "Turn off alerts" : "Turn on alerts"} onClick={toggleAlerts} />
          </div>
        </Card>
        <ActionButton full tone="teal" label="Go to My health" onClick={() => push("/home")} />
        <div style={{ height: 12 }} />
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
