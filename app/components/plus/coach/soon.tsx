"use client";

import { AppBar, EmptyState, Page, Scroll } from "../ui/vita";

/** A coach tab that is not built yet. */
export default function CoachSoon({ title }: { title: string }) {
  return (
    <Page>
      <AppBar title={title} back={false} />
      <Scroll dock>
        <EmptyState title="Coming next" subtitle="Use the Vitaway care console for this for now." />
      </Scroll>
    </Page>
  );
}
