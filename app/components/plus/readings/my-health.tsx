"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowRight3, Heart, Messages2, Add } from "@/lib/plus/icons";
import { useLanguage, useT } from "@/lib/plus/i18n";
import { mobileRequest } from "@/lib/plus/client/api";
import { invalidate } from "@/lib/plus/client/use-resource";
import { bandFor, useAlertRanges } from "@/lib/plus/client/alert-ranges";
import { useMe, useMetrics } from "@/lib/plus/client/data";
import { habitsUnsaved } from "@/lib/plus/habit-draft";
import { ConditionsRow } from "../screens/care-focus";
import { latestByType, parseStamp, type HealthMetric } from "@/lib/plus/health";
import { currentWeek, hasMetricReading } from "@/lib/plus/metric-series";
import { fmtListTime } from "@/lib/plus/format";
import { alertTone, storedAlertOf, type StoredAlert } from "@/lib/plus/alert-feedback";
import { usePlusPaths } from "@/lib/plus/plus-paths";
import { AppBar, CircleButton, CenterSpinner, ActionButton, EmbeddedScreen, SectionTabs, useFeedback } from "../ui/vita";
import { ILLU_TINT, Illu, type IlluName } from "../ui/vita-icons";
import { useOpenQuickLog } from "../shell/quick-log";
import { MedicationsScreen } from "../meds/screens";
import ReportsScreen from "../reports/reports";
import { RemindersScreen } from "../reminders/reminders";
import HealthScoreScreen from "./health-score";
import MetricChart from "./metric-chart";
import { HabitsCard } from "./habits";
import { InsightsPanel } from "./insights";
import { readingText } from "./log-chrome";
import { MetricCard, WeekCards, READING_TYPES, type ReadingType } from "./reading-cards";

type Tab = "readings" | "meds" | "reports" | "score" | "reminders";
const TABS: Array<{ id: Tab; labelKey: string; illu: IlluName }> = [
  { id: "readings", labelKey: "metric_section_title", illu: "nav-health" },
  { id: "meds", labelKey: "pillbox", illu: "pillbox" },
  { id: "reports", labelKey: "rpt_title", illu: "food-reports" },
  { id: "score", labelKey: "health_score", illu: "health-score" },
  { id: "reminders", labelKey: "reminders_title", illu: "reminders" },
];
const isTab = (v: string | null): v is Tab => TABS.some((x) => x.id === v);
const isReading = (v: string | null): v is ReadingType => (READING_TYPES as string[]).includes(v ?? "");

function ReadingPanel({ type, latest, alert, history, trend, onReport }: { type: ReadingType; latest: HealthMetric | undefined; alert: StoredAlert | null; history: HealthMetric[]; trend: HealthMetric[]; onReport: () => void }) {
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
      <button type="button" className="mh-link" onClick={onReport}>
        {t("mh_see_full_report")} <ArrowRight3 size={15} color="currentColor" />
      </button>
    </div>
  );
}

const TITLE: Record<ReadingType, string> = { glucose: "hm_glucose", bp: "hm_blood_pressure", weight: "hm_weight" };

