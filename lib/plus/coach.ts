/**
 * Care side of the app (coaches, nutritionists, clinicians, front desk). It signs in like the care console
 * (email, password, emailed code) and keeps its own session, apart from the member session, so "My health" and
 * client work never mix.
 */
import { APIError } from "@/lib/api/client";
import { apiBase } from "./auth-api";
import { careKind, careRoleOf, isCareTeamUser, isCoachIdle, type CareKind } from "./coach-rules";

const KEY = "vitaway.plus.coach";

export type CoachSession = {
  token: string;
  name: string;
  email: string;
  lastActive: number;
  kind?: CareKind;
  /** The desk role, for the title under the greeting. */
  role?: string;
};

type LoginPayload = {
  mfaRequired?: boolean;
  challengeToken?: string;
  token?: string;
  user?: { email?: string; displayName?: string; role?: string; roles?: string[] };
};

async function request<T>(path: string, init: { method?: string; token?: string; body?: unknown; reason?: string } = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${apiBase()}/api/v1${path}`, {
      method: init.method ?? "GET",
      headers: {
        Accept: "application/json",
        ...(init.body ? { "Content-Type": "application/json" } : {}),
        ...(init.token ? { Authorization: `Bearer ${init.token}` } : {}),
        // A clinical lead opening a client they are not treating must say why (break-glass, audited).
        ...(init.reason ? { "x-access-reason": init.reason } : {}),
      },
      body: init.body ? JSON.stringify(init.body) : undefined,
      // The member cookie must not travel with staff requests.
      credentials: "omit",
      cache: "no-store",
    });
  } catch {
    throw new APIError("No connection. Check your internet and try again.", 0);
  }
  const payload = (await response.json().catch(() => null)) as { success?: boolean; data?: T; message?: string; error?: string } | null;
  if (!response.ok) {
    throw new APIError(payload?.error || payload?.message || "Something went wrong. Please try again.", response.status, payload);
  }
  return (payload && payload.data !== undefined ? payload.data : payload) as T;
}

export function loadCoachSession(now = Date.now()): CoachSession | null {
  if (typeof window === "undefined") return null;
  try {
    const saved = JSON.parse(window.localStorage.getItem(KEY) ?? "null") as CoachSession | null;
    if (!saved?.token) return null;
    if (isCoachIdle(saved.lastActive, now)) {
      void signOutCoach();
      return null;
    }
    return saved;
  } catch {
    return null;
  }
}

export function touchCoachSession(now = Date.now()): void {
  const session = loadCoachSession(now);
  if (session) window.localStorage.setItem(KEY, JSON.stringify({ ...session, lastActive: now }));
}

export async function signOutCoach(): Promise<void> {
  let token: string | undefined;
  try {
    token = (JSON.parse(window.localStorage.getItem(KEY) ?? "null") as CoachSession | null)?.token;
    window.localStorage.removeItem(KEY);
  } catch {
    return;
  }
  if (token) await request("/auth/logout", { method: "POST", token }).catch(() => undefined);
}

async function keep(payload: LoginPayload): Promise<CoachSession> {
  if (!payload.token || !payload.user) throw new APIError("Sign-in did not return a session. Please try again.");
  if (!isCareTeamUser(payload.user)) {
    await request("/auth/logout", { method: "POST", token: payload.token }).catch(() => undefined);
    const role = String(payload.user.role ?? "").replace(/_/g, " ").trim();
    throw new APIError(
      `This sign-in is for the Vitaway care team${role ? `, and this account is ${/^[aeiou]/i.test(role) ? "an" : "a"} ${role}` : ""}. If this account should be on the care team, ask an admin to change its role in the care console.`,
      403,
    );
  }
  const role = careRoleOf(payload.user);
  const session: CoachSession = {
    token: payload.token,
    name: payload.user.displayName?.trim() || "Care team",
    kind: careKind(role),
    role: role ?? undefined,
    email: payload.user.email ?? "",
    lastActive: Date.now(),
  };
  window.localStorage.setItem(KEY, JSON.stringify(session));
  return session;
}

export type CoachSignIn = { kind: "code"; challengeToken: string } | { kind: "session"; session: CoachSession };

export async function coachSignIn(email: string, password: string): Promise<CoachSignIn> {
  const payload = await request<LoginPayload>("/auth/login", { method: "POST", body: { email, password, portal: "clinic" } });
  if (payload.mfaRequired && payload.challengeToken) return { kind: "code", challengeToken: payload.challengeToken };
  return { kind: "session", session: await keep(payload) };
}

/** The care console's reset link by email (same reply whether or not the address has an account). */
export async function coachForgotPassword(email: string): Promise<void> {
  await request("/auth/staff/forgot-password", { method: "POST", body: { email: email.trim().toLowerCase() } });
}

export async function coachConfirmCode(challengeToken: string, code: string): Promise<CoachSession> {
  return keep(await request<LoginPayload>("/auth/mfa/verify", { method: "POST", body: { challengeToken, code } }));
}

/** A signed-in call. An ended session is dropped here; the frame then returns to the sign-in. */
async function signedIn<T>(path: string, init: { method?: string; body?: unknown; reason?: string }): Promise<T> {
  const session = loadCoachSession();
  if (!session) throw new APIError("Please sign in again.", 401);
  try {
    return await request<T>(path, { ...init, token: session.token });
  } catch (error) {
    if (error instanceof APIError && error.statusCode === 401) window.localStorage.removeItem(KEY);
    throw error;
  }
}

export function coachGet<T>(path: string, options: { reason?: string } = {}): Promise<T> {
  return signedIn<T>(path, { reason: options.reason });
}

/** True when the API refused because the clinical lead has not given a reason for opening this client's record. */
export function needsAccessReason(error: unknown): boolean {
  if (!(error instanceof APIError) || error.statusCode !== 403) return false;
  const code = (error.data as { code?: string } | null | undefined)?.code;
  return code === "reason_required" || /give a reason/i.test(error.message);
}

export function coachSend<T>(path: string, body: unknown = {}, method = "POST", options: { reason?: string } = {}): Promise<T> {
  return signedIn<T>(path, { method, body, reason: options.reason });
}

/** A private file (meal photo), fetched with the staff token and never from a public link. */
export async function coachBlob(path: string): Promise<Blob> {
  const session = loadCoachSession();
  if (!session) throw new APIError("Please sign in again.", 401);
  const response = await fetch(`${apiBase()}/api/v1${path}`, { headers: { Authorization: `Bearer ${session.token}` }, credentials: "omit", cache: "no-store" });
  if (!response.ok) throw new APIError("Could not load the photo.", response.status);
  return response.blob();
}
