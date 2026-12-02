/** Meal checks on the care side: what to send back after a reviewer edits the foods. Pure, so node --test can load it. */

export type CareFood = {
  name: string;
  name_rw?: string | null;
  portion?: string | null;
  unit_key?: string | null;
  quantity?: number | null;
  grams?: number | null;
  preparation?: string | null;
  food_id?: string | null;
  confidence?: number | null;
  origin?: string | null;
  member_changed?: boolean;
};

export type DraftFood = CareFood & { uid: string; edited?: boolean };

export function toDraft(foods: CareFood[]): DraftFood[] {
  return foods.map((food, index) => ({ ...food, uid: `f${index}` }));
}

/** New grams replace the member's portion wording, which would no longer be true. */
export function withGrams(food: DraftFood, grams: number): DraftFood {
  const value = Math.min(5000, Math.max(0, Math.round(grams) || 0));
  return { ...food, grams: value, portion: `${value} g`, unit_key: null, quantity: null, edited: true };
}

export function addedFood(option: { food_key: string; name: string; name_rw?: string | null }, uid: string): DraftFood {
  return { uid, name: option.name, name_rw: option.name_rw ?? null, food_id: option.food_key, grams: 100, portion: "100 g", origin: "search", edited: true };
}

export function foodsEdited(original: CareFood[], draft: DraftFood[]): boolean {
  return draft.length !== original.length || draft.some((food) => food.edited);
}

/** The server takes the same food shape the member app sends; screen-only keys are left out. */
export function toSubmission(draft: DraftFood[]): CareFood[] {
  return draft.map((f) => ({
    name: f.name,
    name_rw: f.name_rw ?? null,
    portion: f.portion ?? null,
    unit_key: f.unit_key ?? null,
    quantity: f.quantity ?? null,
    grams: f.grams ?? null,
    preparation: f.preparation ?? null,
    food_id: f.food_id ?? null,
    confidence: f.confidence ?? null,
    origin: f.origin ?? null,
    member_changed: f.member_changed === true,
  }));
}

/** A new photo can only be asked for with a reason the member can act on. */
export function reviewProblem(outcome: "reviewed" | "needs_retake", note: string): string | null {
  if (outcome === "needs_retake" && !note.trim()) return "Write why you need a new photo, so the client knows what to change.";
  if (note.length > 1000) return "Keep the note under 1,000 characters.";
  return null;
}
