"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Camera, Edit2, Gallery, Message } from "@/lib/plus/icons";
import { parseStamp } from "@/lib/plus/health";
import { fmtLongDay } from "@/lib/plus/format";
import {
  MEAL_TYPES,
  getMealPhoto,
  listMealPhotos,
  mealPhotoImageBlob,
  updateMealPhotoFoods,
  uploadMealPhoto,
  type MealPhoto,
} from "@/lib/plus/meal-photos";
import { useLanguage, useT } from "@/lib/plus/i18n";
import { FoodTargetsCard, PlanTodayCard } from "./food-today";
import { PlateDrawing } from "./plate";
import { useProgrammeConfig } from "@/lib/plus/client/programme-config";
import { MobileApiError } from "@/lib/plus/client/api";
import { changeLine, getFood, mealPollMs, itemFromRecognised, itemFromStored, recognizeMeal, toSubmission, type Recognition, type ReviewItem } from "@/lib/plus/meal-review";
import { MealFoodsCard, MealReviewItems, PrimaryButton } from "./meal-review";
import { usePlusPaths } from "@/lib/plus/plus-paths";
import { ActionButton, AppBar, CenterSpinner, EmbeddedScreen, EmptyState, Page, SectionTabs, useFeedback } from "../ui/vita";
import { MealPlansScreen } from "../care/meal-plans";
import { FoodReportsScreen } from "./food-report";
import { ILLU_TINT, Illu } from "../ui/vita-icons";
import { FoodPhoto } from "./food-photo";
import "./compose.css";

/** Headline for a meal: the foods the AI / coach found ("Lemon, Rice +1"); the meal type (Lunch) only when no food is known yet. */
function mealHeadline(photo: MealPhoto, language: string, fallback: string): string {
  const names = (photo.foods ?? [])
    .map((f) => String((language === "rw" && f.name_rw ? f.name_rw : f.name) ?? "").trim())
    .filter(Boolean);
  if (!names.length) return fallback;
  const short = names.slice(0, 2).map((n) => n.split(",")[0]!.trim());
  return short.join(", ") + (names.length > 2 ? ` +${names.length - 2}` : "");
}

function useMealImage(id: number, thumb?: boolean) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    let url: string | null = null;
    let live = true;
    mealPhotoImageBlob(id, thumb)
      .then((blob) => {
        if (!live) return;
        url = URL.createObjectURL(blob);
        setSrc(url);
      })
      .catch(() => live && setSrc(null));
    return () => {
      live = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [id, thumb]);
  return src;
}

function AuthImage({ id, thumb, alt }: { id: number; thumb?: boolean; alt: string }) {
  const src = useMealImage(id, thumb);
  if (!src) return <div style={{ width: "100%", height: "100%", background: "var(--vc-surface-muted)" }} />;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={alt} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />;
}

/** The full photo of a sent meal, framed and zoomable. */
function MealFullPhoto({ id, alt }: { id: number; alt: string }) {
  const src = useMealImage(id);
  return src ? <FoodPhoto src={src} alt={alt} /> : <div className="fp" />;
}

/** The meal's picture: its photo, or a plate drawn from its foods when it was typed in without one. */
function MealThumb({ meal, thumb, size }: { meal: MealPhoto; thumb?: boolean; size: number }) {
  if (meal.has_image) return <AuthImage id={meal.id} thumb={thumb} alt="" />;
  return (
    <div style={{ width: "100%", height: "100%", display: "grid", placeItems: "center", background: "var(--vc-surface-muted)" }}>
      <PlateDrawing foods={meal.foods} size={size} />
    </div>
  );
}

function statusTone(status: string) {
  if (status === "reviewed") return "ok";
  if (status === "needs_retake") return "bad";
  if (status === "in_review") return "warn";
  return "neutral";
}

/** History of meal photos sent for a care-team check — Flutter MealPhotosPage (23 Nov: hero + photo gallery). */
export function MealPhotosScreen() {
  return (
    <Suspense fallback={<CenterSpinner />}>
      <Nutrition />
    </Suspense>
  );
}

