"use client";

/** Phone alerts for coaches: the browser's push subscription, saved against the coach's care identity. */
import { coachSend } from "./coach";
import { apiBase } from "./auth-api";

const KEY = "vitaway.plus.coachAlerts";

export function coachAlertsSupported(): boolean {
  return typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}

export function coachAlertsOn(): boolean {
  return coachAlertsSupported() && Notification.permission === "granted" && window.localStorage.getItem(KEY) === "1";
}

function keyBytes(base64url: string): Uint8Array<ArrayBuffer> {
  const padded = `${base64url}${"=".repeat((4 - (base64url.length % 4)) % 4)}`.replace(/-/g, "+").replace(/_/g, "/");
  const raw = window.atob(padded);
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i += 1) out[i] = raw.charCodeAt(i);
  return out;
}

export async function enableCoachAlerts(): Promise<void> {
  if (!coachAlertsSupported()) throw new Error("This browser cannot show alerts. On iPhone, add Vitaway to the Home Screen first.");
  if ((await Notification.requestPermission()) !== "granted") throw new Error("Alerts are blocked for Vitaway in your phone or browser settings.");
  const body = (await fetch(`${apiBase()}/api/v1/mobile/web-push/public-key`, { credentials: "omit" }).then((r) => r.json())) as { public_key?: string | null };
  const registration = await navigator.serviceWorker.getRegistration();
  if (!body.public_key || !registration) throw new Error("Alerts are not available here yet.");
  const subscription =
    (await registration.pushManager.getSubscription()) ??
    (await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(body.public_key) }));
  await coachSend("/ehr/web-push/subscriptions", { subscription: subscription.toJSON() });
  window.localStorage.setItem(KEY, "1");
}

/** The browser subscription stays: a member sign-in on this phone may be using it. */
export async function disableCoachAlerts(): Promise<void> {
  if (!coachAlertsSupported()) return;
  window.localStorage.removeItem(KEY);
  const subscription = await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription();
  if (subscription) await coachSend("/ehr/web-push/subscriptions/remove", { endpoint: subscription.endpoint });
}
