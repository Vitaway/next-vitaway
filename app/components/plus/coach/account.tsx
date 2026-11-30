"use client";

import { signOutCoach } from "@/lib/plus/coach";
import { usePlusPaths } from "@/lib/plus/plus-paths";
import { ActionButton, AppBar, Card, Page, Scroll } from "../ui/vita";
import { useCoach } from "./frame";

export default function CoachAccount() {
  const coach = useCoach();
  const { push, replace } = usePlusPaths();
  return (
    <Page>
      <AppBar title="Account" back={false} />
      <Scroll dock>
        <Card padding={16} style={{ marginBottom: 16 }}>
          <strong>{coach.name}</strong>
          <p className="coach-note">{coach.email}</p>
          <p className="coach-note">Coach view signs out after 15 minutes without use.</p>
        </Card>
        <ActionButton full tone="teal" label="Go to My health" onClick={() => push("/home")} />
        <div style={{ height: 12 }} />
        <ActionButton
          full
          tone="white"
          label="Sign out"
          onClick={async () => {
            await signOutCoach();
            replace("/coach/signin");
          }}
        />
      </Scroll>
    </Page>
  );
}
