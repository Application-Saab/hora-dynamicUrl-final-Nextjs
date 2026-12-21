"use client";
import React, { useEffect, useState } from "react";

// ratio = width / height. ratio ya storageKey na ho to purana fixed height wala skeleton
const TemplatecardSkeleton = ({
  width = "100%",
  height = "200px",
  borderRadius = "12px",
  ratio,
  storageKey,
  fallbackRatio,
}) => {
  const [savedRatio, setSavedRatio] = useState(0);

  useEffect(() => {
    if (!storageKey) return;
    try {
      setSavedRatio(Number(window.localStorage.getItem(storageKey)) || 0);
    } catch {}
  }, [storageKey]);

const finalRatio = ratio || savedRatio || fallbackRatio;
const w = typeof width === "number" ? `${width}px` : width;

return (
  <div
    className="skeleton-placeholder"
   style={{
  width, // min(...) wala hata do
  height: finalRatio ? "auto" : height,
  maxHeight: "416px",
  aspectRatio: finalRatio ? String(finalRatio) : undefined,
  borderRadius,
  background: "linear-gradient(90deg, #e0e0e0 25%, #f0f0f0 50%, #e0e0e0 75%)",
  backgroundSize: "200% 100%",
  animation: "loading 1.5s infinite",
  margin: "0 auto",
}}
  />
);
}
export default TemplatecardSkeleton;