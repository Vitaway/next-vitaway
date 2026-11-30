"use client";

import { useLanguage } from "@/lib/plus/i18n";
import { usePlusPaths } from "@/lib/plus/plus-paths";
import { mobileRequest } from "@/lib/plus/client/api";
import { unwrapEnvelope } from "@/lib/plus/client/insights";
import { useResource } from "@/lib/plus/client/use-resource";
import { MEAL_SLOT_LABELS, useMealPlans } from "@/lib/plus/client/care";
import type { MealPhoto } from "@/lib/plus/meal-photos";

type Target = { kind: string; goal: number | null; source: string };

function useFoodTargets() {
  const r = useResource<Target[]>("/api/v1/mobile/targets/", async () => unwrapEnvelope<{ targets: Target[] }>(await mobileRequest("/api/v1/mobile/targets/")).targets ?? [], { maxAgeMs: 300_000 });
  const of = (k: string) => r.data?.find((x) => x.kind === k) ?? null;
  return { protein: of("protein"), fibre: of("fibre") };
}

const sameDay = (iso: string, d = new Date()) => {
  const x = new Date(iso);
  return x.getFullYear() === d.getFullYear() && x.getMonth() === d.getMonth() && x.getDate() === d.getDate();
};

/**
 * Nutrition · Today vs your targets: carbs, protein, fat and fibre from today's meals (never calories, never a score).
 * A ring fills only where there is a goal (protein and fibre); carbs and fat show the amount alone.
 * Numbers are estimates until the nutritionist checks the meal; the card says so.
 */
export function FoodTargetsCard({ rows }: { rows: MealPhoto[] }) {
  const { t } = useLanguage();
  const { protein, fibre } = useFoodTargets();
  const today = rows.filter((m) => sameDay(m.eaten_at || m.created_at));
  const sum = (k: "carbs_g" | "protein_g" | "fat_g" | "fibre_g") => Math.round(today.reduce((a, m) => a + (m.totals?.[k] ?? 0), 0));
  const f = sum("fibre_g");
  const estimate = today.some((m) => m.status !== "reviewed" || m.totals?.unverified);
  const rings: Array<{ label: string; value: number; goal: number | null; color: string }> = [
    { label: t("ft_carbs"), value: sum("carbs_g"), goal: null, color: "#E8A20C" },
    { label: t("ft_protein"), value: sum("protein_g"), goal: protein?.goal ?? null, color: "var(--vc-navy)" },
    { label: t("ft_fat"), value: sum("fat_g"), goal: null, color: "#7C6BC4" },
    { label: t("ft_fibre"), value: f, goal: fibre?.goal ?? null, color: "#1D9E75" },
  ];
  const fibreLow = fibre?.goal != null && f < fibre.goal;
  return (
    <section className="vita-ft" data-testid="food-targets">
      <div className="vita-ft-head">
        <h2>{t("ft_title")}</h2>
        <span>{protein?.source === "care_team" || fibre?.source === "care_team" ? t("ft_set_by_team") : t("ft_default")}</span>
      </div>
      <ul className="vita-ft-rings">
        {rings.map((r) => (
          <li key={r.label}>
            <Ring value={r.value} goal={r.goal} color={r.color} />
            <b>{r.label}</b>
            <small>{r.goal != null ? t("ft_of_goal", { goal: r.goal }) : t("ft_no_target")}</small>
          </li>
        ))}
      </ul>
      {protein?.goal == null ? <p className="vita-ft-note">{t("ft_no_protein_goal")}</p> : null}
      <p className="vita-ft-note">
        {!today.length ? t("ft_none_today") : fibreLow ? t("ft_fibre_low") : t("ft_ok")}
        {today.length && estimate ? ` ${t("ft_estimate")}` : ""}
      </p>
    </section>
  );
}

/** Grams eaten in the middle; the arc is the share of the goal. */
function Ring({ value, goal, color }: { value: number; goal: number | null; color: string }) {
  const r = 30;
  const len = 2 * Math.PI * r;
  const share = goal ? Math.min(1, value / goal) : 0;
  return (
    <span className="vita-ft-ring">
      <svg viewBox="0 0 72 72" aria-hidden>
        <circle cx="36" cy="36" r={r} className="track" style={goal == null ? { stroke: color, opacity: 0.28 } : undefined} />
        {share > 0 ? <circle cx="36" cy="36" r={r} stroke={color} strokeDasharray={`${share * len} ${len}`} transform="rotate(-90 36 36)" /> : null}
      </svg>
      <span>
        {value}
        <em>g</em>
      </span>
    </span>
  );
}

const SLOT_MEAL = ["breakfast", "breakfast", "snack", "lunch", "snack", "dinner"];

/** Today's meals from the current meal plan, each with a shortcut to log it (opens the meal log, filled in). */
export function PlanTodayCard() {
  const { t } = useLanguage();
  const { push } = usePlusPaths();
  const plans = useMealPlans();
  const now = new Date();
  const ymd = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const list = plans.data ?? [];
  const plan = list.find((p) => p.items.length && (!p.startDate || p.startDate.slice(0, 10) <= ymd) && (!p.endDate || p.endDate.slice(0, 10) >= ymd)) ?? null;
  if (!plan) return null;
  const dayIndex = (now.getDay() + 6) % 7; // Monday = 0, as the plan grid
  const items = plan.items.filter((i) => i.dayIndex === dayIndex && i.mealDescription.trim()).sort((a, b) => a.slotIndex - b.slotIndex);
  if (!items.length) return null;
  const nextSlot = now.getHours() < 10 ? 1 : now.getHours() < 12 ? 2 : now.getHours() < 15 ? 3 : now.getHours() < 18 ? 4 : 5;
  return (
    <section className="vita-ft" data-testid="plan-today">
      <div className="vita-ft-head">
        <h2>{t("ft_plan_today")}</h2>
        <span>{plan.title}</span>
      </div>
      {items.map((i) => {
        const meal = SLOT_MEAL[i.slotIndex] ?? "other";
        const current = i.slotIndex === nextSlot;
        return (
          <div key={i.id} className={`vita-ft-plan${current ? " now" : ""}`}>
            <span className="vita-ft-plan-tx">
              <small>{MEAL_SLOT_LABELS[i.slotIndex] ?? ""}</small>
              <b>{i.mealDescription}</b>
            </span>
            <button type="button" onClick={() => push(`/meal-photos/new?meal=${meal}&note=${encodeURIComponent(i.mealDescription.slice(0, 300))}`)}>
              {t("ft_log_this")}
            </button>
          </div>
        );
      })}
      <p className="vita-ft-note">{t("ft_plan_note")}</p>
    </section>
  );
}
