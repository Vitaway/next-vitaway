"use client";

import { useState } from "react";
import { useLanguage } from "@/lib/plus/i18n";
import { mobileRequest } from "@/lib/plus/client/api";
import { invalidate } from "@/lib/plus/client/use-resource";
import { clinicYmd } from "@/lib/plus/clinicTime";
import { useInsight } from "@/lib/plus/client/insights";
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

/** One habit as a slider: drag to the amount, and it saves when you let go. */
function HabitSlider({ habit: h, disabled, onSave }: { habit: Habit; disabled: boolean; onSave: (value: number) => Promise<void> }) {
  const [draft, setDraft] = useState<number | null>(null);
  const shown = draft ?? h.value;
  const pct = h.max ? Math.min(100, (shown / h.max) * 100) : 0;
  const save = async () => {
    if (draft === null) return;
    if (draft !== h.value) await onSave(draft);
    setDraft(null);
  };
  return (
    <div className="vita-habit vita-habit-slide">
      <div className="vita-habit-line">
        <b>{h.label}</b>
        <span>
          {h.fmt(shown)} / {h.fmt(h.goal)} {h.unit}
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
        onChange={(e) => setDraft(Number(e.target.value))}
        onPointerUp={() => void save()}
        onKeyUp={() => void save()}
        onBlur={() => void save()}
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
  const [busy, setBusy] = useState<string | null>(null);
  const today = kigaliToday();
  const d = act.data;
  if (act.loading && !d) return <Skeleton height={compact ? 220 : 280} style={{ borderRadius: 10 }} />;
  if (!d) return null;
  const day = d.days.find((x) => x.date === today) ?? { date: today, steps: null, sleep_hours: null, water_glasses: null, mood: null };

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

  const run = async (key: string, fn: () => Promise<unknown>, okText: string) => {
    setBusy(key);
    try {
      await fn();
      toast(okText);
    } catch (e) {
      toast(e instanceof Error && e.message ? e.message : t("failed_to_save_metric"), { error: true });
    }
    setBusy(null);
  };

  return (
    <section className={cx("vita-habits", compact && "compact")} data-testid="habits-card">
      <div className="vita-habits-head">
        <h2>{t("hb_title")}</h2>
        <span>{t("hb_done_of", { n: done, total: 4 })}</span>
      </div>
      {habits.map((h) => (
        <HabitSlider
          key={h.type}
          habit={h}
          disabled={busy !== null}
          onSave={(next) => run(h.type, () => logHabit(h.type, next, false), h.value < h.goal && next >= h.goal && h.type !== "sleep_hours" ? t("hb_goal_reached", { label: h.label }) : t("hb_saved"))}
        />
      ))}
      <div className="vita-habit vita-habit-mood">
        <div className="vita-habit-main">
          <div className="vita-habit-line">
            <b>{t("hb_mood")}</b>
            <span>{day.mood != null ? t("hb_mood_logged") : t("hb_mood_ask")}</span>
          </div>
        </div>
        <span className="vita-moods" role="radiogroup" aria-label={t("hb_mood")}>
          {MOODS.map((m, i) => (
            <button key={m} type="button" role="radio" aria-checked={day.mood != null && Math.round(day.mood) === i + 1} aria-label={t("hb_mood_n", { n: i + 1 })} disabled={busy !== null} onClick={() => void run("mood", () => logHabit("mood", i + 1, false), t("hb_saved"))}>
              {m}
            </button>
          ))}
        </span>
      </div>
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
