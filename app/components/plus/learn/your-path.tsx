"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowRight3, Book1, InfoCircle, Lock, TickCircle } from "@/lib/plus/icons";
import "../academy/academy.css";
import { Art, weekScene } from "../academy/art";
import { useAcademyText } from "../academy/text";
import {
  canOpenWeek,
  completeAcademyLesson,
  fetchAcademyPath,
  textOf,
  weekByNumber,
  type AcademyLesson,
  type AcademyPath,
  type AcademyWeek,
} from "@/lib/plus/academy-path";
import { useLanguage, useT } from "@/lib/plus/i18n";
import { usePlusPaths } from "@/lib/plus/plus-paths";
import { mobileRequest } from "@/lib/plus/client/api";
import { ActionButton, AppBar, CenterSpinner, EmptyState, useFeedback } from "../ui/vita";

const navyA = (a: number) => `rgba(var(--vc-navy-rgb),${a})`;

/**
 * Learn for members without a programme course: the same hero, tiles, Today list and 12 weeks as
 * My programme, built from the free path. Only week 1 is open until they join.
 */
export function YourPathBlock({ libraryCount = 0 }: { libraryCount?: number }) {
  const t = useT();
  const T = useAcademyText();
  const { language } = useLanguage();
  const { push } = usePlusPaths();
  const { toast } = useFeedback();
  const [path, setPath] = useState<AcademyPath | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      setPath(await fetchAcademyPath((p) => mobileRequest(p)));
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  if (loading && !path) return <CenterSpinner />;
  if (!path) {
    return error ? <EmptyState title={t("your_path_load_error")} actionLabel={t("retry")} onAction={() => void reload()} /> : null;
  }

  const free = !path.enrolment.enrolled;
  const week = weekByNumber(path, path.currentWeek) ?? path.weeks[0];
  const lessons = week?.lessons ?? [];
  const done = lessons.filter((l) => l.completed).length;
  const next = lessons.find((l) => !l.completed) ?? lessons[0];
  const open = (w: AcademyWeek, lessonId: string) => push(`/academy/${w.week}/${lessonId}`);
  const openWeek = (w: AcademyWeek) => {
    if (!canOpenWeek(w)) {
      toast(w.lockedReason ? textOf(w.lockedReason, language) : t("your_path_locked"));
      return;
    }
    if (w.lessons[0]) open(w, w.lessons[0].id);
  };

  return (
    <section className="ac-home" aria-label={t("your_path")}>
      {week ? (
        <div className="ac-hero">
          <div className="ac-hero-art"><Art scene={weekScene(week.week)} label={textOf(week.title, language)} /></div>
          <div className="ac-hero-tx">
            <span className="ac-hero-kicker">{t("your_path")}{free ? ` · ${t("yp_free")}` : ""}</span>
            <h2>{T.week} {week.week}: {textOf(week.title, language)}</h2>
            <p>{t("yp_lessons_week", { done, n: lessons.length })}</p>
            <div className="ac-bar light"><i style={{ width: `${lessons.length ? (done / lessons.length) * 100 : 0}%` }} /></div>
            {next ? (
              <button type="button" className="ac-btn primary block" onClick={() => open(week, next.id)}>
                {T.continue}: {textOf(next.title, language)} <ArrowRight3 size={18} color="currentColor" />
              </button>
            ) : null}
          </div>
        </div>
      ) : null}

      <div className="ac-tiles three">
        <div className="ac-tile"><b>{path.currentWeek}/12</b><span>{T.weeks}</span></div>
        <div className="ac-tile"><b>{path.lessonsDone}/{path.lessonsTotal}</b><span>{t("yp_lessons")}</span></div>
        <div className="ac-tile"><b>{libraryCount}</b><span>{t("yp_library_items")}</span></div>
      </div>

      <div className="ac-home-grid">
        <div>
          <h3 className="ac-sec">{T.today}</h3>
          <div className="ac-card ac-today">
            {week
              ? lessons.map((l) => (
                  <button key={l.id} type="button" className={`ac-todo ${l.completed ? "done" : ""}`} onClick={() => open(week, l.id)}>
                    <span className="ac-tick">{l.completed ? <TickCircle size={16} color="currentColor" variant="Bold" /> : <Book1 size={18} color="currentColor" />}</span>
                    <span className="ac-todo-tx"><b>{textOf(l.title, language)}</b><small>{textOf(week.title, language)}</small></span>
                    <ArrowRight3 size={16} color="currentColor" />
                  </button>
                ))
              : null}
          </div>
          {/* Said for as long as these lessons are stand-ins for the approved curriculum. */}
          <p className="ac-muted ac-small">{textOf(path.placeholderNotice, language)}</p>
        </div>
        <div>
          <h3 className="ac-sec">{T.your12}</h3>
          <div className="ac-card">
            <div className="ac-weeks">
              {path.weeks.filter((w) => w.week >= 1 && w.week <= 12).map((w) => (
                <button key={w.week} type="button" className={`ac-wk ${w.state}`} aria-label={`${T.week} ${w.week}`} onClick={() => openWeek(w)}>
                  <i>{w.state === "done" ? <TickCircle size={16} color="currentColor" variant="Bold" /> : w.state === "locked" ? <Lock size={13} color="currentColor" /> : w.week}</i>
                  <span>{w.week}</span>
                </button>
              ))}
            </div>
            {free ? (
              <>
                <p className="ac-muted ac-small">{t("your_path_free")}</p>
                <button type="button" className="ac-btn primary block" onClick={() => push("/plans")}>
                  {t("yp_join")} <ArrowRight3 size={18} color="currentColor" />
                </button>
              </>
            ) : null}
          </div>
          {libraryCount > 0 ? (
            <button type="button" className="ac-lib-row" onClick={() => push("/learn/library")}>
              <span className="ac-lib-ic"><Book1 size={22} color="currentColor" /></span>
              <span><b>{T.exploreLibrary}</b><small>{T.librarySub(libraryCount)}</small></span>
              <ArrowRight3 size={18} color="currentColor" />
            </button>
          ) : null}
        </div>
      </div>
    </section>
  );
}

