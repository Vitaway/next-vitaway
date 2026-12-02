"use client";

import { useCallback, useEffect, useState } from "react";
import { coachGet, coachSend } from "@/lib/plus/coach";
import { addedFood, foodsEdited, reviewProblem, toDraft, toSubmission, withGrams, type CareFood, type DraftFood } from "@/lib/plus/coach-meals";
import { usePlusPaths } from "@/lib/plus/plus-paths";
import { ActionButton, AppBar, Card, CenterSpinner, ErrorState, Page, Pill, Scroll, SectionHead, useFeedback } from "../ui/vita";
import CareMealImage from "./meal-photo";

type Detail = {
  id: number;
  meal_type: string;
  status: string;
  status_label: string;
  note: string | null;
  foods: CareFood[];
  totals?: { kcal: number | null; protein_g: number | null; carbs_g: number | null; fat_g: number | null; partial: boolean };
  review: { checked_by: string | null; note: string | null } | null;
  patient: { account_id: number; name: string | null };
  can_send_kudos?: boolean;
  kudos_suggestions?: string[];
};
type Template = { key: string; outcome: string; text_en: string };
type Option = { food_key: string; name: string; name_rw?: string | null };

function AddFood({ onAdd }: { onAdd: (option: Option) => void }) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<Option[] | null>(null);
  useEffect(() => {
    setResults(null);
    if (q.trim().length < 2) return;
    let live = true;
    const timer = window.setTimeout(() => {
      coachGet<{ results: Option[] }>(`/ehr/foods/search?q=${encodeURIComponent(q.trim())}&limit=8`)
        .then((body) => live && setResults(body.results))
        .catch(() => live && setResults([]));
    }, 350);
    return () => {
      live = false;
      window.clearTimeout(timer);
    };
  }, [q]);
  return (
    <div style={{ marginTop: 10 }}>
      <input className="care-input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Add a food" aria-label="Add a food" />
      {results?.length === 0 ? <p className="coach-note">No match.</p> : null}
      {results?.map((option) => (
        <button key={option.food_key} type="button" className="care-option" onClick={() => { onAdd(option); setQ(""); }}>
          {option.name}
          {option.name_rw ? <small> · {option.name_rw}</small> : null}
        </button>
      ))}
    </div>
  );
}

