"use client";

/** A food photo as it should look everywhere: framed whole (never cropped away), and a tap opens it to zoom. */
import { useCallback, useEffect, useRef, useState } from "react";
import { RootPortal } from "../ui/vita";
import "./food-photo.css";

const MAX = 5;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

function Zoom({ src, alt, onClose }: { src: string; alt: string; onClose: () => void }) {
  const [view, setView] = useState({ scale: 1, x: 0, y: 0 });
  const stage = useRef<HTMLDivElement>(null);
  const points = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef(0);
  const moved = useRef(false);
  const close = useRef<HTMLButtonElement>(null);

  /** New zoom level, keeping the picture from being dragged out of the frame. */
  const set = useCallback((scale: number, x: number, y: number) => {
    const s = clamp(scale, 1, MAX);
    const box = stage.current?.getBoundingClientRect();
    const mx = box ? (box.width * (s - 1)) / 2 : 0;
    const my = box ? (box.height * (s - 1)) / 2 : 0;
    setView({ scale: s, x: s === 1 ? 0 : clamp(x, -mx, mx), y: s === 1 ? 0 : clamp(y, -my, my) });
  }, []);

  useEffect(() => {
    close.current?.focus();
    const key = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("keydown", key);
      document.body.style.overflow = overflow;
    };
  }, [onClose]);

  const spread = () => {
    const [a, b] = [...points.current.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  };

  return (
    <RootPortal>
      <div className="fp-zoom" role="dialog" aria-modal="true" aria-label={alt || "Photo"}>
        <div
          ref={stage}
          className={`fp-stage${view.scale > 1 ? " grab" : ""}`}
          onWheel={(e) => set(view.scale * (e.deltaY < 0 ? 1.15 : 1 / 1.15), view.x, view.y)}
          onDoubleClick={() => set(view.scale > 1 ? 1 : 2.5, 0, 0)}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            points.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
            pinch.current = spread();
            moved.current = false;
          }}
          onPointerMove={(e) => {
            const last = points.current.get(e.pointerId);
            if (!last) return;
            points.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
            moved.current = true;
            if (points.current.size === 2) {
              const now = spread();
              if (pinch.current) set(view.scale * (now / pinch.current), view.x, view.y);
              pinch.current = now;
            } else if (view.scale > 1) set(view.scale, view.x + e.clientX - last.x, view.y + e.clientY - last.y);
          }}
          onPointerUp={(e) => points.current.delete(e.pointerId)}
          onPointerCancel={(e) => points.current.delete(e.pointerId)}
          onClick={(e) => {
            if (!moved.current && view.scale === 1 && e.target === e.currentTarget) onClose();
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src} alt={alt} draggable={false} style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})` }} />
        </div>
        <button ref={close} type="button" className="fp-close" aria-label="Close" onClick={onClose}>
          ✕
        </button>
        <div className="fp-bar">
          <button type="button" aria-label="Zoom out" disabled={view.scale <= 1} onClick={() => set(view.scale / 1.5, view.x, view.y)}>
            −
          </button>
          <button type="button" className="pct" aria-label="Reset zoom" onClick={() => set(1, 0, 0)}>
            {Math.round(view.scale * 100)}%
          </button>
          <button type="button" aria-label="Zoom in" disabled={view.scale >= MAX} onClick={() => set(view.scale * 1.5, view.x, view.y)}>
            +
          </button>
        </div>
      </div>
    </RootPortal>
  );
}

export function FoodPhoto({ src, alt = "", children }: { src: string; alt?: string; children?: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const shut = useCallback(() => setOpen(false), []);
  return (
    <div className="fp">
      {/* A soft copy of the photo fills the frame around pictures of other shapes. */}
      <span className="fp-back" style={{ backgroundImage: `url("${src}")` }} aria-hidden />
      <button type="button" className="fp-open" aria-label="Zoom photo" data-testid="photo-zoom" onClick={() => setOpen(true)}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={alt} />
        <span className="fp-hint" aria-hidden>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
            <circle cx="11" cy="11" r="7" />
            <path d="M20 20l-3.5-3.5M11 8v6M8 11h6" />
          </svg>
        </span>
      </button>
      {children}
      {open ? <Zoom src={src} alt={alt} onClose={shut} /> : null}
    </div>
  );
}
