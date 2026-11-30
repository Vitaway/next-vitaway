"use client";

import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowLeft } from "@/lib/plus/icons";
import { MdArrowForward } from "@/lib/plus/icons";
import { useBack } from "@/lib/plus/nav";
import { useQuickLog } from "@/lib/plus/quick-log-context";
import { mediaUrl } from "@/lib/plus/client/api";
import { useMe } from "@/lib/plus/client/data";
import { usePlusPaths } from "@/lib/plus/plus-paths";
import { Illu, NAV_ILLU } from "./vita-icons";
import { tabFor, useAppPath } from "../shell/dock";

export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

/* ───────── App bar ───────── */

export function AppBarBubbles() {
  return (
    <div className="vita-bubbles" aria-hidden>
      <i style={{ left: "-4%", top: "8%", width: 62, height: 62, transform: "translate(-50%,-50%)", background: "rgba(255,255,255,0.10)" }} />
      <i style={{ left: "108%", top: "-8%", width: 70, height: 70, transform: "translate(-50%,-50%)", background: "rgba(255,255,255,0.14)" }} />
      <i style={{ left: "78%", top: "42%", width: 20, height: 20, transform: "translate(-50%,-50%)", background: "var(--vc-bubble-accent)" }} />
    </div>
  );
}

export function CircleButton({
  onClick,
  children,
  label,
  size = 44,
  background,
  color,
}: {
  onClick?: () => void;
  children: React.ReactNode;
  label: string;
  size?: number;
  background?: string;
  color?: string;
}) {
  return (
    <button
      type="button"
      className="vita-circle-btn"
      aria-label={label}
      onClick={onClick}
      style={{ width: size, height: size, background, color }}
    >
      {children}
    </button>
  );
}

/** Shortcut tiles at the top of a tab screen (F16: each tab groups its related screens). */
export function HubLinks({ links }: { links: Array<{ label: string; icon: React.ReactNode; onClick: () => void; testId?: string; tint?: string }> }) {
  return (
    <div className="vita-hub-links">
      {links.map((link) => (
        <button key={link.label} type="button" className="vita-hub-link vita-tap" data-testid={link.testId} onClick={link.onClick}>
          <span className="ic" style={link.tint ? { background: link.tint } : undefined}>{link.icon}</span>
          <span className="lb">{link.label}</span>
        </button>
      ))}
    </div>
  );
}

