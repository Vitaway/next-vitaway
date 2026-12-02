"use client";

import { ArrowRight3 } from "@/lib/plus/icons";
import { useLanguage } from "@/lib/plus/i18n";
import { usePlusPaths } from "@/lib/plus/plus-paths";
import { useMe } from "@/lib/plus/client/data";
import { CONDITION_LABEL_KEY, parseConditions } from "@/lib/plus/conditions";
import { AppBar, CenterSpinner, EmptyState, Page } from "../ui/vita";
import { ConditionChips, FocusActions, ReviewBlock } from "../screens/care-focus";

/**
 * "Living with your conditions": a short plain-language page for each condition the member ticked at sign-up.
 * General education only. It never replaces advice from the care team, and every section says when to get help fast.
 */
export function ConditionsScreen() {
  const { t } = useLanguage();
  const { push } = usePlusPaths();
  const { user, loading } = useMe();
  const keys = parseConditions(user?.chronic_conditions);
  return (
    <Page width="regular">
      <AppBar title={t("cond_learn_title")} backTo="/home" />
      <div className="vcl">
        {loading && !user ? (
          <CenterSpinner />
        ) : !keys.length ? (
          <EmptyState title={t("cond_learn_title")} subtitle={t("cond_empty")} />
        ) : (
          <>
            <p className="vcl-sub">{t("cond_learn_sub")}</p>
            <ConditionChips keys={keys} />
            <FocusActions keys={keys} push={push} />
            {keys.map((key) => (
              <section key={key} className="vcl-card" data-testid={`cond-${key}`}>
                <h2>{t(CONDITION_LABEL_KEY[key])}</h2>
                <p>{t(`cond_${key}_about`)}</p>
                <h3>{t("cond_helps")}</h3>
                <ul>
                  {[1, 2, 3].map((n) => (
                    <li key={n}>{t(`cond_${key}_h${n}`)}</li>
                  ))}
                </ul>
                <div className="vcl-urgent">
                  <b>{t("cond_urgent_title")}</b>
                  <p>{t(`cond_${key}_urgent`)}</p>
                </div>
              </section>
            ))}
            <ReviewBlock keys={keys} push={push} />
            <div className="vcl-acts">
              <button type="button" className="vita-tap vcl-act" onClick={() => push("/learn/library?f=recipes")}>
                {t("cond_recipes")} <ArrowRight3 size={16} color="currentColor" />
              </button>
              <button type="button" className="vita-tap vcl-act" onClick={() => push("/care")}>
                {t("cond_ask")} <ArrowRight3 size={16} color="currentColor" />
              </button>
              <button type="button" className="vita-tap vcl-act vcl-sos" onClick={() => push("/emergency")}>
                {t("emergency_card_title")} <ArrowRight3 size={16} color="currentColor" />
              </button>
            </div>
            <p className="vcl-note">{t("focus_meds_note")}</p>
          </>
        )}
      </div>
    </Page>
  );
}
