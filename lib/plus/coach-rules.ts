/** Who may use the care side, how it is shaped for each role, and when it signs itself out. Pure, so node --test can load it. */

/**
 * Every care team login from the care console (care.vitaway.org) opens the care side of the app with the same
 * email and password (owner request, 4 Dec 2026). Partner-portal admins stay out: they have no care work here.
 */
const CARE_TEAM_ROLES = [
  "coach",
  "health_coach",
  "nutrition_coach",
  "mobile_coach",
  "nutritionist",
  "dietitian",
  "medical_doctor",
  "doctor",
  "registered_nurse",
  "nurse",
  "pharmacist",
  "counselor",
  "counsellor",
  "fitness_trainer",
  "professional",
  "clinical_lead",
  "ehr_staff",
  "front_desk",
  "ehr_admin",
  "admin",
  "super_admin",
  "vitaway_admin",
];

export function isCareTeamUser(user: { role?: string | null; roles?: string[] | null }): boolean {
  return [user.role, ...(user.roles ?? [])].some((role) => Boolean(role) && CARE_TEAM_ROLES.includes(role as string));
}

/** Client data is on screen, so an unused care sign-in ends. */
export const COACH_IDLE_MS = 15 * 60 * 1000;

export function isCoachIdle(lastActive: number, now: number): boolean {
  return !Number.isFinite(lastActive) || now - lastActive >= COACH_IDLE_MS;
}

/**
 * Which care side a person sees. Nutritionists get the Meals tab; the front desk gets messages and the client
 * list but no health data (the server refuses it anyway); everyone else works like a coach. Sessions saved
 * before roles were kept count as coach.
 */
export type CareKind = "nutritionist" | "coach" | "front_desk";

export function careKind(role?: string | null): CareKind {
  if (role === "nutritionist" || role === "dietitian") return "nutritionist";
  if (role === "ehr_staff" || role === "front_desk") return "front_desk";
  return "coach";
}

/** The desk role that shapes the care side: the stored role when it is a care role, else the first platform role that is. */
export function careRoleOf(user: { role?: string | null; roles?: string[] | null }): string | null {
  if (user.role && CARE_TEAM_ROLES.includes(user.role)) return user.role;
  return user.roles?.find((role) => CARE_TEAM_ROLES.includes(role)) ?? null;
}

const ROLE_TITLE: Record<string, string> = {
  coach: "Coach",
  health_coach: "Coach",
  nutrition_coach: "Coach",
  mobile_coach: "Coach",
  nutritionist: "Nutritionist",
  dietitian: "Nutritionist",
  medical_doctor: "Doctor",
  doctor: "Doctor",
  registered_nurse: "Nurse",
  nurse: "Nurse",
  pharmacist: "Pharmacist",
  counselor: "Counsellor",
  counsellor: "Counsellor",
  fitness_trainer: "Fitness trainer",
  professional: "Clinician",
  clinical_lead: "Clinical lead",
  ehr_staff: "Front desk",
  front_desk: "Front desk",
  ehr_admin: "Admin",
  admin: "Admin",
  super_admin: "Admin",
  vitaway_admin: "Admin",
};

/** "Nurse", "Front desk", … under the greeting. */
export function roleTitle(role?: string | null): string {
  return (role && ROLE_TITLE[role]) || "Care team";
}