/** Switches the section shown below it: a slim tab bar on phones, tiles on wider screens. */
export function SectionTabs<T extends string>({ label, tabs, value, onChange }: {
  label: string;
  tabs: Array<{ id: T; label: string; icon: React.ReactNode; tint?: string; testId?: string }>;
  value: T;
  onChange: (id: T) => void;
}) {
  // On a phone the bar scrolls sideways: keep the chosen tab in view.
  const bar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = bar.current;
    const on = el?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (el && on) el.scrollTo({ left: on.offsetLeft - (el.clientWidth - on.offsetWidth) / 2 });
  }, [value]);
  return (
    <div className="vita-mh-hub">
      <div ref={bar} className="vita-hub-links mh-tabs" role="tablist" aria-label={label}>
        {tabs.map((x) => (
          <button key={x.id} type="button" role="tab" aria-selected={value === x.id} className="vita-hub-link vita-tap" data-testid={x.testId} onClick={() => onChange(x.id)}>
            <span className="ic" style={x.tint ? { background: x.tint } : undefined}>{x.icon}</span>
            <span className="lb">{x.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

/** F16: account and settings open from the profile picture in the top bar. */
export function ProfileButton() {
  const { user } = useMe();
  const { push } = usePlusPaths();
  return (
    <button type="button" className="vita-avatar-btn" aria-label="Account" onClick={() => push("/profile")}>
      <Photo url={user?.profile?.profile_picture} size={40} />
    </button>
  );
}

const Embedded = createContext(false);

/** A screen shown inside another page (a My Health section): its header shrinks to just its actions. */
export function EmbeddedScreen({ children }: { children: React.ReactNode }) {
  return <Embedded.Provider value>{children}</Embedded.Provider>;
}

export function AppBar({
  title,
  back = true,
  backTo,
  onBack,
  actions,
  bottom,
  bubbles = true,
  profile = false,
}: {
  title: string;
  back?: boolean;
  backTo?: string;
  onBack?: () => void;
  actions?: React.ReactNode;
  bottom?: React.ReactNode;
  bubbles?: boolean;
  /** Show the profile picture (opens Account) — used on the tab screens. */
  profile?: boolean;
}) {
  const goBack = useBack(backTo);
  const quickLog = useQuickLog();
  const embedded = useContext(Embedded);
  // The section's illustrated icon (same as the web top bar) sits left of the title, on every width.
  const section = tabFor(useAppPath());
  const sectionIcon = section ? NAV_ILLU[section] : undefined;
  if (quickLog) {
    // Inside the Log modal the bar is the modal header: title, any actions, and a close button.
    return (
      <div className="vita-modal-head vita-ql-head">
        <h2>{title}</h2>
        {actions}
        <button type="button" className="vita-modal-close" aria-label="Close" onClick={quickLog.close}>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
      </div>
    );
  }
  if (embedded) return actions ? <div className="vita-embedded-actions">{actions}</div> : null;
  return (
    <header className="vita-appbar">
      {bubbles ? <AppBarBubbles /> : null}
      <div className="vita-appbar-inner">
        {back ? (
          <div className="vita-appbar-lead">
            <CircleButton label="Back" onClick={onBack ?? goBack}>
              <ArrowLeft size={18} color="currentColor" />
            </CircleButton>
          </div>
        ) : null}
        <h1 className="vita-appbar-title">
          {sectionIcon ? (
            <span className="vita-appbar-ic" aria-hidden>
              <Illu name={sectionIcon} size={26} />
            </span>
          ) : null}
          <span className="vita-appbar-tx">{title}</span>
        </h1>
        {actions || profile ? (
          <div className="vita-appbar-trail">
            {actions}
            {profile ? <ProfileButton /> : null}
          </div>
        ) : null}
      </div>
      {bottom ? <div className="vita-appbar-bottom">{bottom}</div> : null}
    </header>
  );
}

/* ───────── Backdrop (VitaBubbleBackdrop) ───────── */

export function BubbleBackdrop() {
  return (
    <div className="vita-blobs" aria-hidden>
      <i style={{ left: "112%", top: "-2%", width: "92vmin", height: "92vmin", maxWidth: 442, maxHeight: 442, transform: "translate(-50%,-50%)", background: "var(--vc-blob-1)" }} />
      <i style={{ left: "-10%", top: "2%", width: "48vmin", height: "48vmin", maxWidth: 230, maxHeight: 230, transform: "translate(-50%,-50%)", background: "var(--vc-blob-2)" }} />
      <i style={{ left: "108%", top: "94%", width: "64vmin", height: "64vmin", maxWidth: 307, maxHeight: 307, transform: "translate(-50%,-50%)", background: "var(--vc-blob-3)" }} />
      <i style={{ left: "-8%", top: "102%", width: "80vmin", height: "80vmin", maxWidth: 384, maxHeight: 384, transform: "translate(-50%,-50%)", background: "var(--vc-blob-4)" }} />
    </div>
  );
}

export function Page({
  children,
  backdrop = false,
  width = "regular",
  className,
}: {
  children: React.ReactNode;
  backdrop?: boolean;
  /** Desktop content width: narrow for forms, wide for dashboards and grids. Phones are unaffected. */
  width?: "narrow" | "regular" | "wide";
  className?: string;
}) {
  return (
    <div className={cx("vita-page", width !== "regular" && `w-${width}`, className)} style={{ position: "relative" }}>
      {backdrop ? <BubbleBackdrop /> : null}
      <div style={{ position: "relative", zIndex: 1, display: "flex", flexDirection: "column", flex: 1 }}>{children}</div>
    </div>
  );
}

export function Scroll({
  children,
  dock = false,
  style,
  className,
}: {
  children: React.ReactNode;
  dock?: boolean;
  style?: React.CSSProperties;
  className?: string;
}) {
  return (
    <div className={cx("vita-scroll", dock && "with-dock", className)} style={style}>
      {children}
    </div>
  );
}

/* ───────── Buttons ───────── */

export type Tone = "primary" | "teal" | "white" | "danger";

export function ActionButton({
  label,
  onClick,
  tone = "primary",
  icon,
  loading = false,
  disabled = false,
  full = false,
  small = false,
  iconFirst = false,
  type = "button",
  style,
}: {
  label: string;
  onClick?: () => void | Promise<void>;
  tone?: Tone;
  icon?: React.ReactNode;
  loading?: boolean;
  disabled?: boolean;
  full?: boolean;
  small?: boolean;
  iconFirst?: boolean;
  type?: "button" | "submit";
  style?: React.CSSProperties;
}) {
  // VitaActionButton: a Future from onPressed shows the dot loader and ignores
  // further taps. On the web the button stays solid; pressing only darkens the fill.
  const [busy, setBusy] = useState(false);
  const showLoading = loading || busy;
  const enabled = !disabled && !showLoading;
  return (
    <button
      type={type}
      className={cx(
        "vita-btn",
        tone,
        full && "full",
        small && "small",
        iconFirst && "icon-first",
        disabled && !showLoading && "off",
        showLoading && "busy",
      )}
      disabled={!enabled}
      aria-busy={showLoading || undefined}
      aria-label={label}
      style={style}
      onClick={
        onClick
          ? async () => {
              if (!enabled) return;
              const result = onClick();
              if (result && typeof (result as Promise<void>).then === "function") {
                setBusy(true);
                try {
                  await result;
                } finally {
                  setBusy(false);
                }
              }
            }
          : undefined
      }
    >
      <span className="label">{label}</span>
      <span className="icon">
        {showLoading ? <DotSpinner small /> : <span className="glyph">{icon ?? <MdArrowForward size={16} />}</span>}
      </span>
    </button>
  );
}

export function DotSpinner({ small = false, color }: { small?: boolean; color?: string }) {
  return (
    <span className="vita-dots" style={{ color, transform: small ? "scale(0.75)" : undefined }} aria-label="Loading">
      <i />
      <i />
      <i />
    </span>
  );
}

export function CenterSpinner({ label }: { label?: string }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "56px 0", color: "var(--vc-navy)", gap: 12 }}>
      <DotSpinner />
      {label ? <p style={{ fontSize: 13, color: "var(--vc-muted)", margin: 0 }}>{label}</p> : null}
    </div>
  );
}

/* ───────── Cards and sections ───────── */

export function Card({
  children,
  padding,
  style,
  onClick,
  className,
}: {
  children: React.ReactNode;
  padding?: number | string;
  style?: React.CSSProperties;
  onClick?: () => void;
  className?: string;
}) {
  return (
    <div
      className={cx("vita-card", onClick && "vita-tap", className)}
      style={{ padding, ...style }}
      onClick={onClick}
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={onClick ? (event) => (event.key === "Enter" ? onClick() : undefined) : undefined}
    >
      {children}
    </div>
  );
}

export function SectionHead({
  title,
  action,
  onAction,
  style,
}: {
  title: string;
  action?: string;
  onAction?: () => void;
  style?: React.CSSProperties;
}) {
  return (
    <div className="vita-section-head" style={style}>
      <h2 className="vita-section-title" style={{ margin: 0 }}>
        {title}
      </h2>
      {action && onAction ? (
        <button type="button" className="vita-section-action" onClick={onAction}>
          {action}
        </button>
      ) : null}
    </div>
  );
}

export function SectionLabel({ icon, label }: { icon: React.ReactNode; label: string }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8, color: "var(--vc-navy)" }}>
      {icon}
      <span style={{ fontSize: 15, fontWeight: 800 }}>{label}</span>
    </div>
  );
}

