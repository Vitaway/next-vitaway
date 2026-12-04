/**
 * Meal photos (BL-141), same contract as Flutter lib/models/meal_photo.dart.
 * GET/POST /api/v1/mobile/meal-photos, GET /api/v1/mobile/meal-photos/:id(/image)
 */
import { apiUrl, mobileRequest } from "./client/api";
import { loadPlusSession } from "./session";
import { prepareImageForUpload } from "./upload-image";

export const MEAL_PHOTOS_PATH = "/api/v1/mobile/meal-photos";
export const MEAL_TYPES = ["breakfast", "lunch", "dinner", "snack", "other"] as const;
export type MealType = (typeof MEAL_TYPES)[number];

export type MealPhotoReview = {
  checked_by: string | null;
  checked_at: string | null;
  note: string | null;
};

export type MealPhotoPoints = {
  awarded: boolean;
  points: number;
  reason: string | null;
  message: string | null;
};

/** W23: a food as stored by the server (with its own snapshot and nutrients). */
export type MealPhotoFood = {
  name: string;
  name_rw: string | null;
  portion: string | null;
  grams: number | null;
  preparation: string | null;
  origin: string | null;
  verified: boolean;
  kcal: number | null;
  /** W24: a reviewer added or changed this food. */
  coach_changed: boolean;
  /** The member changed a recognised food (portion or cooking): shown as "Edited by you". */
  member_changed: boolean;
  /** MiraFood food group ("01".."15") from the food id, for the drawn plate. */
  group_code: string | null;
  protein_g: number | null;
  fibre_g: number | null;
  carbs_g: number | null;
  /** The AI's confidence for a recognised food (0..1). */
  confidence: number | null;
  /** Food key ("mf:…" / "fc:…") when the food comes from the database; null for a typed-in food. */
  food_id: string | null;
  unit_key: string | null;
  quantity: number | null;
  /** Per-100 g figures the server stored with the food, so "Fix this meal" can show figures without a lookup. */
  per_100g: { kcal: number | null; protein_g: number | null; carbs_g: number | null; fat_g: number | null; fibre_g: number | null; sodium_mg: number | null } | null;
  label: "unverified" | "provisional" | null;
};

/** W24: one line of "What changed" after a reviewer edited the foods. */
export type MealFoodChange = { kind: "added" | "removed" | "changed"; name: string; from: string | null; to: string | null };
export type MealPhotoTotals = { kcal: number | null; protein_g: number | null; carbs_g: number | null; fat_g: number | null; fibre_g?: number | null; partial: boolean; unverified: boolean };

export type MealPhoto = {
  foods: MealPhotoFood[];
  totals: MealPhotoTotals | null;
  changes: MealFoodChange[];
  id: number;
  meal_type: string;
  eaten_at: string;
  note: string | null;
  status: string;
  status_label: string;
  review: MealPhotoReview | null;
  retake_of: number | null;
  /** False for a meal typed in without a photo; the app draws a plate from its foods. */
  has_image: boolean;
  image_url: string;
  thumb_url: string;
  created_at: string;
  points?: MealPhotoPoints | null;
  /** W17: kudos from the care team (once per checked photo). */
  kudos?: { message: string; by: string; at: string } | null;
};