type NutritionTab = "meals" | "plans" | "reports";

function Nutrition() {
  const t = useT();
  const { language } = useLanguage();
  const { push, replace } = usePlusPaths();
  // The URL is the source of truth, so a tab can be linked to and survives going back.
  const asked = useSearchParams().get("tab");
  const urlTab: NutritionTab = asked === "plans" || asked === "reports" ? asked : "meals";
  const [tab, setTab] = useState<NutritionTab>(urlTab);
  useEffect(() => setTab(urlTab), [urlTab]);
  const choose = (next: NutritionTab) => {
    setTab(next);
    replace(next === "meals" ? "/meal-photos" : `/meal-photos?tab=${next}`);
  };
  const [rows, setRows] = useState<MealPhoto[] | null>(null);
  const [error, setError] = useState(false);
  const load = () => {
    setError(false);
    listMealPhotos()
      .then(setRows)
      .catch(() => setError(true));
  };
  useEffect(() => {
    load();
  }, []);
  const steps = [t("meal_step_1"), t("meal_step_2"), t("meal_step_3")];
  return (
    <Page width="wide">
      <AppBar title={t("nav_nutrition")} back={false} profile />
      <SectionTabs<NutritionTab>
        label={t("nav_nutrition")}
        value={tab}
        onChange={choose}
        tabs={[
          { id: "meals", label: t("meal_section_title"), icon: <Illu name="meal-photo" size={30} />, tint: ILLU_TINT["meal-photo"] },
          { id: "plans", label: t("meal_plans_title"), icon: <Illu name="meal-plans" size={30} />, tint: ILLU_TINT["meal-plans"] },
          { id: "reports", label: t("fr_open"), icon: <Illu name="food-reports" size={30} />, tint: ILLU_TINT["food-reports"], testId: "food-reports-link" },
        ]}
      />
      {tab !== "meals" ? (
        <div style={{ flex: 1, overflowY: "auto" }} role="tabpanel">
          <section className="vita-mh-section mh-embed">
            <EmbeddedScreen>{tab === "plans" ? <MealPlansScreen /> : <FoodReportsScreen />}</EmbeddedScreen>
          </section>
        </div>
      ) : (
      <div className="vita-nu" style={{ flex: 1, overflowY: "auto" }} role="tabpanel">
        <section className="vita-nu-hero">
          <span className="art" style={{ background: ILLU_TINT["meal-photo"] }}>
            <Illu name="meal-photo" size={72} />
          </span>
          <div className="tx">
            <h2>{t("meal_hero_title")}</h2>
            <p>{t("meal_photos_empty_body")}</p>
          </div>
          <div className="cta">
            <ActionButton full label={t("meal_photos_add")} onClick={() => push("/meal-photos/new")} icon={<Camera size={16} color="currentColor" />} />
          </div>
        </section>

        {rows ? (
          <div className="vita-ft-wrap">
            <FoodTargetsCard rows={rows} />
            <PlanTodayCard />
          </div>
        ) : null}

        {rows == null && !error ? <CenterSpinner /> : null}
        {error ? <EmptyState title={t("meal_photos_load_error")} actionLabel={t("retry")} onAction={load} /> : null}

        {rows && !rows.length ? (
          <section className="vita-nu-steps" aria-label={t("meal_steps_title")}>
            <h2 className="vita-nu-title">{t("meal_steps_title")}</h2>
            <ol>
              {steps.map((step, i) => (
                <li key={step}>
                  <span className="n">{i + 1}</span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
            <p className="empty">{t("meal_photos_empty_title")}</p>
          </section>
        ) : null}

        {rows?.length ? (
          <section aria-label={t("meal_section_title")}>
            <h2 className="vita-nu-title">
              {t("meal_section_title")} <span className="ct">{rows.length}</span>
            </h2>
            <div className="vita-nu-grid">
              {rows.map((photo) => {
                const when = parseStamp(photo.eaten_at || photo.created_at);
                return (
                  <button key={photo.id} type="button" className="vita-nu-card" onClick={() => push(`/meal-photos/${photo.id}`)}>
                    <span className="ph">
                      <MealThumb meal={photo} thumb size={120} />
                      <span className={`vita-mc-chip tone-${statusTone(photo.status)}`}>{photo.status_label}</span>
                    </span>
                    <span className="bd">
                      <b>{mealHeadline(photo, language, t(`meal_type_${photo.meal_type}`))}</b>
                      <span>{[photo.foods?.length ? t(`meal_type_${photo.meal_type}`) : "", when ? fmtLongDay(when) : ""].filter(Boolean).join(" · ")}</span>
                      {photo.review?.note ? (
                        <span className="fb">
                          <Message size={14} color="currentColor" /> {t("meal_photos_has_feedback")}
                        </span>
                      ) : null}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        ) : null}
      </div>
      )}
    </Page>
  );
}

/** Compose a meal photo — Flutter MealPhotoComposePage. */
export function MealPhotoComposeScreen({ retakeOf }: { retakeOf?: number }) {
  const t = useT();
  const { replace } = usePlusPaths();
  const { toast } = useFeedback();
  const cameraRef = useRef<HTMLInputElement>(null);
  const libraryRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [noteOpen, setNoteOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  // "Log this meal" from today's plan opens here with the meal and its description filled in.
  const [mealType, setMealType] = useState("lunch");
  const [note, setNote] = useState("");
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const meal = q.get("meal");
    if (meal && (MEAL_TYPES as readonly string[]).includes(meal)) setMealType(meal);
    else {
      // The meal the member is most likely sending right now.
      const hour = new Date().getHours();
      setMealType(hour >= 4 && hour < 11 ? "breakfast" : hour >= 11 && hour < 16 ? "lunch" : hour >= 17 && hour < 23 ? "dinner" : "snack");
    }
    const planned = q.get("note");
    if (planned) setNote(planned.slice(0, 300));
  }, []);
  const [saving, setSaving] = useState(false);
  const { language } = useLanguage();
  const { config } = useProgrammeConfig();
  const [step, setStep] = useState<"photo" | "review">("photo");
  const [recognition, setRecognition] = useState<Recognition | null>(null);
  const [looking, setLooking] = useState(false);
  const [items, setItems] = useState<ReviewItem[]>([]);

  /** A new photo starts over: suggestions made for the old one no longer apply. */
  const choose = (next: File | null) => {
    // Some phones give gallery HEIC files no type at all; those are converted before upload.
    if (next && next.type && !next.type.startsWith("image/")) return;
    setFile(next);
    setRecognition(null);
    setItems([]);
  };

  /** W23: after the photo, ask for suggestions (MiraFood when on), then let the member check them. */
  const typeInstead = () => {
    setFile(null);
    setStep("review");
  };

  const toReview = async () => {
    if (!file) {
      toast(t("meal_photos_need_photo"), { error: true });
      return;
    }
    setStep("review");
    if (recognition) return;
    setLooking(true);
    try {
      const rec = await recognizeMeal(file);
      setRecognition(rec);
      const details = await Promise.all(rec.items.map((r) => getFood(r.food_key).catch(() => null)));
      setItems(rec.items.map((r, i) => itemFromRecognised(r, details[i])));
    } catch {
      setRecognition({ available: false, reason: "unavailable", request_id: null, model_version: null, dataset_version: null, items: [] });
    } finally {
      setLooking(false);
    }
  };

  useEffect(() => {
    if (!file) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const send = async () => {
    if (!file && !items.length) {
      toast(t("meal_photos_need_photo"), { error: true });
      return;
    }
    setSaving(true);
    try {
      const photo = await uploadMealPhoto({
        file: file ?? undefined,
        mealType,
        note,
        retakeOf,
        foods: toSubmission(items, language),
        mirafoodRequestId: recognition?.available ? recognition.request_id : null,
        modelVersion: recognition?.available ? recognition.model_version : null,
        datasetVersion: recognition?.available ? recognition.dataset_version : null,
      });
      toast(photo.points?.awarded ? t("meal_photos_saved_points", { points: photo.points.points }) : t("meal_photos_saved"));
      replace(`/meal-photos/${photo.id}`);
    } catch (error) {
      // A 400 carries the server's own reason (photo too big, unreadable, wrong type); say that, not a generic retry.
      const reason = error instanceof MobileApiError && error.status === 400 ? error.message : "";
      toast(reason || t("meal_photos_save_error"), { error: true });
      setSaving(false);
    }
  };

  if (step === "review") {
    return (
      <Page width="wide">
        <AppBar title={t("mr_title")} onBack={() => setStep("photo")} />
        <div className="mrv">
          <div className="mrv-grid">
            <div className="mrv-media">
              <span className="mrv-tag">{t(`meal_type_${mealType}`)}</span>
              {preview ? (
                <FoodPhoto src={preview} alt={t(`meal_type_${mealType}`)} />
              ) : (
                <div className="plate">
                  <PlateDrawing size={220} foods={items.map((i) => ({ grams: i.grams ?? null, group_code: i.group_code ?? null }))} />
                </div>
              )}
              {looking ? <span className="mrv-scan" aria-hidden /> : null}
            </div>
            <div className="mrv-info">
              <p className="mrv-lead">{t("mr_estimate_note")}</p>
              {looking ? (
                <div className="mrv-card">
                  <CenterSpinner label={t("mr_looking")} />
                </div>
              ) : null}
              {!looking && recognition && !recognition.available ? (
                <div data-testid="recognition-off" className="mrv-card mrv-lead">
                  {recognition.reason === "off" ? t("mr_recognition_off") : t("mr_recognition_failed")}
                </div>
              ) : null}
              {!looking ? <MealReviewItems items={items} setItems={setItems} thresholdPercent={config.meal_review?.confidence_percent ?? 60} /> : null}
              <textarea className="mrv-note" aria-label={t("meal_photos_note_optional")} placeholder={t("meal_photos_note_optional")} value={note} onChange={(event) => setNote(event.target.value)} maxLength={1000} rows={2} />
            </div>
          </div>
        </div>
        <div data-testid="submit-bar" style={{ position: "sticky", bottom: 0, zIndex: 5, padding: "10px 16px calc(12px + env(safe-area-inset-bottom))", background: "var(--vc-canvas)", borderTop: "1px solid var(--vc-line)" }} className="vita-bottom-bar">
          <div className="mrv-send">
            <PrimaryButton testId="meal-submit" label={t("mr_submit")} disabled={saving || looking} onClick={() => void send()} />
          </div>
        </div>
      </Page>
    );
  }

  const picked = (event: React.ChangeEvent<HTMLInputElement>) => {
    choose(event.target.files?.[0] ?? null);
    event.target.value = ""; // so choosing the same file again still counts
  };

  return (
    <Page width="narrow">
      <AppBar title={retakeOf ? t("meal_photos_retake") : t("meal_photos_add")} />
      <div className="mc-scroll">
        <div className="mc-wrap">
          <input ref={cameraRef} type="file" accept="image/*" capture="environment" hidden onChange={picked} />
          <input ref={libraryRef} type="file" accept="image/*,.heic,.heif" hidden data-testid="meal-library-input" onChange={picked} />

          <div
            className={`mc-drop${preview ? " has-photo" : ""}${dragging ? " over" : ""}`}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              choose(e.dataTransfer.files?.[0] ?? null);
            }}
          >
            {preview ? (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={preview} alt="" />
                <button type="button" className="mc-change" onClick={() => libraryRef.current?.click()}>
                  {t("change_photo")}
                </button>
              </>
            ) : (
              <>
                <span className="mc-icon" aria-hidden>
                  <Camera size={30} color="currentColor" />
                </span>
                <b>{t("meal_photos_choose")}</b>
                <span className="mc-picks">
                  <button type="button" className="mc-pick main" data-testid="meal-camera" onClick={() => cameraRef.current?.click()}>
                    <Camera size={17} color="currentColor" /> {t("meal_photos_camera")}
                  </button>
                  <button type="button" className="mc-pick" data-testid="meal-library" onClick={() => libraryRef.current?.click()}>
                    <Gallery size={17} color="currentColor" /> {t("meal_photos_library")}
                  </button>
                </span>
              </>
            )}
          </div>

          <div className="mc-meals" role="radiogroup" aria-label={t("meal_photos_type")}>
            {MEAL_TYPES.map((type) => (
              <button key={type} type="button" role="radio" aria-checked={mealType === type} onClick={() => setMealType(type)}>
                {t(`meal_type_${type}`)}
              </button>
            ))}
          </div>

          {noteOpen || note ? (
            <textarea className="mc-note" aria-label={t("meal_photos_note_optional")} placeholder={t("meal_photos_note_optional")} value={note} onChange={(event) => setNote(event.target.value)} maxLength={1000} rows={2} autoFocus={noteOpen} />
          ) : (
            <button type="button" className="mc-add-note" onClick={() => setNoteOpen(true)}>
              + {t("meal_photos_note_optional")}
            </button>
          )}

          <ActionButton full label={t("mr_next")} disabled={!file} onClick={() => void toReview()} />

          {!retakeOf ? (
            <button type="button" className="mc-type" data-testid="type-instead" onClick={typeInstead}>
              {t("mr_type_instead")}
            </button>
          ) : null}
          <p className="mc-notice">{t("meal_photos_compose_notice")}</p>
        </div>
      </div>
    </Page>
  );
}

/** One meal photo and any nutritionist feedback — Flutter MealPhotoDetailPage. */
export function MealPhotoDetailScreen({ id }: { id: number }) {
  const t = useT();
  const { language } = useLanguage();
  const { push } = usePlusPaths();
  const [photo, setPhoto] = useState<MealPhoto | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    getMealPhoto(id)
      .then(setPhoto)
      .catch(() => setError(true));
  }, [id]);
  // W24: keep asking while the meal waits for its check, and when the app comes back to the front.
  const pollMs = photo ? mealPollMs(photo.status) : null;
  useEffect(() => {
    if (!pollMs) return;
    const refresh = () => {
      if (document.visibilityState === "visible") getMealPhoto(id).then(setPhoto).catch(() => undefined);
    };
    const timer = window.setInterval(refresh, pollMs);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [id, pollMs]);
  if (!photo && !error) {
    return (
      <div className="vita-page w-narrow" style={{ background: "var(--vc-canvas)" }}>
        <AppBar title={t("meal_photos_title")} />
        <CenterSpinner />
      </div>
    );
  }
  if (!photo) {
    return (
      <div className="vita-page w-narrow" style={{ background: "var(--vc-canvas)" }}>
        <AppBar title={t("meal_photos_title")} />
        <p style={{ margin: "40px 16px", textAlign: "center" }}>{t("meal_photos_load_error")}</p>
      </div>
    );
  }
  return (
    <div className="vita-page" style={{ background: "var(--vc-canvas)" }}>
      <AppBar title={t("meal_photos_title")} />
      <div className="mrv">
        <div className="mrv-grid">
          <div className="mrv-media">
            {photo.has_image ? (
              <MealFullPhoto id={photo.id} alt={t(`meal_type_${photo.meal_type}`)} />
            ) : (
              <div className="plate">
                <PlateDrawing foods={photo.foods} size={240} />
              </div>
            )}
          </div>
          <div className="mrv-info">
            <div className="mrv-card">
              <div className="mrv-head">
                <h1>{mealHeadline(photo, language, t(`meal_type_${photo.meal_type}`))}</h1>
                <span className={`vita-mc-chip tone-${statusTone(photo.status)}`} style={{ marginTop: 0 }}>{photo.status_label}</span>
              </div>
              {photo.totals?.kcal != null ? (
                <>
                  <div className="mrv-kcal">
                    <b>~{photo.totals.kcal}</b>
                    <span>kcal</span>
                  </div>
                  <div className="mrv-macros">
                    {(
                      [
                        ["mr_protein", photo.totals.protein_g],
                        ["mr_carbs", photo.totals.carbs_g],
                        ["mr_fat", photo.totals.fat_g],
                      ] as const
                    ).map(([key, v]) => (
                      <span key={key}>
                        <b>{v != null ? `${v} g` : "—"}</b>
                        <small>{t(key)}</small>
                      </span>
                    ))}
                  </div>
                </>
              ) : null}
              {photo.note ? (
                <>
                  <div className="mrv-sub" style={{ marginTop: 14 }}>{t("meal_photos_your_note")}</div>
                  <p className="mrv-lead" style={{ marginTop: 4 }}>{photo.note}</p>
                </>
              ) : null}
            </div>
            {photo.foods.length ? (
              <MealFoodsCard photo={photo}>
                {photo.changes.length ? (
                  <div data-testid="meal-changes" className="mrx-changes">
                    <b>{t("mr_changes_title")}</b>
                    {photo.changes.map((change, i) => {
                      const line = changeLine(change);
                      return <p key={i}>• {t(line.key, line.vars)}</p>;
                    })}
                  </div>
                ) : null}
              </MealFoodsCard>
            ) : null}
        {photo.review ? (
          <div style={{ marginTop: 20, padding: 14, borderRadius: 12, background: photo.status === "needs_retake" ? "var(--vc-tile-peach)" : "var(--vc-tile-mint)" }}>
            <div style={{ fontSize: 13, fontWeight: 800, color: "var(--vc-teal-ink)" }}>{t("meal_photos_feedback_title")}</div>
            {photo.review.checked_by ? <div style={{ marginTop: 4, fontSize: 13, color: "var(--vc-muted)" }}>{t("meal_photos_checked_by", { name: photo.review.checked_by })}</div> : null}
            {photo.review.note ? <p style={{ margin: "8px 0 0", fontSize: 15, lineHeight: 1.4, color: "var(--vc-body)" }}>{photo.review.note}</p> : null}
          </div>
        ) : null}
        {photo.kudos ? (
          <div data-testid="meal-kudos" style={{ marginTop: 12, padding: 14, borderRadius: 12, background: "var(--vc-surface)", border: "1.4px solid color-mix(in srgb, var(--vc-chip-orange-ink) 45%, transparent)" }}>
            <div style={{ fontSize: 13, fontWeight: 800, color: "var(--vc-chip-orange-ink)" }}>{t("meal_kudos_from", { name: photo.kudos.by })}</div>
            <p style={{ margin: "6px 0 0", fontSize: 15, lineHeight: 1.4, color: "var(--vc-body)" }}>{photo.kudos.message}</p>
          </div>
        ) : null}
        {photo.status === "needs_retake" ? (
          <div style={{ marginTop: 24 }}>
            <ActionButton full label={t("meal_photos_retake")} onClick={() => push(`/meal-photos/new?retake_of=${photo.id}`)} icon={<Camera size={16} color="currentColor" />} />
          </div>
        ) : null}
        {photo.status === "submitted" ? (
          <div style={{ marginTop: 24 }}>
            <ActionButton full tone="white" label={t("meal_fix_title")} onClick={() => push(`/meal-photos/${photo.id}/edit`)} icon={<Edit2 size={16} color="currentColor" />} />
            <p className="mc-notice" style={{ marginTop: 8 }}>{t("meal_fix_hint")}</p>
          </div>
        ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}

/** "Fix this meal": correct the AI estimate after sending, while the meal still waits for its check. */
export function MealPhotoEditScreen({ id }: { id: number }) {
  const t = useT();
  const { language } = useLanguage();
  const { push, replace } = usePlusPaths();
  const { toast } = useFeedback();
  const { config } = useProgrammeConfig();
  const [photo, setPhoto] = useState<MealPhoto | null>(null);
  const [items, setItems] = useState<ReviewItem[]>([]);
  const [note, setNote] = useState("");
  const [state, setState] = useState<"loading" | "ready" | "locked" | "error">("loading");
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const loaded = await getMealPhoto(id);
        if (!live) return;
        setPhoto(loaded);
        setNote(loaded.note ?? "");
        if (loaded.status !== "submitted") {
          setState("locked");
          return;
        }
        const details = await Promise.all(loaded.foods.map((f) => (f.food_id ? getFood(f.food_id).catch(() => null) : Promise.resolve(null))));
        if (!live) return;
        setItems(loaded.foods.map((f, i) => itemFromStored(f, details[i])));
        setState("ready");
      } catch {
        if (live) setState("error");
      }
    })();
    return () => {
      live = false;
    };
  }, [id]);

  const save = async () => {
    if (!photo) return;
    if (!photo.has_image && !items.length) {
      toast(t("meal_fix_need_food"), { error: true });
      return;
    }
    setSaving(true);
    try {
      await updateMealPhotoFoods(photo.id, { foods: toSubmission(items, language), note: note.trim() });
      toast(t("meal_fix_saved"));
      replace(`/meal-photos/${photo.id}`);
    } catch (error) {
      const reason = error instanceof MobileApiError && error.status === 400 ? error.message : "";
      toast(reason || t("meal_photos_save_error"), { error: true });
      setSaving(false);
    }
  };

  if (state === "loading") {
    return (
      <Page width="narrow">
        <AppBar title={t("meal_fix_title")} />
        <CenterSpinner />
      </Page>
    );
  }
  if (state === "error" || !photo) {
    return (
      <Page width="narrow">
        <AppBar title={t("meal_fix_title")} />
        <p style={{ margin: "40px 16px", textAlign: "center" }}>{t("meal_photos_load_error")}</p>
      </Page>
    );
  }
  if (state === "locked") {
    return (
      <Page width="narrow">
        <AppBar title={t("meal_fix_title")} />
        <div className="mrv-card" style={{ margin: 16 }} data-testid="fix-locked">
          <p className="mrv-lead">{photo.status === "in_review" ? t("meal_fix_locked_in_review") : t("meal_fix_locked_checked")}</p>
          <ActionButton full label={t("onb_back")} onClick={() => push(`/meal-photos/${photo.id}`)} />
        </div>
      </Page>
    );
  }
  return (
    <Page width="wide">
      <AppBar title={t("meal_fix_title")} onBack={() => push(`/meal-photos/${photo.id}`)} />
      <div className="mrv">
        <div className="mrv-grid">
          <div className="mrv-media">
            <span className="mrv-tag">{t(`meal_type_${photo.meal_type}`)}</span>
            {photo.has_image ? (
              <MealFullPhoto id={photo.id} alt={t(`meal_type_${photo.meal_type}`)} />
            ) : (
              <div className="plate">
                <PlateDrawing size={220} foods={items.map((i) => ({ grams: i.grams ?? null, group_code: i.group_code ?? null }))} />
              </div>
            )}
          </div>
          <div className="mrv-info">
            <p className="mrv-lead">{t("meal_fix_lead")}</p>
            <MealReviewItems items={items} setItems={setItems} thresholdPercent={config.meal_review?.confidence_percent ?? 60} />
            <textarea className="mrv-note" aria-label={t("meal_photos_note_optional")} placeholder={t("meal_photos_note_optional")} value={note} onChange={(event) => setNote(event.target.value)} maxLength={1000} rows={2} />
          </div>
        </div>
      </div>
      <div data-testid="submit-bar" style={{ position: "sticky", bottom: 0, zIndex: 5, padding: "10px 16px calc(12px + env(safe-area-inset-bottom))", background: "var(--vc-canvas)", borderTop: "1px solid var(--vc-line)" }} className="vita-bottom-bar">
        <div className="mrv-send">
          <PrimaryButton testId="meal-fix-save" label={t("meal_fix_save")} disabled={saving} onClick={() => void save()} />
        </div>
      </div>
    </Page>
  );
}
