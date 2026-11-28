"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowDown2, ArrowRight3, Heart, Messages2, Add } from "@/lib/plus/icons";
import { useLanguage, useT } from "@/lib/plus/i18n";
import { mobileRequest } from "@/lib/plus/client/api";
import { invalidate } from "@/lib/plus/client/use-resource";
import { bandFor, useAlertRanges } from "@/lib/plus/client/alert-ranges";
import { useMetrics } from "@/lib/plus/client/data";
import { useTodayMedications, markDose } from "@/lib/plus/client/meds";
import { useInsight } from "@/lib/plus/client/insights";
import { formatGlucose, formatGlucoseUnitBoth, useGlucoseUnit } from "@/lib/plus/units";
import { latestByType, parseStamp, type HealthMetric } from "@/lib/plus/health";
import { currentWeek, hasMetricReading } from "@/lib/plus/metric-series";
import { fmtListTime } from "@/lib/plus/format";
import { clinicYmd } from "@/lib/plus/clinicTime";
import { alertTone, storedAlertOf, type StoredAlert } from "@/lib/plus/alert-feedback";
import { usePlusPaths } from "@/lib/plus/plus-paths";
import { AppBar, CircleButton, CenterSpinner, ActionButton, useFeedback } from "../ui/vita";
import { useOpenQuickLog } from "../shell/quick-log";
import MetricChart from "./metric-chart";
import { HabitsCard } from "./habits";
import { InsightsPanel } from "./insights";
import { readingText } from "./log-chrome";

type Key = "glucose" | "bp" | "weight" | "meds" | "habits";
const KEYS: Key[] = ["glucose", "bp", "weight", "meds", "habits"];
const TITLE: Record<Key, string> = { glucose: "hm_glucose", bp: "hm_blood_pressure", weight: "hm_weight", meds: "pillbox", habits: "hb_title" };
const isKey = (v: string | null): v is Key => !!v && (KEYS as string[]).includes(v);

const DOT: Record<"ok" | "warn" | "bad" | "none", string> = { ok: "#1D9E75", warn: "#E8890C", bad: "#C62828", none: "rgba(var(--vc-navy-rgb),0.2)" };

/** Wide screens (1024px and up) put the open metric in a right-hand panel instead of below its row. */
function useWide() {
  const [wide, setWide] = useState(false);
  useEffect(() => {
    const q = window.matchMedia("(min-width: 1024px)");
    const on = () => setWide(q.matches);
    on();
    q.addEventListener("change", on);
    return () => q.removeEventListener("change", on);
  }, []);
  return wide;
}

type RowInfo = { value: string; unit: string; dot: keyof typeof DOT };