/** One meal: look at the plate, correct the foods, write a note, mark it checked or ask for a new photo. */
export default function CareMealCheck({ id }: { id: string }) {
  const { push } = usePlusPaths();
  const { toast } = useFeedback();
  const [meal, setMeal] = useState<Detail | null>(null);
  const [draft, setDraft] = useState<DraftFood[]>([]);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [template, setTemplate] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const next = await coachGet<Detail>(`/ehr/meal-photos/${encodeURIComponent(id)}`);
      setMeal(next);
      setDraft(toDraft(next.foods ?? []));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not open this meal.");
    }
  }, [id]);
  useEffect(() => {
    void load();
    coachGet<{ results: Template[] }>("/ehr/meal-photos/feedback-templates").then((b) => setTemplates(b.results)).catch(() => undefined);
  }, [load]);

  const open = meal?.status === "submitted" || meal?.status === "in_review";

  const finish = async (outcome: "reviewed" | "needs_retake") => {
    if (!meal || busy) return;
    const problem = reviewProblem(outcome, note);
    if (problem) return toast(problem, { error: true });
    setBusy(true);
    try {
      const chosen = templates.find((t) => t.key === template);
      await coachSend(`/ehr/meal-photos/${meal.id}/review`, {
        outcome,
        note: note.trim() || null,
        ...(outcome === "reviewed" && foodsEdited(meal.foods, draft) ? { foods: toSubmission(draft) } : {}),
        ...(chosen && (chosen.outcome === "any" || chosen.outcome === outcome) ? { template: chosen.key } : {}),
      });
      toast(outcome === "reviewed" ? "Meal marked checked" : "New photo requested");
      push("/coach/meals");
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not save the check.", { error: true });
      void load();
    } finally {
      setBusy(false);
    }
  };

  const kudos = async (message: string) => {
    if (!meal || busy) return;
    setBusy(true);
    try {
      await coachSend(`/ehr/meal-photos/${meal.id}/kudos`, { message });
      toast("Praise sent");
      await load();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not send.", { error: true });
    } finally {
      setBusy(false);
    }
  };

  const totals = meal?.totals;
  return (
    <Page>
      <AppBar title="Meal check" backTo="/coach/meals" />
      <Scroll dock>
        {error ? <ErrorState message={error} onRetry={load} /> : null}
        {!meal && !error ? <CenterSpinner label="Opening the meal" /> : null}
        {meal ? (
          <>
            <CareMealImage id={meal.id} large />
            <div className="coach-row" style={{ marginTop: 10 }}>
              <button type="button" className="care-link" onClick={() => push(`/coach/clients/${meal.patient.account_id}`)}>
                {meal.patient.name ?? "Client"}
              </button>
              <span className="coach-pill">{meal.status_label}</span>
            </div>
            <p className="coach-note">{meal.meal_type}{meal.note ? ` · “${meal.note}”` : ""}</p>
            {totals ? (
              <div className="coach-tiles care-totals">
                {([["kcal", totals.kcal], ["Protein g", totals.protein_g], ["Carbs g", totals.carbs_g], ["Fat g", totals.fat_g]] as const).map(([label, value]) => (
                  <div key={label}><b>{value == null ? "—" : Math.round(value)}</b><span>{label}</span></div>
                ))}
              </div>
            ) : null}
            {totals ? <p className="coach-note">Estimate{totals.partial ? ", some foods have no figures" : ""}. Figures update after you save.</p> : null}

            <SectionHead title="Foods" />
            {draft.map((food) => (
              <Card key={food.uid} padding={12} style={{ marginBottom: 8 }}>
                <div className="coach-row">
                  <strong>{food.name}</strong>
                  {open ? <button type="button" className="care-link" aria-label={`Remove ${food.name}`} onClick={() => setDraft((d) => d.filter((x) => x.uid !== food.uid))}>Remove</button> : null}
                </div>
                {open ? (
                  <label className="care-grams">
                    <input className="care-input" inputMode="numeric" value={food.grams ?? ""} aria-label={`${food.name} grams`} onChange={(e) => setDraft((d) => d.map((x) => (x.uid === food.uid ? withGrams(x, Number(e.target.value.replace(/\D/g, ""))) : x)))} />
                    <span>g</span>
                  </label>
                ) : (
                  <p className="coach-note">{food.portion ?? (food.grams ? `${food.grams} g` : "")}</p>
                )}
              </Card>
            ))}
            {draft.length === 0 ? <p className="coach-note">No foods listed.</p> : null}
            {open ? <AddFood onAdd={(option) => setDraft((d) => [...d, addedFood(option, `n${Date.now()}`)])} /> : null}

            {open ? (
              <>
                <SectionHead title="Note to the client" />
                <div className="care-chips">
                  {templates.map((t) => (
                    <Pill key={t.key} on={template === t.key} onClick={() => { setTemplate(t.key); setNote(t.text_en); }}>
                      {t.text_en.length > 34 ? `${t.text_en.slice(0, 34)}…` : t.text_en}
                    </Pill>
                  ))}
                </div>
                <textarea className="care-input" rows={4} value={note} onChange={(e) => setNote(e.target.value)} placeholder="What went well, and one thing to try" aria-label="Note to the client" />
                <div style={{ display: "grid", gap: 10, marginTop: 12 }}>
                  <ActionButton full label="Mark checked" loading={busy} onClick={() => finish("reviewed")} />
                  <ActionButton full tone="white" label="Ask for a new photo" disabled={busy} onClick={() => finish("needs_retake")} />
                </div>
              </>
            ) : (
              <>
                {meal.review ? <p className="coach-note" style={{ marginTop: 12 }}>Checked by {meal.review.checked_by ?? "the care team"}{meal.review.note ? `: ${meal.review.note}` : ""}</p> : null}
                {meal.can_send_kudos && meal.kudos_suggestions?.length ? (
                  <>
                    <SectionHead title="Send praise" />
                    <div className="care-chips">
                      {meal.kudos_suggestions.map((message) => (
                        <Pill key={message} on={false} onClick={() => void kudos(message)}>{message}</Pill>
                      ))}
                    </div>
                  </>
                ) : null}
              </>
            )}
          </>
        ) : null}
      </Scroll>
    </Page>
  );
}