/* ───────── Empty / error ───────── */

export function EmptyState({
  title,
  subtitle,
  actionLabel,
  onAction,
  actionIcon,
  compact = false,
}: {
  title: string;
  subtitle?: string;
  actionLabel?: string;
  onAction?: () => void | Promise<void>;
  actionIcon?: React.ReactNode;
  compact?: boolean;
}) {
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", padding: compact ? "12px 24px" : "32px 32px" }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/plus-assets/empty.svg" alt="" width={220} height={168} style={{ width: compact ? 160 : 220, height: compact ? 122 : 168, objectFit: "contain" }} />
      <p style={{ margin: "8px 0 0", fontSize: 17, fontWeight: 800, color: "var(--vc-navy)" }}>{title}</p>
      {subtitle ? (
        <p style={{ margin: "8px 0 0", fontSize: 14, lineHeight: 1.45, color: "rgba(var(--vc-navy-rgb),0.55)" }}>{subtitle}</p>
      ) : null}
      {actionLabel && onAction ? (
        <div style={{ marginTop: 20 }}>
          <ActionButton label={actionLabel} tone="teal" onClick={onAction} icon={actionIcon} />
        </div>
      ) : null}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void | Promise<void> }) {
  return <EmptyState title="Couldn't load this" subtitle={message} actionLabel={onRetry ? "Try again" : undefined} onAction={onRetry} />;
}