function ReadingPanel({ type, latest, alert, history, trend }: { type: "glucose" | "bp" | "weight"; latest: HealthMetric | undefined; alert: StoredAlert | null; history: HealthMetric[]; trend: HealthMetric[] }) {
  const t = useT();
  const { push } = usePlusPaths();
  const openLog = useOpenQuickLog();
  const band = bandFor(type, useAlertRanges());
  const week = useMemo(() => currentWeek(trend, type).filter((m): m is HealthMetric => m !== null && hasMetricReading(m)), [trend, type]);
  const { toast } = useFeedback();
  const [confirming, setConfirming] = useState<number | null>(null);
  // A3: the member says "yes, this is right"; the reading then joins the trend.
  const confirm = async (id: number) => {
    setConfirming(id);
    try {
      await mobileRequest(`/api/v1/mobile/observations/${id}/confirm`, { method: "POST" });
      invalidate("/api/v1/mobile/health/metrics", "/api/v1/mobile/insights", "/api/v1/mobile/observations");
      toast(t("mh_confirmed"));
    } catch {
      toast(t("network_error"), { error: true });
    }
    setConfirming(null);
  };
  const last5 = useMemo(
    () => history.filter((m) => m.type === type).map((m) => ({ m, at: parseStamp(m.last_updated) })).filter((r): r is { m: HealthMetric; at: Date } => r.at !== null).sort((a, b) => b.at.getTime() - a.at.getTime()).slice(0, 5),
    [history, type],
  );
  return (
    <div className="mh-panel" data-testid={`mh-panel-${type}`}>
      {alert ? (
        <>
          <span className={`mh-pill tone-${alertTone(alert.level)}`}>{t(`af_chip_${alert.level}`)}</span>
          <p className="mh-feedback">{t(`af_text_${alert.level}`)}</p>
        </>
      ) : (
        <p className="mh-feedback">{latest ? t("reading_care_team_review") : t("mh_feedback_none")}</p>
      )}
      <div className="mh-chart-head">{t("mh_last_7")}</div>
      <div className="mh-chart">
        {week.length ? <MetricChart metrics={week} onSelect={() => undefined} band={band} /> : <p className="mh-none">{t("mh_no_7")}</p>}
      </div>
      {band ? <p className="mh-band"><i aria-hidden />{band.label}</p> : null}
      <div className="mh-actions">
        <ActionButton full label={t("metric_log_new")} icon={<Add size={16} color="currentColor" />} onClick={() => openLog(type)} />
        <ActionButton full tone="white" label={t("af_message_team")} icon={<Messages2 size={16} color="currentColor" />} onClick={() => push("/care")} />
      </div>
      {last5.length ? (
        <ul className="mh-history" aria-label={t("mh_history")}>
          {last5.map(({ m, at }) => (
            <li key={m.unique_id}>
              <b>{readingText(m)}</b>
              <span>{fmtListTime(at)}</span>
              {m.needs_check ? <em className="mh-wait">{t("af_waiting_check")}</em> : null}
              {m.needs_check && m.observation_id ? (
                <button type="button" className="mh-confirm" disabled={confirming === m.observation_id} onClick={() => void confirm(m.observation_id!)}>
                  {t("mh_confirm_right")}
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
      <InsightsPanel type={type} embedded />
      <button type="button" className="mh-link" onClick={() => push("/reports")}>
        {t("mh_see_full_report")} <ArrowRight3 size={15} color="currentColor" />
      </button>
    </div>
  );
}

function MedsPanel() {
  const t = useT();
  const { push } = usePlusPaths();
  const { toast } = useFeedback();
  const meds = useTodayMedications();
  const [busy, setBusy] = useState<string | null>(null);
  const today = clinicYmd();
  if (!meds.list.length) return <div className="mh-panel"><p className="mh-feedback">{t("mh_no_meds")}</p><button type="button" className="mh-link" onClick={() => push("/medications")}>{t("mh_add_med")} <ArrowRight3 size={15} color="currentColor" /></button></div>;
  return (
    <div className="mh-panel" data-testid="mh-panel-meds">
      <ul className="mh-doses">
        {meds.list.flatMap((med) =>
          med.slots.map((slot) => {
            const key = `${med.id}-${slot.time}`;
            const taken = slot.status === "taken";
            return (
              <li key={key}>
                <span><b>{med.name}</b><small>{slot.time}</small></span>
                {taken ? <em className="mh-wait ok">{t("mh_taken")}</em> : (
                  <button
                    type="button"
                    className="mh-take"
                    disabled={busy === key}
                    onClick={async () => {
                      setBusy(key);
                      try {
                        await markDose(med.id, today, slot.time, "taken");
                      } catch {
                        toast(t("network_error"), { error: true });
                      }
                      setBusy(null);
                    }}
                  >
                    {t("home_take")}
                  </button>
                )}
              </li>
            );
          }),
        )}
      </ul>
      <button type="button" className="mh-link" onClick={() => push("/medications")}>{t("pillbox")} <ArrowRight3 size={15} color="currentColor" /></button>
    </div>
  );
}

function Screen() {
  const t = useT();
  const { push, replace } = usePlusPaths();
  const params = useSearchParams();
  const openLog = useOpenQuickLog();
  const wide = useWide();
  const [unit] = useGlucoseUnit();
  const { metrics, trendMetrics, loading } = useMetrics();
  const meds = useTodayMedications();
  const habits = useInsight("activity", 7);
  const latest = latestByType(metrics);

  const fromUrl = params.get("open");
  const [open, setOpen] = useState<Key | null>(isKey(fromUrl) ? fromUrl : null);
  // The URL is the source of truth for deep links (Home cards, notifications); keep state in step with it.
  useEffect(() => {
    setOpen(isKey(fromUrl) ? fromUrl : null);
  }, [fromUrl]);
  // ?log=1 opens the keypad sheet over the open card once, then drops the flag.
  const wantsLog = params.get("log") === "1";
  useEffect(() => {
    if (!wantsLog || !isKey(fromUrl) || fromUrl === "meds" || fromUrl === "habits") return;
    openLog(fromUrl);
    replace(`/metrics?open=${fromUrl}`);
  }, [wantsLog, fromUrl, openLog, replace]);

  const toggle = (key: Key) => {
    const next = open === key ? null : key;
    setOpen(next);
    replace(next ? `/metrics?open=${next}` : "/metrics");
  };

  const info = (key: Key): RowInfo => {
    if (key === "glucose" || key === "bp" || key === "weight") {
      const m = latest[key];
      if (!m) return { value: t("no_reading_yet"), unit: "", dot: "none" };
      const a = storedAlertOf(m);
      const dot = a ? alertTone(a.level) : "none";
      if (key === "bp") return { value: `${m.systolic ?? "—"}/${m.diastolic ?? "—"}`, unit: "mmHg", dot };
      if (key === "glucose") {
        const mg = Number.parseFloat(m.latest_value) || 0;
        return { value: formatGlucose(mg, unit), unit: formatGlucoseUnitBoth(mg, unit), dot };
      }
      return { value: (Number.parseFloat(m.latest_value) || 0).toFixed(1), unit: "kg", dot };
    }
    if (key === "meds") {
      const total = meds.list.reduce((n, m) => n + m.slots.length, 0);
      const taken = meds.list.reduce((n, m) => n + m.slots.filter((s) => s.status === "taken").length, 0);
      return { value: total ? t("mh_meds_today", { taken, total }) : t("mh_no_meds_short"), unit: "", dot: "none" };
    }
    const day = habits.data?.days.find((d) => d.date === clinicYmd());
    const n = day ? [day.water_glasses, day.steps, day.sleep_hours, day.mood].filter((v) => v != null).length : 0;
    return { value: n ? t("mh_habits_n", { n }) : t("mh_habits_none"), unit: "", dot: "none" };
  };

  const panel = (key: Key) => {
    if (key === "meds") return <MedsPanel />;
    if (key === "habits") return <div className="mh-panel"><HabitsCard compact /></div>;
    return <ReadingPanel type={key} latest={latest[key]} alert={storedAlertOf(latest[key])} history={metrics} trend={trendMetrics} />;
  };

  if (loading && !metrics.length) return <CenterSpinner />;
  return (
    <div className={`mh-wrap${wide ? " wide" : ""}`}>
      <ul className="mh-list">
        {KEYS.map((key) => {
          const i = info(key);
          const on = open === key;
          return (
            <li key={key} className={`mh-item${on ? " on" : ""}`}>
              <button type="button" className="mh-row" aria-expanded={on} aria-controls={`mh-${key}`} onClick={() => toggle(key)}>
                <span className="mh-name">{t(TITLE[key])}</span>
                <span className="mh-val"><b>{i.value}</b>{i.unit ? <small>{i.unit}</small> : null}</span>
                <i className="mh-dot" style={{ background: DOT[i.dot] }} aria-hidden />
                <ArrowDown2 size={18} color="currentColor" className="mh-chev" />
              </button>
              {on && !wide ? <div id={`mh-${key}`} className="mh-body">{panel(key)}</div> : null}
            </li>
          );
        })}
      </ul>
      {wide ? <div className="mh-side" id={open ? `mh-${open}` : undefined}>{open ? panel(open) : <p className="mh-none">{t("mh_pick")}</p>}</div> : null}
      <button type="button" className="mh-link mh-reports" onClick={() => push("/reports")}>{t("rpt_title")} <ArrowRight3 size={15} color="currentColor" /></button>
    </div>
  );
}

/** A11: My Health on one page. Every metric is a row; tapping one opens it in place (one at a time). */
export default function MyHealthScreen() {
  const t = useT();
  const { language } = useLanguage();
  return (
    <div className="vita-page w-wide" lang={language}>
      <AppBar title={t("nav_my_health")} back={false} profile actions={<CircleButton label={t("health_metrics_title")}><Heart size={17} color="currentColor" /></CircleButton>} />
      <div className="vita-scroll with-dock mh-scroll">
        <p className="mh-sub">{t("mh_all_one_page")}</p>
        <Suspense fallback={<CenterSpinner />}>
          <Screen />
        </Suspense>
      </div>
    </div>
  );
}