function Screen() {
  const t = useT();
  const { replace, push } = usePlusPaths();
  const me = useMe();
  const params = useSearchParams();
  const openLog = useOpenQuickLog();
  const { metrics, trendMetrics, loading } = useMetrics();
  const latest = latestByType(metrics);

  // The URL is the source of truth for deep links (Home cards, notifications); state follows it.
  const openParam = params.get("open");
  const tabParam = params.get("tab");
  const urlTab: Tab = isTab(tabParam) ? tabParam : openParam === "meds" ? "meds" : "readings";
  const urlOpen: ReadingType | null = urlTab === "readings" && isReading(openParam) ? openParam : null;
  const [tab, setTab] = useState<Tab>(urlTab);
  const [open, setOpen] = useState<ReadingType | null>(urlOpen);
  useEffect(() => {
    setTab(urlTab);
    setOpen(urlOpen);
  }, [urlTab, urlOpen]);

  // ?log=1 opens the keypad sheet once, then drops the flag.
  const wantsLog = params.get("log") === "1";
  useEffect(() => {
    if (!wantsLog || !isReading(openParam)) return;
    openLog(openParam);
    replace(`/metrics?open=${openParam}`);
  }, [wantsLog, openParam, openLog, replace]);

  // Bring what was asked for into view: the opened reading, or today's habits.
  const detail = useRef<HTMLElement>(null);
  const habits = useRef<HTMLElement>(null);
  const waiting = loading && !metrics.length;
  useEffect(() => {
    if (waiting) return;
    const target = open ? detail.current : openParam === "habits" ? habits.current : null;
    target?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [open, openParam, waiting]);

  const choose = (next: Tab) => {
    // Habit changes that were not saved are lost when the tab changes: ask first.
    if (next !== tab && habitsUnsaved() && !window.confirm(t("hb_leave_confirm"))) return;
    setTab(next);
    setOpen(null);
    replace(next === "readings" ? "/metrics" : `/metrics?tab=${next}`);
  };
  const toggle = (type: ReadingType) => {
    const next = open === type ? null : type;
    setOpen(next);
    replace(next ? `/metrics?open=${next}` : "/metrics");
  };

  return (
    <>
      <SectionTabs<Tab>
        label={t("nav_my_health")}
        value={tab}
        onChange={choose}
        tabs={TABS.map((x) => ({ id: x.id, label: t(x.labelKey), icon: <Illu name={x.illu} size={30} />, tint: x.id === "readings" ? "var(--vc-tile-mint)" : ILLU_TINT[x.illu] }))}
      />

      {tab !== "readings" ? (
        <section className="vita-mh-section mh-embed" role="tabpanel" data-testid={`mh-tab-${tab}`}>
          <EmbeddedScreen>
            {tab === "meds" ? <MedicationsScreen /> : tab === "reports" ? <ReportsScreen /> : tab === "score" ? <HealthScoreScreen /> : <RemindersScreen />}
          </EmbeddedScreen>
        </section>
      ) : waiting ? (
        <CenterSpinner />
      ) : (
        <div role="tabpanel">
          <ConditionsRow rawConditions={me.user?.chronic_conditions} push={push} />
          <section className="vita-mh-section" aria-label={t("metric_section_title")}>
            <h2 className="vita-mh-title">{t("metric_section_title")}</h2>
            <div className="vita-mc-grid">
              {READING_TYPES.map((type) => (
                <MetricCard key={type} type={type} metric={latest[type]} open={open === type} onOpen={() => toggle(type)} onLog={() => openLog(type)} />
              ))}
            </div>
          </section>
          {open ? (
            <section ref={detail} className="vita-mh-section mh-detail" aria-label={t(TITLE[open])}>
              <div className="mh-detail-head">
                <h2 className="vita-mh-title">{t(TITLE[open])}</h2>
                <button type="button" className="vita-modal-close" aria-label="Close" onClick={() => toggle(open)}>
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6L6 18" /></svg>
                </button>
              </div>
              <div className="mh-detail-card">
                <ReadingPanel key={open} type={open} latest={latest[open]} alert={storedAlertOf(latest[open])} history={metrics} trend={trendMetrics} onReport={() => choose("reports")} />
              </div>
            </section>
          ) : null}
          <section ref={habits} className="vita-mh-section" aria-label={t("hb_title")}>
            <HabitsCard compact />
          </section>
          <section className="vita-mh-section" aria-label={t("mh_your_week")}>
            <h2 className="vita-mh-title">{t("mh_your_week")}</h2>
            <WeekCards onPillbox={() => choose("meds")} />
          </section>
        </div>
      )}
    </>
  );
}

/** My Health: the sections sit at the top and the content below changes with them, without leaving the page. */
export default function MyHealthScreen() {
  const t = useT();
  const { language } = useLanguage();
  return (
    <div className="vita-page w-wide" lang={language}>
      <AppBar title={t("nav_my_health")} back={false} profile actions={<CircleButton label={t("health_metrics_title")}><Heart size={17} color="currentColor" /></CircleButton>} />
      <div className="vita-scroll vita-mh" style={{ padding: 0 }}>
        <Suspense fallback={<CenterSpinner />}>
          <Screen />
        </Suspense>
      </div>
    </div>
  );
}