/** One academy lesson. Copy is a marked placeholder until CA-11 is published. */
export function PathLessonScreen({ week, lessonId }: { week: number; lessonId: string }) {
  const t = useT();
  const { language } = useLanguage();
  const { toast } = useFeedback();
  const [path, setPath] = useState<AcademyPath | null>(null);
  const [lesson, setLesson] = useState<AcademyLesson | null>(null);
  const [weekRow, setWeekRow] = useState<AcademyWeek | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const next = await fetchAcademyPath((p) => mobileRequest(p));
        if (cancelled) return;
        const row = weekByNumber(next, week) ?? null;
        const item = row?.lessons.find((l) => l.id === lessonId) ?? null;
        setPath(next);
        setWeekRow(row);
        setLesson(item);
      } catch {
        if (!cancelled) setPath(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [week, lessonId]);

  const complete = async () => {
    if (!lesson || lesson.completed || saving) return;
    setSaving(true);
    try {
      const result = await completeAcademyLesson((p, options) => mobileRequest(p, options), week, lesson.id);
      if (result.path) setPath(result.path);
      setLesson({ ...lesson, completed: true, completedAt: new Date().toISOString() });
    } catch {
      toast(t("your_path_complete_error"), { error: true });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="vita-page w-narrow" style={{ background: "var(--vc-canvas)" }}>
        <AppBar title="" />
        <CenterSpinner />
      </div>
    );
  }
  if (!path || !weekRow || !lesson) {
    return (
      <div className="vita-page w-narrow" style={{ background: "var(--vc-canvas)" }}>
        <AppBar title={t("your_path")} />
        <p style={{ margin: "40px 16px", textAlign: "center", color: "var(--vc-ink)" }}>{t("your_path_load_error")}</p>
      </div>
    );
  }

  return (
    <div className="vita-page w-narrow" style={{ background: "var(--vc-canvas)" }}>
      <AppBar title={t("your_path_week_title", { week: weekRow.week })} />
      <div style={{ flex: 1, overflowY: "auto", padding: "16px 20px 32px" }}>
        <div style={{ padding: 12, borderRadius: 10, background: "var(--vc-tile-peach)", display: "flex", gap: 8, alignItems: "flex-start" }}>
          <InfoCircle size={18} color="var(--vc-teal)" />
          <div>
            <div style={{ fontSize: 13, fontWeight: 800, color: "var(--vc-teal)" }}>{t("your_path_placeholder_label")}</div>
            <div style={{ marginTop: 4, fontSize: 13, lineHeight: 1.4, color: "var(--vc-body)" }}>{textOf(path.placeholderNotice, language)}</div>
          </div>
        </div>
        <div style={{ marginTop: 20, fontSize: 13, fontWeight: 600, color: "var(--vc-muted)" }}>{textOf(weekRow.title, language)}</div>
        <h1 style={{ margin: "6px 0 0", fontSize: 24, fontWeight: 800, lineHeight: 1.2, letterSpacing: -0.6, color: "var(--vc-teal)" }}>{textOf(lesson.title, language)}</h1>
        <p style={{ margin: "14px 0 0", fontSize: 15, lineHeight: 1.5, color: "var(--vc-body)" }}>{textOf(lesson.aim, language)}</p>
        {lesson.pendingLanguageReview && language === "rw" ? (
          <p style={{ margin: "12px 0 0", fontSize: 13, color: "var(--vc-muted)" }}>{t("your_path_language_review")}</p>
        ) : null}
        <div style={{ marginTop: 28 }}>
          {lesson.completed ? (
            <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "16px 16px", borderRadius: 10, background: "var(--vc-tile-mint)" }}>
              <TickCircle size={20} color="var(--vc-teal)" />
              <span style={{ fontSize: 15, fontWeight: 800, color: "var(--vc-teal)" }}>{t("your_path_completed")}</span>
            </div>
          ) : (
            <ActionButton label={t("your_path_mark_complete")} onClick={() => void complete()} loading={saving} full />
          )}
        </div>
      </div>
    </div>
  );
}
