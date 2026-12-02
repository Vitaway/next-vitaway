"use client";

import { useEffect, useState } from "react";
import { coachBlob } from "@/lib/plus/coach";

/** A client's meal photo. Private, so it is fetched with the staff token. Tap the large one to see it whole. */
export default function CareMealImage({ id, large = false }: { id: number; large?: boolean }) {
  const [src, setSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [whole, setWhole] = useState(false);
  useEffect(() => {
    let url: string | null = null;
    let live = true;
    coachBlob(`/ehr/meal-photos/${id}/image${large ? "" : "?size=thumb"}`)
      .then((blob) => {
        if (!live) return;
        url = URL.createObjectURL(blob);
        setSrc(url);
      })
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [id, large]);
  const cls = large ? "care-photo" : "care-thumb";
  if (!src) return <div className={`${cls} empty`}>{failed ? "No photo" : ""}</div>;
  // eslint-disable-next-line @next/next/no-img-element
  const image = <img src={src} alt="Meal" className={cls} style={whole ? { objectFit: "contain", height: "auto", maxHeight: "none" } : undefined} />;
  return large ? (
    <button type="button" className="care-photo-btn" aria-label={whole ? "Show smaller" : "Show the whole photo"} onClick={() => setWhole((v) => !v)}>
      {image}
    </button>
  ) : (
    image
  );
}
