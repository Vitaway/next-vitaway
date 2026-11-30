import CoachThread from "@/app/components/plus/coach/thread";

export const metadata = { title: "Coach · Chat" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <CoachThread id={(await params).id} />;
}
