"use client";

import { useMemo } from "react";
import { ArrowRight3 } from "@/lib/plus/icons";
import { useLanguage } from "@/lib/plus/i18n";
import { useReminders } from "@/lib/plus/reminders";
import { requestNotificationPermission } from "@/lib/plus/web-notifications";
import {
  CONDITION_LABEL_KEY,
  focusActions,
  foodTipKeys,
  missingConditionReminders,
  parseConditions,
  suggestsReview,
} from "@/lib/plus/conditions";

/**
 * Home card for a member who ticked chronic conditions in the sign-up quiz: the readings that matter for them,
 * daily reminders in one tap, general food tips, and a care team review when it fits.
 * These are the member's own words. The care team confirms them; nothing here changes alert ranges.
 */
export function CareFocus({ rawConditions, push, style }: { rawConditions: unknown; push: (path: string) => void; style?: React.CSSProperties }) {
  const { t } = useLanguage();
  const keys = useMemo(() => parseConditions(rawConditions), [rawConditions]);
  const { list, save } = useReminders();
  const actions = focusActions(keys);
  const missing = missingConditionReminders(
    keys,
    { glucose: t("focus_reminder_glucose"), bp: t("focus_reminder_bp") },
    list.map((r) => r.id),
  );
  if (!keys.length) return null;
  const names = keys.map((key) => t(CONDITION_LABEL_KEY[key]));
  const review = suggestsReview(keys);

  const turnOnReminders = () => {
    missing.forEach(save);
    void requestNotificationPermission().catch(() => false);
  };

  return (
    <section className="vcf" data-testid="care-focus" aria-label={t("focus_title")} style={style}>
      <h2 className="vcf-title">{t("focus_title")}</h2>
      <p className="vcf-sub">{t("focus_sub")}</p>
      <ul className="vcf-chips">
        {names.map((name) => (
          <li key={name}>{name}</li>
        ))}
      </ul>

      {actions.length ? (
        <div className="vcf-acts">
          {actions.map((action) => (
            <button key={action} type="button" className="vita-tap vcf-act" onClick={() => push(action === "bp" ? "/log/bp" : "/log/glucose")}>
              {t(action === "bp" ? "focus_log_bp" : "focus_log_glucose")}
            </button>
          ))}
        </div>
      ) : null}
      {missing.length ? (
        <button type="button" className="vita-tap vcf-remind" onClick={turnOnReminders}>
          {t("focus_reminders_on")}
        </button>
      ) : actions.length ? (
        <p className="vcf-ok">{t("focus_reminders_added")}</p>
      ) : null}

      <details className="vcf-det">
        <summary>{t("focus_food_title")}</summary>
        <ul className="vcf-tips">
          {foodTipKeys(keys).map((key) => (
            <li key={key}>{t(key)}</li>
          ))}
        </ul>
        <p className="vcf-note">{t("focus_meds_note")}</p>
      </details>
      <button type="button" className="vita-tap vcf-link" onClick={() => push("/learn/conditions")}>
        {t("focus_learn")} <ArrowRight3 size={16} color="currentColor" />
      </button>

      {review ? (
        <div className="vcf-review" data-testid="care-focus-review">
          <b>{t("focus_review_title")}</b>
          <p>{t("focus_review_body", { conditions: names.join(", ") })}</p>
          <button type="button" className="vita-tap vcf-act" onClick={() => push("/book-visit")}>
            {t("focus_review_cta")}
          </button>
          <p className="vcf-urgent">{t("focus_urgent")}</p>
          <button type="button" className="vita-tap vcf-link" onClick={() => push("/emergency")}>
            {t("emergency_card_title")} <ArrowRight3 size={16} color="currentColor" />
          </button>
        </div>
      ) : null}
    </section>
  );
}
