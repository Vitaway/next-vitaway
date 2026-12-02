import CareClientScreen from "@/app/components/plus/coach/client";

export const metadata = { title: "Care team · Client" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <CareClientScreen id={(await params).id} />;
}
