"use client";

import { useEffect, useState } from "react";
import { useLanguage } from "@/lib/plus/i18n";
import { mobileRequest } from "@/lib/plus/client/api";
import { invalidate } from "@/lib/plus/client/use-resource";
import { clinicYmd } from "@/lib/plus/clinicTime";
import { useInsight } from "@/lib/plus/client/insights";
import { changedHabits, cleanDraft, setHabitsUnsaved, type HabitDraft, type HabitKey, type HabitValues } from "@/lib/plus/habit-draft";
import { AppBar, Skeleton, cx, useFeedback } from "../ui/vita";


type HabitType = "water_glasses" | "steps" | "sleep_hours";
type Habit = { type: HabitType; label: string; unit: string; value: number; goal: number; step: number; max: number; fmt: (v: number) => string };

/** Today's date as the backend keys daily totals (Kigali, UTC+2). */
export function kigaliToday(now = new Date()): string {
  return clinicYmd(now);
}

/** Water and steps add up through the day; sleep is one number for last night. */
export async function logHabit(type: HabitType | "mood", value: number, add: boolean) {
  const body = await mobileRequest<{ points?: { awarded?: number } }>("/api/v1/mobile/observations", { method: "POST", body: { type, value, ...(add ? { add: true } : {}) } });
  invalidate("/api/v1/mobile/insights", "/api/v1/mobile/observations", "/api/v1/mobile/points");
  return body;
}

const MOODS = ["😣", "🙁", "😐", "🙂", "😄"];

/** One habit as a slider. Moving it only changes the draft; the card's Save button stores it. */
function HabitSlider({ habit: h, shown, changed, disabled, onChange }: { habit: Habit; shown: number; changed: boolean; disabled: boolean; onChange: (value: number) => void }) {
  const { t } = useLanguage();
  const pct = h.max ? Math.min(100, (shown / h.max) * 100) : 0;
  return (
    <div className={cx("vita-habit vita-habit-slide", changed && "changed")} data-changed={changed ? "true" : undefined}>
      <div className="vita-habit-line">
        <b>
          {h.label}
          {changed ? <em className="vita-habit-tag">{t("hb_changed")}</em> : null}
        </b>
        <span>
          {h.fmt(shown)} / {h.fmt(h.goal)} {h.unit}
          {changed ? <small className="vita-habit-was"> · {t("hb_was", { value: h.fmt(h.value) })}</small> : null}
        </span>
      </div>
      <input
        type="range"
        className={cx("vita-slider", shown >= h.goal && "reached")}
        style={{ "--pct": `${pct}%` } as React.CSSProperties}
        min={0}
        max={h.max}
        step={h.step}
        value={shown}
        disabled={disabled}
        aria-label={h.label}
        aria-valuetext={`${h.fmt(shown)} ${h.unit}`}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </div>
  );
}

/**
 * Today's habits: water, steps, sleep and mood with the goals the care team set (or the defaults).
 * Logging any of them is the daily check-in (+5 points, once a day, within the daily cap).
 */
