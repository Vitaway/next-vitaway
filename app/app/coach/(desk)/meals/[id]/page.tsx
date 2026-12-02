import CareMealCheck from "@/app/components/plus/coach/meal-check";

export const metadata = { title: "Care team · Meal check" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <CareMealCheck id={(await params).id} />;
}
