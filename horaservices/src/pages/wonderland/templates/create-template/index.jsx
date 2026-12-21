"use client";
import { useEffect, useState } from "react";
import "./DynamicTemplateRenderer.css";
import CalendarModal from "@/components/wonderland/create-invite/CalendarModal";
import TimeModal from "@/components/wonderland/create-invite/TimeModal";
import CustomButton from "@/components/wonderland/common/CustomButton";
import InviteSubmitLoader from "@/components/wonderland/common/InviteSubmitLoader";
import TemplatecardSkeleton from "@/components/wonderland/TemplateSkeleton/templatecardSkeleton";
import { useSearchParams } from "next/navigation";
import ErrorPopup from "@/components/common/ErrorPopup";
import AlertIcon from "@/assets/wonderland/AlertIcon.svg";
import useDynamicTemplate, { CURVE_FIX_CSS } from "@/utils/useDynamicTemplate";

const DynamicTemplateRenderer = () => {
  const {
    templateRef,
    imgRef,
    fileInputRef,
    afterCloseRef,
    loading,
    saving,
    sizeScale,
    templateMeta,
    videoCors,
    setVideoCors,
    imageSrc,
    imgBlurred,
    setImgBlurred,
    setImageLoaded,
    scaledData,
    renderedHTML,
    handleImageLoad,
    handleImageUploadClick,
    handleSave,
    modal,
    setModal,
    selectedDate,
    setSelectedDate,
    selectedTime,
    setSelectedTime,
    setFormData,
    errorModal,
    setErrorModal,
  } = useDynamicTemplate();

  // Text tabhi dikhao jab background sach me load ho chuka ho
  const mediaSrc = templateMeta?.videoUrl || imageSrc || "";
  const [readySrc, setReadySrc] = useState("");
  const mediaReady = Boolean(mediaSrc) && readySrc === mediaSrc;
  const busy = loading || !mediaReady;

  // Kuch phones video data late / kabhi load nahi karte: 8s baad atke na rahein
  useEffect(() => {
    if (!mediaSrc) return undefined;
    const t = setTimeout(() => setReadySrc(mediaSrc), 8000);
    return () => clearTimeout(t);
  }, [mediaSrc]);

  // Skeleton template ke ratio me; pichli baar ka ratio yaad rakhte hain
  const searchParams = useSearchParams();
  const templateId = searchParams.get("templateId") || "";
  const eventId = searchParams.get("id") || "";
  const info = templateMeta?.templateInfo;
  const liveRatio =
    info?.templateWidth && info?.templateHeight
      ? info.templateWidth / info.templateHeight
      : 0;
  const [savedRatio, setSavedRatio] = useState(0);
  useEffect(() => {
    try {
      const key = `tplRatio_${templateId}`;
      if (liveRatio) {
        window.localStorage.setItem(key, String(liveRatio));
        window.localStorage.setItem(`inviteRatio_${eventId}`, String(liveRatio));
      }
      setSavedRatio(liveRatio || Number(window.localStorage.getItem(key)) || 0);
    } catch {}
  }, [templateId, eventId, liveRatio]);

  // Submit dabate hi loader screen ke beech me dikhe
  useEffect(() => {
    if (saving) templateRef.current?.scrollIntoView({ block: "center" });
  }, [saving, templateRef]);

  const onMediaReady = () => {
    handleImageLoad();
    setReadySrc(mediaSrc);
  };

  return (
    <div
      className="d-flex justify-content-center"
      style={{ maxWidth: "480px", margin: "0 auto" }}
    >
      <div
  style={{
    padding: "8px",
    width: "100%",
    // height screen mein fit rahe (120px Submit button ke liye)
    maxWidth: `min(480px, calc((100dvh - 120px) * ${liveRatio || savedRatio || 9 / 16}))`,
  }}
>
        <div>
          {/* Loader templateRef ke bahar hai, taaki capture image me na aaye */}
          <div style={{ position: "relative" }}>
            {busy && <TemplatecardSkeleton ratio={liveRatio || savedRatio || 9 / 16} />}
            <div
              ref={templateRef}
              className="template-container"
              style={{
                "--s": sizeScale,
                // loading me layout se bahar, taaki sirf skeleton jagah le
                position: busy ? "absolute" : "relative",
                top: 0,
                left: 0,
                width: "100%",
                opacity: busy ? 0 : 1,
                pointerEvents: busy ? "none" : "auto",
              }}
            >
              {templateMeta?.videoUrl && (
                <video
                  key={`bg-video-${videoCors}`}
                  ref={imgRef}
                  className="bg-video"
                  src={templateMeta.videoUrl}
                  poster={imageSrc || undefined}
                  crossOrigin={videoCors ? "anonymous" : undefined}
                  autoPlay
                  loop
                  muted
                  playsInline
                  preload="auto"
                  onLoadedMetadata={handleImageLoad}
                  onLoadedData={onMediaReady}
                  onError={(e) => {
                    console.warn("[bg video] load failed:", templateMeta.videoUrl, e.currentTarget?.error);
                    // CORS header na hone par bina crossOrigin ke dobara try
                    if (videoCors) {
                      setVideoCors(false);
                      return;
                    }
                    setImgBlurred(false);
                    setImageLoaded(true);
                    setReadySrc(mediaSrc);
                  }}
                  style={{
                    width: "100%",
                    height: scaledData?.imgHeight ? `${scaledData.imgHeight}px` : "auto",
                    objectFit: "fill",
                    display: "block",
                  }}
                />
              )}

              {!templateMeta?.videoUrl && imageSrc && (
                <img
                  ref={imgRef}
                  src={imageSrc}
                  alt="bg"
                  fetchPriority="high"
                  decoding="async"
                  loading="eager"
                  onLoad={onMediaReady}
                  onError={() => {
                    setImgBlurred(false);
                    setImageLoaded(true);
                    setReadySrc(mediaSrc);
                  }}
                  style={{
                    width: "100%",
                    // Builder jaisa: bg ko template ke ratio me hi dikhao
                    height: scaledData?.imgHeight ? `${scaledData.imgHeight}px` : "auto",
                    objectFit: "fill",
                    display: "block",
                    filter: imgBlurred ? "blur(12px)" : "none",
                    transform: imgBlurred ? "scale(1.03)" : "scale(1)",
                    transition: "filter 0.35s ease, transform 0.35s ease",
                    willChange: "filter, transform",
                  }}
                />
              )}

              {templateMeta?.fontUrls?.map((url, idx) => (
                <link key={idx} href={url} rel="stylesheet" />
              ))}

              {templateMeta?.cssCode && (
                <style dangerouslySetInnerHTML={{ __html: templateMeta.cssCode }} />
              )}

              {/* Curved text ke box ki extra height / padding hatane ke liye */}
              <style dangerouslySetInnerHTML={{ __html: CURVE_FIX_CSS }} />

              {/* VIDEO: "text-layer" class se captureOverlay sirf isi div ko capture karta hai */}
              {!busy && renderedHTML && (
                <div
                  className="text-layer"
                  style={{ position: "absolute", inset: 0, zIndex: 2, cursor: "text" }}
                  dangerouslySetInnerHTML={{ __html: renderedHTML }}
                />
              )}
            </div>

            {saving && <InviteSubmitLoader />}
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            hidden
            onChange={handleImageUploadClick}
          />

          {/* Submit ke baad button hata do; error aaye to wapas aa jayega */}
          {!saving && (
            <div style={{ textAlign: "center", marginTop: "20px" }}>
              <CustomButton title="Submit" onClick={handleSave} disabled={busy} />
            </div>
          )}
        </div>
      </div>

      <CalendarModal
        show={modal.calendar}
        onClose={() => setModal((p) => ({ ...p, calendar: false }))}
        selectedDate={selectedDate}
        setSelectedDate={(d) => {
          setSelectedDate(d);
          setFormData((p) => ({ ...p, date: d }));
        }}
      />

      <TimeModal
        show={modal.time}
        onClose={() => setModal((p) => ({ ...p, time: false }))}
        selectedTime={selectedTime}
        setSelectedTime={(t) => {
          setSelectedTime(t);
          setFormData((p) => ({ ...p, time: t }));
        }}
      />

      <ErrorPopup
        isOpen={errorModal.open}
        onClose={() => {
          setErrorModal({ open: false, message: "" });
          const next = afterCloseRef.current;
          afterCloseRef.current = null;
          next?.();
        }}
        heading="Missing information"
        message={errorModal.message}
        buttonLabel="OK"
        icon={AlertIcon}
      />
    </div>
  );
};

export default DynamicTemplateRenderer;