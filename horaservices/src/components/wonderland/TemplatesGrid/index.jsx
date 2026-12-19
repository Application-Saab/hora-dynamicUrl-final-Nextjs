"use client";

import Image from "next/image";
import TemplateSkeleton from "../TemplateSkeleton";
import { useEffect, useRef, useState } from "react";

/* ── helper: URL ya fileName se check karo video hai ya nahi ── */
const isVideo = (template) => {
  const url      = template.webpUrl  || "";
  const fileName = template.fileName || "";
  return /\.(mp4|webm|ogg|mov)$/i.test(url) || /\.(mp4|webm|ogg|mov)$/i.test(fileName);
};

/*
  Lazy video: src tabhi lagta hai jab card screen ke paas aaye,
  screen se bahar jaate hi pause. Isse ek saath saari videos download nahi hoti.
*/
const LazyVideo = ({ src, loaded, onLoaded }) => {
  const ref = useRef(null);
  const [near, setNear] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setNear(true);
      return undefined;
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setNear(true);
          el.play?.().catch(() => {});
        } else {
          el.pause?.();
        }
      },
      { rootMargin: "250px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <video
      ref={ref}
      src={near ? src : undefined}
      autoPlay
      loop
      muted
      playsInline
      preload={near ? "auto" : "none"}
      onLoadedData={onLoaded}
      onError={onLoaded} // fail hone par skeleton par atka na rahe
      className="template-image"
      style={{
        width: "100%",
        height: "100%",
        objectFit: "cover",
        display: "block",
        visibility: loaded ? "visible" : "hidden",
      }}
    />
  );
};

const TemplateGrid = ({ templates = [], categoryLoading = false, onApply }) => {
  const [loadedItems, setLoadedItems] = useState({});

  if (categoryLoading) return <TemplateSkeleton onlyCards />;

  if (!templates.length) {
    return <p className="no-templates-text">No templates found.</p>;
  }

  const markLoaded = (id) =>
    setLoadedItems((prev) => (prev[id] ? prev : { ...prev, [id]: true }));

  return (
    <div className="templates-grid">
      {templates.map((template, index) => {
        const videoTemplate = isVideo(template);

        return (
          <div
            key={template._id}
            className="template-card"
            onClick={() => onApply(template._id)}
          >
            <span className="try-pill">Try</span>

            {/* ── VIDEO template ── */}
            {videoTemplate ? (
              <LazyVideo
                src={template.webpUrl}
                loaded={!!loadedItems[template._id]}
                onLoaded={() => markLoaded(template._id)}
              />
            ) : (
              /* ── IMAGE template ── */
              <Image
                src={template.webpUrl}
                alt={template.fileName}
                width={250}
                height={350}
                priority={index < 4}
                className="template-image"
                onLoad={() => markLoaded(template._id)}
                style={{
                  visibility: loadedItems[template._id] ? "visible" : "hidden",
                }}
              />
            )}

            {/* Skeleton jab tak load nahi hua */}
            {!loadedItems[template._id] && (
              <div className="template-skeleton" />
            )}
          </div>
        );
      })}
    </div>
  );
};

export default TemplateGrid;