/* ───────── Photos ───────── */

export function vitaImageUrl(path: string | null | undefined): string | null {
  const raw = (path ?? "").trim();
  if (!raw || raw === "null" || raw === "undefined" || raw === "/" || raw.endsWith("/null")) return null;
  if (raw.endsWith("/media/default.png") || raw === "default.png") return null;
  return mediaUrl(raw);
}

export function Photo({ url, size, style }: { url?: string | null; size?: number; style?: React.CSSProperties }) {
  const resolved = vitaImageUrl(url);
  const [failed, setFailed] = useState(false);
  const src = !resolved || failed ? "/plus-assets/no-photo.png" : resolved;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt=""
      width={size}
      height={size}
      onError={() => setFailed(true)}
      style={{ width: size ?? "100%", height: size ?? "100%", objectFit: "cover", display: "block", ...style }}
    />
  );
}

export function Avatar({ url, size = 44 }: { url?: string | null; size?: number }) {
  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: "50%",
        overflow: "hidden",
        flex: "none",
        background: "var(--vc-tile-mint)",
        border: "1px solid rgba(var(--vc-navy-rgb),0.06)",
      }}
    >
      <Photo url={url} size={size} />
    </div>
  );
}

export function initials(name?: string | null): string {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  if (parts.length === 1) return parts[0][0].toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

/* ───────── Tabs ───────── */

export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
  onBar = false,
  scrollable = false,
}: {
  tabs: Array<{ value: T; label: string }>;
  value: T;
  onChange: (value: T) => void;
  onBar?: boolean;
  /** Tabs keep their natural width and scroll sideways (vitaTabBar scrollable). */
  scrollable?: boolean;
}) {
  return (
    <div className={cx("vita-tabs", onBar && "on-bar", scrollable && "scroll")} role="tablist">
      {tabs.map((tab) => (
        <button
          key={tab.value}
          type="button"
          role="tab"
          aria-selected={tab.value === value}
          className={cx(tab.value === value && "on")}
          onClick={() => onChange(tab.value)}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}

/* ───────── Fields ───────── */

export function FieldLabel({ text, required = false }: { text: string; required?: boolean }) {
  return (
    <span className="vita-label">
      {text}
      {required ? <span className="req"> *</span> : null}
    </span>
  );
}

/* ───────── Modal ───────── */

export function Modal({
  open,
  title,
  onClose,
  children,
  actions,
  compact = false,
}: {
  open: boolean;
  title: string;
  onClose?: () => void;
  children: React.ReactNode;
  actions?: React.ReactNode;
  compact?: boolean;
}) {
  useEffect(() => {
    if (!open || !onClose) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <RootPortal>
    <div className="vita-modal-scrim" onClick={onClose} role="presentation">
      <div
        className={cx("vita-modal", compact && "compact")}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="vita-modal-head">
          <h2>{title}</h2>
          {onClose ? (
            <button type="button" className="vita-modal-close" aria-label="Close" onClick={onClose}>
              <svg width={compact ? 12 : 15} height={compact ? 12 : 15} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          ) : null}
        </div>
        <div className="vita-modal-body">{children}</div>
        {actions ? <div className="vita-modal-foot">{actions}</div> : null}
      </div>
    </div>
    </RootPortal>
  );
}

/**
 * Renders overlays (modals, pickers, full-screen viewers) at the top of the app, inside `.vita-root`.
 * Inside a screen they could be trapped in that screen's stacking context, so the phone tab bar and the
 * Log button sat on top of them. `.vita-root` (not document.body) keeps the theme colour tokens.
 */
export function RootPortal({ children }: { children: React.ReactNode }) {
  const [host, setHost] = useState<Element | null>(null);
  useLayoutEffect(() => {
    setHost(document.querySelector(".vita-root"));
  }, []);
  return host ? createPortal(children, host) : <>{children}</>;
}

/* ───────── Toasts and confirm ───────── */

type ToastItem = { id: number; text: string; error?: boolean };
type ConfirmRequest = {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  resolve: (ok: boolean) => void;
};

type FeedbackValue = {
  toast: (text: string, options?: { error?: boolean }) => void;
  confirm: (options: Omit<ConfirmRequest, "resolve">) => Promise<boolean>;
  alert: (title: string, message: string) => Promise<void>;
};

const FeedbackContext = createContext<FeedbackValue | null>(null);

export function FeedbackProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [request, setRequest] = useState<ConfirmRequest | null>(null);
  const [alertOnly, setAlertOnly] = useState(false);
  const counter = useRef(0);

  const toast = useCallback((text: string, options?: { error?: boolean }) => {
    counter.current += 1;
    const id = counter.current;
    setToasts((list) => [...list, { id, text, error: options?.error }]);
    window.setTimeout(() => setToasts((list) => list.filter((item) => item.id !== id)), 3200);
  }, []);

  const confirm = useCallback(
    (options: Omit<ConfirmRequest, "resolve">) =>
      new Promise<boolean>((resolve) => {
        setAlertOnly(false);
        setRequest({ ...options, resolve });
      }),
    [],
  );

  const alert = useCallback(
    (title: string, message: string) =>
      new Promise<void>((resolve) => {
        setAlertOnly(true);
        setRequest({ title, message, confirmLabel: "OK", resolve: () => resolve() });
      }),
    [],
  );

  const close = (ok: boolean) => {
    request?.resolve(ok);
    setRequest(null);
  };

  const value = useMemo(() => ({ toast, confirm, alert }), [toast, confirm, alert]);

  return (
    <FeedbackContext.Provider value={value}>
      {children}
      <div className="vita-toast-wrap" aria-live="polite">
        {toasts.slice(-1).map((item) => (
          <div key={item.id} className={cx("vita-toast", item.error && "error")}>
            {item.text}
          </div>
        ))}
      </div>
      <Modal
        open={Boolean(request)}
        compact
        title={request?.title ?? ""}
        onClose={() => close(false)}
        actions={
          <>
            {alertOnly ? null : (
              <ActionButton small tone="white" label={request?.cancelLabel ?? "Cancel"} onClick={() => close(false)} icon={<span />} />
            )}
            <ActionButton
              small
              tone={request?.destructive ? "danger" : "teal"}
              label={request?.confirmLabel ?? "OK"}
              onClick={() => close(true)}
            />
          </>
        }
      >
        <p style={{ margin: 0, fontSize: 14, lineHeight: 1.5, color: "var(--vc-body)" }}>{request?.message}</p>
      </Modal>
    </FeedbackContext.Provider>
  );
}

export function useFeedback(): FeedbackValue {
  const value = useContext(FeedbackContext);
  if (!value) throw new Error("useFeedback must be used within FeedbackProvider");
  return value;
}

/* ───────── Skeleton ───────── */

export function Skeleton({ height, style }: { height: number; style?: React.CSSProperties }) {
  return <div className="vita-skel" style={{ height, ...style }} />;
}

export function Pill({ on, children, onClick }: { on: boolean; children: React.ReactNode; onClick: () => void }) {
  return (
    <button type="button" className={cx("vita-pill", on && "on")} onClick={onClick} aria-pressed={on}>
      {children}
    </button>
  );
}
