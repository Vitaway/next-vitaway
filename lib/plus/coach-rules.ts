/** Who may use the coach side, and when it signs itself out. Pure, so node --test can load it. */

/** Coaches and nutritionists use the coach side; other care roles join by being added here. */
const COACH_ROLES = ["coach", "health_coach", "nutrition_coach", "mobile_coach", "nutritionist"];

export function isCoachUser(user: { role?: string | null; roles?: string[] | null }): boolean {
  return [user.role, ...(user.roles ?? [])].some((role) => Boolean(role) && COACH_ROLES.includes(role as string));
}

/** Client data is on screen, so an unused coach sign-in ends. */
export const COACH_IDLE_MS = 15 * 60 * 1000;

export function isCoachIdle(lastActive: number, now: number): boolean {
  return !Number.isFinite(lastActive) || now - lastActive >= COACH_IDLE_MS;
}

export type CareKind = "nutritionist" | "coach";

/** Which care side a person sees. Sessions saved before roles were kept count as coach. */
export function careKind(role?: string | null): CareKind {
  return role === "nutritionist" ? "nutritionist" : "coach";
}