export function HabitsCard({ compact = false }: { compact?: boolean }) {
  const { t } = useLanguage();
  const { toast } = useFeedback();
  const act = useInsight("activity", 7);
  const [draft, setDraft] = useState<HabitDraft>({});
  const [saving, setSaving] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const today = kigaliToday();
  const d = act.data;
  const day = d?.days.find((x) => x.date === today) ?? { date: today, steps: null, sleep_hours: null, water_glasses: null, mood: null };
  const savedValues: HabitValues = { water_glasses: day.water_glasses, steps: day.steps, sleep_hours: day.sleep_hours, mood: day.mood };
  const changed = changedHabits(savedValues, draft);
  const dirty = changed.length > 0;

  // My Health asks before leaving this card with unsaved changes, so it needs to know.
  useEffect(() => {
    setHabitsUnsaved(dirty);
    return () => setHabitsUnsaved(false);
  }, [dirty]);

  // Closing or reloading the page with unsaved changes asks first.
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  useEffect(() => {
    if (!justSaved) return;
    const timer = window.setTimeout(() => setJustSaved(false), 3500);
    return () => window.clearTimeout(timer);
  }, [justSaved]);

  if (act.loading && !d) return <Skeleton height={compact ? 220 : 280} style={{ borderRadius: 10 }} />;
  if (!d) return null;

  const water = day.water_glasses ?? 0;
  const steps = day.steps ?? 0;
  const sleep = day.sleep_hours ?? 0;
  // Each slider runs past the goal, and never stops short of what is already logged.
  const habits: Habit[] = [
    { type: "water_glasses", label: t("hb_water"), unit: t("hb_glasses"), value: water, goal: d.goals.water, step: 1, max: Math.max(12, Math.ceil(d.goals.water * 1.5), water), fmt: (v) => String(v) },
    { type: "steps", label: t("hb_steps"), unit: t("hb_steps_unit"), value: steps, goal: d.goals.steps, step: 500, max: Math.max(15000, d.goals.steps * 2, steps), fmt: (v) => v.toLocaleString("en-US") },
    { type: "sleep_hours", label: t("hb_sleep"), unit: "h", value: sleep, goal: d.goals.sleepLow, step: 0.5, max: Math.max(12, sleep), fmt: (v) => String(v) },
  ];
  const done = habits.filter((h) => h.value >= h.goal).length + (day.mood != null ? 1 : 0);
  const moodShown = draft.mood ?? (day.mood != null ? Math.round(day.mood) : null);

  const setValue = (key: HabitKey, value: number) => {
    setJustSaved(false);
    setDraft((prev) => cleanDraft(savedValues, { ...prev, [key]: value }));
  };

  const save = async () => {
    if (saving || !dirty) return;
    setSaving(true);
    const reached: string[] = [];
    try {
      for (const key of changed) {
        const next = draft[key] as number;
        await logHabit(key, next, false);
        const h = habits.find((x) => x.type === key);
        if (h && h.value < h.goal && next >= h.goal && key !== "sleep_hours") reached.push(t("hb_goal_reached", { label: h.label }));
      }
      setDraft({});
      setJustSaved(true);
      toast(reached[0] ?? t("hb_saved"));
    } catch (e) {
      // Whatever saved stays saved; the rest stays in the draft so nothing is lost.
      toast(e instanceof Error && e.message ? e.message : t("failed_to_save_metric"), { error: true });
    }
    setSaving(false);
  };

  return (
    <section className={cx("vita-habits", compact && "compact", dirty && "dirty")} data-testid="habits-card" data-dirty={dirty ? "true" : "false"}>
      <div className="vita-habits-head">
        <h2>{t("hb_title")}</h2>
        {dirty ? <span className="vita-habits-flag" role="status">{t("hb_unsaved")}</span> : justSaved ? <span className="vita-habits-ok" role="status">{t("hb_all_saved")}</span> : <span>{t("hb_done_of", { n: done, total: 4 })}</span>}
      </div>
      {habits.map((h) => (
        <HabitSlider key={h.type} habit={h} shown={draft[h.type] ?? h.value} changed={changed.includes(h.type)} disabled={saving} onChange={(next) => setValue(h.type, next)} />
      ))}
      <div className={cx("vita-habit vita-habit-mood", changed.includes("mood") && "changed")}>
        <div className="vita-habit-main">
          <div className="vita-habit-line">
            <b>
              {t("hb_mood")}
              {changed.includes("mood") ? <em className="vita-habit-tag">{t("hb_changed")}</em> : null}
            </b>
            <span>{changed.includes("mood") ? t("hb_unsaved") : moodShown != null ? t("hb_mood_logged") : t("hb_mood_ask")}</span>
          </div>
        </div>
        <span className="vita-moods" role="radiogroup" aria-label={t("hb_mood")}>
          {MOODS.map((m, i) => (
            <button key={m} type="button" role="radio" aria-checked={moodShown === i + 1} aria-label={t("hb_mood_n", { n: i + 1 })} disabled={saving} onClick={() => setValue("mood", i + 1)}>
              {m}
            </button>
          ))}
        </span>
      </div>
      {dirty ? (
        <div className="vita-habits-save" data-testid="habits-save-bar">
          <button type="button" className="vita-tap vita-habits-discard" disabled={saving} onClick={() => setDraft({})}>
            {t("hb_discard")}
          </button>
          <button type="button" className="vita-tap vita-habits-savebtn" disabled={saving} onClick={() => void save()}>
            {saving ? t("hb_saving") : t("hb_save")}
          </button>
        </div>
      ) : null}
      <p className="vita-habits-note">{t("hb_note")}</p>
    </section>
  );
}

export default function HabitsScreen() {
  const { t } = useLanguage();
  return (
    <div className="vita-page w-narrow">
      <AppBar title={t("hb_title")} />
      <div className="vita-scroll" style={{ padding: "8px 16px 28px" }}>
        <HabitsCard />
      </div>
    </div>
  );
}
