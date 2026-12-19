"use client";
import "./DynamicTemplateRenderer.css";
import CalendarModal from "@/components/wonderland/create-invite/CalendarModal";
import TimeModal from "@/components/wonderland/create-invite/TimeModal";
import CustomButton from "@/components/wonderland/common/CustomButton";
import TemplatecardSkeleton from "@/components/wonderland/TemplateSkeleton/templatecardSkeleton";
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

  return (
    <div
      className="d-flex justify-content-center"
      style={{ maxWidth: "480px", margin: "0 auto" }}
    >
      <div style={{ padding: "8px", maxWidth: "480px", width: "100%" }}>
        <div>
          {loading && (
            <div style={{ padding: "8px" }}>
              <TemplatecardSkeleton />
            </div>
          )}

          <div
            ref={templateRef}
            className="template-container"
            style={{
              "--s": sizeScale,
              position: "relative",
              opacity: loading ? 0 : 1,
              pointerEvents: loading ? "none" : "auto",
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
                onError={(e) => {
                  console.warn("[bg video] load failed:", templateMeta.videoUrl, e.currentTarget?.error);
                  // CORS header na hone par bina crossOrigin ke dobara try
                  if (videoCors) {
                    setVideoCors(false);
                    return;
                  }
                  setImgBlurred(false);
                  setImageLoaded(true);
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
                onLoad={handleImageLoad}
                onError={() => {
                  setImgBlurred(false);
                  setImageLoaded(true);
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
            {!loading && renderedHTML && (
              <div
                className="text-layer"
                style={{ position: "absolute", inset: 0, zIndex: 2, cursor: "text" }}
                dangerouslySetInnerHTML={{ __html: renderedHTML }}
              />
            )}
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            hidden
            onChange={handleImageUploadClick}
          />

          <div
            style={{
              textAlign: "center",
              marginTop: "20px",
              pointerEvents: saving ? "none" : "auto",
              opacity: saving ? 0.6 : 1,
            }}
          >
            <CustomButton
              title={saving ? "Submitting..." : "Submit"}
              onClick={handleSave}
              disabled={saving}
            />
          </div>

          {/* Submit ke baad poori screen block: koi aur click nahi, user ko dikhe ki kaam chal raha hai */}
          {saving && (
            <div
              style={{
                position: "fixed",
                inset: 0,
                zIndex: 9999,
                background: "rgba(255,255,255,0.55)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <div className="spinner-border" role="status" />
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