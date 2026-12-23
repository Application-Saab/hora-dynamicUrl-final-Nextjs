"use client";

import { useEffect, useRef, useState } from "react";

/*
  Local preview ka text overlay, video ke time ke hisaab se.
  Purane <img src={overlayUrl} /> ki jagah: <TimedOverlay pending={pending} />
  Baaki props (className, style, alt) seedha <img> par lag jaate hain.
*/
export default function TimedOverlay({ pending, ...imgProps }) {
  const imgRef = useRef(null);
  const [src, setSrc] = useState("");

  useEffect(() => {
    if (!pending?.overlay) return undefined;
    const { timed } = pending;
    let stopped = false;
    let frame;

    // bina timing wala template: poora overlay
    if (!timed) {
      const url = URL.createObjectURL(pending.overlay);
      setSrc(url);
      return () => URL.revokeObjectURL(url);
    }

    const cache = new Map(); // kaunse text dikh rahe hain -> image

    (async () => {
      const images = await Promise.all(timed.parts.map((part) => createImageBitmap(part)));
      if (stopped) return;
      const canvas = document.createElement("canvas");
      canvas.width = images[0].width;
      canvas.height = images[0].height;
      const ctx = canvas.getContext("2d");
      let last = "";

      const tick = () => {
        // sabse paas wala video dhundo
        let box = imgRef.current?.parentElement;
        while (box && !box.querySelector("video")) box = box.parentElement;
        const t = box?.querySelector("video")?.currentTime || 0;

        const on = timed.timings.map(({ show, hide }) => t >= show && (!hide || t < hide));
        const key = on.map(Number).join("");
        if (key !== last) {
          last = key;
          if (!cache.has(key)) {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(images[0], 0, 0); // hamesha dikhne wala
            on.forEach((visible, i) => visible && ctx.drawImage(images[i + 1], 0, 0));
            cache.set(key, canvas.toDataURL("image/png"));
          }
          setSrc(cache.get(key));
        }
        frame = requestAnimationFrame(tick);
      };
      tick();
    })().catch((err) => console.warn("timed preview failed", err));

    return () => {
      stopped = true;
      cancelAnimationFrame(frame);
    };
  }, [pending]);

  // src aane se pehle bhi <img> rahe, taaki video dhundh sakein
  return <img ref={imgRef} alt="" {...imgProps} src={src || undefined} style={{ ...imgProps.style, visibility: src ? "visible" : "hidden" }} />;
}