export function parseMealPhoto(raw: unknown): MealPhoto {
  const json = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const review = json.review && typeof json.review === "object" ? (json.review as Record<string, unknown>) : null;
  const points = json.points && typeof json.points === "object" ? (json.points as Record<string, unknown>) : null;
  const kudos = json.kudos && typeof json.kudos === "object" ? (json.kudos as Record<string, unknown>) : null;
  const totals = json.totals && typeof json.totals === "object" ? (json.totals as Record<string, unknown>) : null;
  const num = (v: unknown) => (v == null || !Number.isFinite(Number(v)) ? null : Number(v));
  return {
    foods: Array.isArray(json.foods)
      ? json.foods
          .filter((f): f is Record<string, unknown> => !!f && typeof f === "object")
          .map((f) => ({
            name: String(f.name ?? ""),
            name_rw: f.name_rw == null ? null : String(f.name_rw),
            portion: f.portion == null ? null : String(f.portion),
            grams: num(f.grams),
            preparation: f.preparation == null ? null : String(f.preparation),
            origin: f.origin == null ? null : String(f.origin),
            verified: f.verified === true,
            kcal: num((f.nutrients as Record<string, unknown> | null | undefined)?.kcal),
            coach_changed: f.coach_changed === true,
            member_changed: f.member_changed === true,
            group_code: typeof f.food_id === "string" ? (/MF-(\d\d)-/.exec(f.food_id)?.[1] ?? null) : null,
            protein_g: num((f.nutrients as Record<string, unknown> | null | undefined)?.protein_g),
            fibre_g: num((f.nutrients as Record<string, unknown> | null | undefined)?.fibre_g),
            carbs_g: num((f.nutrients as Record<string, unknown> | null | undefined)?.carbs_g),
            confidence: num(f.confidence),
            food_id: typeof f.food_id === "string" && f.food_id ? f.food_id : null,
            unit_key: f.unit_key == null ? null : String(f.unit_key),
            quantity: num(f.quantity),
            per_100g: (() => {
              const per = (f.snapshot as Record<string, unknown> | null | undefined)?.per_100g as Record<string, unknown> | null | undefined;
              if (!per || typeof per !== "object") return null;
              return { kcal: num(per.kcal), protein_g: num(per.protein_g), carbs_g: num(per.carbs_g), fat_g: num(per.fat_g), fibre_g: num(per.fibre_g), sodium_mg: num(per.sodium_mg) };
            })(),
            label: f.label === "unverified" || f.label === "provisional" ? f.label : null,
          }))
      : [],
    changes: Array.isArray(json.changes)
      ? json.changes
          .filter((c): c is Record<string, unknown> => !!c && typeof c === "object" && ["added", "removed", "changed"].includes(String(c.kind)))
          .map((c) => ({ kind: c.kind as MealFoodChange["kind"], name: String(c.name ?? ""), from: c.from == null ? null : String(c.from), to: c.to == null ? null : String(c.to) }))
      : [],
    totals: totals ? { kcal: num(totals.kcal), protein_g: num(totals.protein_g), carbs_g: num(totals.carbs_g), fat_g: num(totals.fat_g), fibre_g: num(totals.fibre_g), partial: totals.partial === true, unverified: totals.unverified === true } : null,
    id: Number(json.id ?? 0),
    meal_type: String(json.meal_type ?? "other"),
    eaten_at: String(json.eaten_at ?? ""),
    note: json.note == null ? null : String(json.note),
    status: String(json.status ?? "submitted"),
    status_label: String(json.status_label ?? ""),
    review: review
      ? {
          checked_by: review.checked_by == null ? null : String(review.checked_by),
          checked_at: review.checked_at == null ? null : String(review.checked_at),
          note: review.note == null ? null : String(review.note),
        }
      : null,
    retake_of: json.retake_of == null ? null : Number(json.retake_of),
    has_image: json.has_image !== false && Boolean(json.image_url),
    image_url: String(json.image_url ?? ""),
    thumb_url: String(json.thumb_url ?? ""),
    created_at: String(json.created_at ?? ""),
    kudos: kudos && kudos.message ? { message: String(kudos.message), by: String(kudos.by ?? ""), at: String(kudos.at ?? "") } : null,
    points: points
      ? {
          awarded: points.awarded === true,
          points: Number(points.points ?? 0),
          reason: points.reason == null ? null : String(points.reason),
          message: points.message == null ? null : String(points.message),
        }
      : null,
  };
}

export async function listMealPhotos(): Promise<MealPhoto[]> {
  const body = await mobileRequest<{ results?: unknown[] }>(MEAL_PHOTOS_PATH);
  return (body?.results ?? []).map(parseMealPhoto);
}

export async function getMealPhoto(id: number): Promise<MealPhoto> {
  return parseMealPhoto(await mobileRequest(`${MEAL_PHOTOS_PATH}/${id}`));
}

export async function uploadMealPhoto(input: {
  /** Omit for a meal typed in without a photo (it must name at least one food). */
  file?: File | null;
  mealType: string;
  note?: string;
  retakeOf?: number | null;
  /** W23: reviewed foods (toSubmission) and the recognition versions, when the member reviewed them. */
  foods?: unknown[];
  mirafoodRequestId?: string | null;
  modelVersion?: string | null;
  datasetVersion?: string | null;
}): Promise<MealPhoto> {
  const form = new FormData();
  if (input.file) form.append("image", await prepareImageForUpload(input.file));
  form.append("meal_type", input.mealType);
  form.append("eaten_at", new Date().toISOString());
  if (input.note?.trim()) form.append("note", input.note.trim());
  if (input.retakeOf) form.append("retake_of", String(input.retakeOf));
  if (input.foods?.length) form.append("foods", JSON.stringify(input.foods));
  if (input.mirafoodRequestId) form.append("mirafood_request_id", input.mirafoodRequestId);
  if (input.modelVersion) form.append("model_version", input.modelVersion);
  if (input.datasetVersion) form.append("dataset_version", input.datasetVersion);
  return parseMealPhoto(await mobileRequest(MEAL_PHOTOS_PATH, { method: "POST", form }));
}

/**
 * "Fix this meal": the corrected foods (toSubmission) and optionally a new note, while the meal still waits for its
 * check. The server refuses (400) once a reviewer has opened or checked it.
 */
export async function updateMealPhotoFoods(id: number, input: { foods: unknown[]; note?: string | null }): Promise<MealPhoto> {
  const body: Record<string, unknown> = { foods: input.foods };
  if (input.note !== undefined) body.note = input.note ?? "";
  return parseMealPhoto(await mobileRequest(`${MEAL_PHOTOS_PATH}/${id}`, { method: "PUT", body }));
}

/** Meal photos are private: fetch with the member token, never as a public URL. */
export async function mealPhotoImageBlob(id: number, thumb = false): Promise<Blob> {
  const token = loadPlusSession()?.mobileToken ?? "";
  const path = `${MEAL_PHOTOS_PATH}/${id}/image${thumb ? "?size=thumb" : ""}`;
  const response = await fetch(apiUrl(path), {
    headers: { Authorization: token ? `Token ${token}` : "", Accept: "image/*" },
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`image ${response.status}`);
  return response.blob();
}
