"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowRight3 } from "@/lib/plus/icons";
import { useLanguage } from "@/lib/plus/i18n";
import { useReminders } from "@/lib/plus/reminders";
import { requestNotificationPermission } from "@/lib/plus/web-notifications";
import {
  CONDITION_LABEL_KEY,
  focusActions,
  missingConditionReminders,
  parseConditions,
  suggestsReview,
  type ConditionKey,
} from "@/lib/plus/conditions";

/**
 * Care focus for a member who ticked chronic conditions in the sign-up quiz. These are the member's own words:
 * the care team confirms them, and nothing here changes alert ranges.
 * Home shows a small card once (closable for good). The full version lives on the "Your conditions" page,
 * which My Health links to for good.
 */

const CLOSED_KEY = "vitaway.plus.care-focus-closed";

export function useConditionKeys(raw: unknown): ConditionKey[] {
  return useMemo(() => parseConditions(raw), [raw]);
}

function Chips({ keys }: { keys: ConditionKey[] }) {
  const { t } = useLanguage();
  return (
    <ul className="vcf-chips">
      {keys.map((key) => (
        <li key={key}>{t(CONDITION_LABEL_KEY[key])}</li>
      ))}
    </ul>
  );
}

/** Home: a small card with the member's conditions and one button. Closing it hides it for good on this device. */
export function CareFocusTeaser({ rawConditions, userId, push, style }: { rawConditions: unknown; userId?: number | string | null; push: (path: string) => void; style?: React.CSSProperties }) {
  const { t } = useLanguage();
  const keys = useConditionKeys(rawConditions);
  const storageKey = `${CLOSED_KEY}.${userId ?? "me"}`;
  // Hidden until we know: reading storage after mount avoids a card that flashes and disappears.
  const [closed, setClosed] = useState(true);
  useEffect(() => {
    try {
      setClosed(window.localStorage.getItem(storageKey) === "1");
    } catch {
      setClosed(false);
    }
  }, [storageKey]);
  if (!keys.length || closed) return null;
  const close = () => {
    setClosed(true);
    try {
      window.localStorage.setItem(storageKey, "1");
    } catch {
      /* private window: it comes back next visit, which is fine */
    }
  };
  return (
    <section className="vcf" data-testid="care-focus" aria-label={t("focus_title")} style={style}>
      <button type="button" className="vita-tap vcf-close" aria-label={t("focus_close")} onClick={close}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden>
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
      <h2 className="vcf-title">{t("focus_title")}</h2>
      <p className="vcf-sub">{t("focus_sub")}</p>
      <Chips keys={keys} />
      <button type="button" className="vita-tap vcf-act" onClick={() => push("/learn/conditions")}>
        {t("focus_open")}
      </button>
    </section>
  );
}

/** My Health: a permanent row that opens the Your conditions page. Nothing when the member ticked none. */
export function ConditionsRow({ rawConditions, push }: { rawConditions: unknown; push: (path: string) => void }) {
  const { t } = useLanguage();
  const keys = useConditionKeys(rawConditions);
  if (!keys.length) return null;
  return (
    <section className="vita-mh-section" aria-label={t("cond_learn_title")}>
      <button type="button" className="vita-tap vcf-row" data-testid="conditions-row" onClick={() => push("/learn/conditions")}>
        <span className="vcf-row-tx">
          <b>{t("cond_learn_title")}</b>
          <small>{keys.map((k) => t(CONDITION_LABEL_KEY[k])).join(", ")}</small>
        </span>
        <ArrowRight3 size={20} color="rgba(var(--vc-navy-rgb),0.45)" />
      </button>
    </section>
  );
}

/** Blood sugar / blood pressure buttons and one-tap daily reminders for the conditions. */
export function FocusActions({ keys, push }: { keys: ConditionKey[]; push: (path: string) => void }) {
  const { t } = useLanguage();
  const { list, save } = useReminders();
  const actions = focusActions(keys);
  const missing = missingConditionReminders(
    keys,
    { glucose: t("focus_reminder_glucose"), bp: t("focus_reminder_bp") },
    list.map((r) => r.id),
  );
  if (!actions.length) return null;
  return (
    <div>
      <div className="vcf-acts">
        {actions.map((action) => (
          <button key={action} type="button" className="vita-tap vcf-act" onClick={() => push(action === "bp" ? "/log/bp" : "/log/glucose")}>
            {t(action === "bp" ? "focus_log_bp" : "focus_log_glucose")}
          </button>
        ))}
      </div>
      {missing.length ? (
        <button
          type="button"
          className="vita-tap vcf-remind"
          onClick={() => {
            missing.forEach(save);
            void requestNotificationPermission().catch(() => false);
          }}
        >
          {t("focus_reminders_on")}
        </button>
      ) : (
        <p className="vcf-ok">{t("focus_reminders_added")}</p>
      )}
    </div>
  );
}

/** A care team review is suggested for heart disease or two or more conditions. Never a diagnosis. */
export function ReviewBlock({ keys, push }: { keys: ConditionKey[]; push: (path: string) => void }) {
  const { t } = useLanguage();
  if (!suggestsReview(keys)) return null;
  return (
    <div className="vcf-review" data-testid="care-focus-review">
      <b>{t("focus_review_title")}</b>
      <p>{t("focus_review_body", { conditions: keys.map((k) => t(CONDITION_LABEL_KEY[k])).join(", ") })}</p>
      <button type="button" className="vita-tap vcf-act" onClick={() => push("/book-visit")}>
        {t("focus_review_cta")}
      </button>
      <p className="vcf-urgent">{t("focus_urgent")}</p>
      <button type="button" className="vita-tap vcf-link" onClick={() => push("/emergency")}>
        {t("emergency_card_title")} <ArrowRight3 size={16} color="currentColor" />
      </button>
    </div>
  );
}

export { Chips as ConditionChips };
