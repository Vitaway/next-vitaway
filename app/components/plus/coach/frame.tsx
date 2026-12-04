"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { loadCoachSession, touchCoachSession, type CoachSession } from "@/lib/plus/coach";
import { usePlusPaths } from "@/lib/plus/plus-paths";
import PlusLoading from "../plus-loading";
import { cx } from "../ui/vita";
import { Profile } from "@/lib/plus/icons";
import { NavCare, NavHealth, NavHome, NavNutrition } from "../ui/vita-icons";
import { useAppPath } from "../shell/dock";

const CoachContext = createContext<CoachSession | null>(null);

export function useCoach(): CoachSession {
  const session = useContext(CoachContext);
  if (!session) throw new Error("useCoach must be used within CoachFrame");
  return session;
}

const TODAY = { path: "/coach", label: "Today", Icon: NavHome };
const REST = [
  { path: "/coach/inbox", label: "Inbox", Icon: NavCare },
  { path: "/coach/clients", label: "Clients", Icon: NavHealth },
  { path: "/coach/account", label: "Account", Icon: Profile },
];
/** Nutritionists get a Meals tab for photo checks; coaches and clinicians reach meals from Today; the front desk has the same tabs with a desk Today. */
const TABS = {
  nutritionist: [TODAY, { path: "/coach/meals", label: "Meals", Icon: NavNutrition }, ...REST],
  coach: [TODAY, ...REST],
  front_desk: [TODAY, ...REST],
};

/** Signed-in care frame: sends visitors to the care team sign-in, ends an unused session, shows the tabs for the role. */
export default function CoachFrame({ children }: { children: React.ReactNode }) {
  const { replace, push } = usePlusPaths();
  const path = useAppPath();
  const [session, setSession] = useState<CoachSession | null>(null);

  useEffect(() => {
    const check = () => {
      const current = loadCoachSession();
      setSession(current);
      if (!current) replace("/coach/signin");
    };
    // Using the screen keeps the session; a timer alone does not.
    let last = 0;
    const active = () => {
      if (Date.now() - last < 10_000) return;
      last = Date.now();
      touchCoachSession();
    };
    check();
    const timer = window.setInterval(check, 30_000);
    document.addEventListener("visibilitychange", check);
    window.addEventListener("pointerdown", active);
    window.addEventListener("keydown", active);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("pointerdown", active);
      window.removeEventListener("keydown", active);
    };
  }, [path, replace]);

  if (!session) return <PlusLoading label="Opening care team view…" />;

  return (
    <CoachContext.Provider value={session}>
      <div className="vita-app vita-fullbleed has-dock coach-shell">
        <div className="vita-app-main">{children}</div>
        {/^\/coach\/inbox\/./.test(path) ? null : (
        <nav className="vita-dock-wrap" aria-label="Care team">
          <div className="vita-dock">
            {TABS[session.kind ?? "coach"].map(({ path: tab, label, Icon }) => {
              const on = tab === "/coach" ? path === tab : path.startsWith(tab);
              return (
                <button key={tab} type="button" className={cx("vita-dock-item", on && "on")} aria-current={on ? "page" : undefined} onClick={() => push(tab)}>
                  <Icon size={22} variant={on ? "Bold" : "Linear"} />
                  <span className="lb">{label}</span>
                </button>
              );
            })}
          </div>
        </nav>
        )}
      </div>
    </CoachContext.Provider>
  );
}
