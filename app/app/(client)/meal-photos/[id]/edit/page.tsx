import { MealPhotoEditScreen } from "@/app/components/plus/meals/meal-photos";

export const metadata = { title: "Fix this meal" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <MealPhotoEditScreen id={Number(id) || 0} />;
}
