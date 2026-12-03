"use client";

import React, { useState, useEffect, useRef, useId, useMemo } from "react";
import Image from "next/image";
import { usePathname } from "next/navigation";
import "./DecorSlider.css";
import { getCategorySlugFromPath } from "@/utils/getCategorySlugFromPath";
import arrowIcon from "@/assets/arrow-right.svg";
import { videoPlaybackManager } from "@/utils/videoPlaybackManager";
import { isVideoEntry, resolveMediaUrl } from "@/utils/DecorationGridHelpers";

const getDiscountedDifference = (price) => {
  const numeric = parseFloat(String(price ?? "").replace(/[^0-9.-]+/g, ""));
  if (isNaN(numeric) || numeric <= 0) return 0;

  const discount = numeric < 3000 ? 20 : numeric <= 5000 ? 27 : 35;
  const discounted = Math.floor(numeric * (1 - discount / 100));
  return Math.floor(numeric - discounted);
};

const DecorSliderCardItem = ({ item, href, showDiscount }) => {
  const [activeSlide, setActiveSlide] = useState(0);
  const [isShortVideo, setIsShortVideo] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [shouldPlayVideo, setShouldPlayVideo] = useState(false);

  const uniqueCardId = useId();
  const sliderRef = useRef(null);
  const cardMediaRef = useRef(null);
  const mainVideoRef = useRef(null);
  const mirrorVideoRef = useRef(null);

  const numericPrice =
    typeof item.price === "number"
      ? item.price
      : parseInt(String(item.price || "").replace(/[^\d]/g, "")) || 0;

  const displayPrice =
    typeof item.price === "string" && item.price.trim().startsWith("₹")
      ? item.price
      : `₹${numericPrice}`;

  const discountDiff = getDiscountedDifference(item.price);
  const titleText = item.title || item.name || "Decoration";

  // 1. Detect Video (supports DB `featured_images` array, `featured_image`, or `video` field)
  const videoEntry = useMemo(() => {
    if (
      typeof item.featured_image === "string" &&
      isVideoEntry(item.featured_image)
    ) {
      return item.featured_image;
    }
    if (Array.isArray(item.featured_images)) {
      const found = item.featured_images.find((m) => isVideoEntry(m));
      if (found) return found;
    }
    if (typeof item.Image === "string" && isVideoEntry(item.Image)) {
      return item.Image;
    }
    return null;
  }, [item]);

  const hasVideo = Boolean(videoEntry);
  const resolvedVideoUrl = hasVideo ? resolveMediaUrl(videoEntry) : null;

  // 2. Collect Images (supports both DB `featured_images` array and static `item.Image`)
  const imageList = useMemo(() => {
    if (hasVideo) return [];
    const list = [];

    if (Array.isArray(item.featured_images) && item.featured_images.length > 0) {
      item.featured_images.forEach((img) => {
        const url = resolveMediaUrl(img);
        if (url) list.push(url);
      });
    } else if (
      Array.isArray(item.featured_image) &&
      item.featured_image.length > 0
    ) {
      item.featured_image.forEach((img) => {
        const url = resolveMediaUrl(img);
        if (url) list.push(url);
      });
    } else if (
      item.featured_image &&
      typeof item.featured_image === "string"
    ) {
      const url = resolveMediaUrl(item.featured_image);
      if (url) list.push(url);
    } else if (item.Image) {
      list.push(item.Image);
    }

    return list.length > 0 ? list : ["/default.png"];
  }, [item, hasVideo]);

  const isMultipleImages = !hasVideo && imageList.length > 1;

  // 3. Register video card with global sequential manager (100% visible = 0.98)
  useEffect(() => {
    if (!hasVideo || !cardMediaRef.current) return;
    const cardId = `decor-slider-${item._id || item.slug || uniqueCardId}-${uniqueCardId}`;

    videoPlaybackManager.register(
      cardId,
      cardMediaRef.current,
      0.98,
      setShouldPlayVideo,
    );

    return () => videoPlaybackManager.unregister(cardId);
  }, [hasVideo, item._id, item.slug, uniqueCardId]);

  // 4. Play / Pause & Reset based on active turn
  useEffect(() => {
    if (!hasVideo) return;
    const mainVid = mainVideoRef.current;
    const mirrorVid = mirrorVideoRef.current;

    if (shouldPlayVideo) {
      if (mainVid) {
        mainVid.currentTime = 0;
        mainVid.play().catch(() => {});
      }
      if (mirrorVid) {
        mirrorVid.currentTime = 0;
        mirrorVid.play().catch(() => {});
      }
    } else {
      if (mainVid) {
        mainVid.pause();
        mainVid.currentTime = 0;
      }
      if (mirrorVid) {
        mirrorVid.pause();
        mirrorVid.currentTime = 0;
      }
    }
  }, [shouldPlayVideo, hasVideo, isShortVideo]);

  const handleVideoEnded = () => {
    const cardId = `decor-slider-${item._id || item.slug || uniqueCardId}-${uniqueCardId}`;
    videoPlaybackManager.notifyEnded(cardId);
  };

  // 5. Check Video Height vs Card Height for Mirror Effect
  const handleVideoMetadata = (e) => {
    const video = e.target;
    const container = cardMediaRef.current;
    if (!video || !container || !video.videoWidth) return;

    const containerWidth = container.clientWidth || 135;
    const containerHeight = container.clientHeight || 220;

    const renderedVideoHeight =
      (video.videoHeight / video.videoWidth) * containerWidth;

    if (renderedVideoHeight < containerHeight - 5) {
      setIsShortVideo(true);
    } else {
      setIsShortVideo(false);
    }
  };

  // 6. Auto-scroll X-axis for Multiple Images
  useEffect(() => {
    if (!isMultipleImages || isPaused) return;

    const interval = setInterval(() => {
      setActiveSlide((prev) => {
        const next = (prev + 1) % imageList.length;
        if (sliderRef.current) {
          sliderRef.current.scrollTo({
            left: next * sliderRef.current.clientWidth,
            behavior: "smooth",
          });
        }
        return next;
      });
    }, 2800);

    return () => clearInterval(interval);
  }, [isMultipleImages, imageList.length, isPaused]);

  const handleManualScroll = () => {
    if (!sliderRef.current) return;
    const { scrollLeft, clientWidth } = sliderRef.current;
    if (clientWidth > 0) {
      const index = Math.round(scrollLeft / clientWidth);
      if (index !== activeSlide && index < imageList.length) {
        setActiveSlide(index);
      }
    }
  };

  const handleDotClick = (e, index) => {
    e.preventDefault();
    e.stopPropagation();
    setActiveSlide(index);
    if (sliderRef.current) {
      sliderRef.current.scrollTo({
        left: index * sliderRef.current.clientWidth,
        behavior: "smooth",
      });
    }
  };

  // =========================================================
  // VIDEO CARD LAYOUT (Full Card Video + Transparent Overlay)
  // =========================================================
  if (hasVideo) {
    return (
      <a href={href} className="premium-card premium-video-card">
        <div className="premium-video-wrapper" ref={cardMediaRef}>
          {showDiscount && discountDiff > 0 && (
            <div className="premium-discount">₹{discountDiff} off</div>
          )}

          {isShortVideo && (
            <video
              ref={mirrorVideoRef}
              src={resolvedVideoUrl}
              className="premium-video-mirror-bg"
              muted
              playsInline
              preload="metadata"
              aria-hidden="true"
            />
          )}

          <video
            ref={mainVideoRef}
            src={resolvedVideoUrl}
            className={
              isShortVideo ? "premium-video-contain" : "premium-video-cover"
            }
            muted
            playsInline
            preload="metadata"
            onLoadedMetadata={handleVideoMetadata}
            onEnded={handleVideoEnded}
          />

          <div className="premium-video-overlay">
            <div className="premium-content premium-video-content">
              <p className="premium-title premium-video-title">
                {titleText.length > 30
                  ? titleText.slice(0, 30) + "..."
                  : titleText}
              </p>
            </div>

            <div className="premium-price-wrapper premium-video-price-wrapper">
              <span className="premium-price premium-video-price">
                {displayPrice}
              </span>
              {showDiscount && (
                <span className="premium-original premium-video-original">
                  ₹{numericPrice + discountDiff}
                </span>
              )}
            </div>
          </div>
        </div>
      </a>
    );
  }

  // =========================================================
  // SINGLE IMAGE & MULTI-IMAGE SLIDER CARD LAYOUT
  // =========================================================
  return (
    <a href={href} className="premium-card">
      <div
        className="premium-img-wrapper"
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
        onTouchStart={() => setIsPaused(true)}
        onTouchEnd={() => setIsPaused(false)}
      >
        {isMultipleImages ? (
          <>
            <div
              className="premium-carousel-track"
              ref={sliderRef}
              onScroll={handleManualScroll}
            >
              {imageList.map((imgSrc, idx) => (
                <div className="premium-carousel-slide" key={idx}>
                  <Image
                    src={imgSrc}
                    alt={`${titleText} - ${idx + 1}`}
                    className="premium-img"
                    fill
                    sizes="(max-width:480px) 100vw"
                  />
                </div>
              ))}
            </div>

            <div
              className="premium-swiper-indicators"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
              }}
            >
              {imageList.map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  aria-label={`Slide ${idx + 1}`}
                  className={`premium-swiper-dot ${
                    activeSlide === idx ? "active" : ""
                  }`}
                  onClick={(e) => handleDotClick(e, idx)}
                />
              ))}
            </div>
          </>
        ) : (
          <Image
            src={imageList[0]}
            alt={titleText}
            className="premium-img"
            fill
            sizes="(max-width:480px) 100vw"
          />
        )}

        {showDiscount && discountDiff > 0 && (
          <div className="premium-discount">₹{discountDiff} off</div>
        )}
      </div>

      <div className="premium-content">
        <p className="premium-title">
          {titleText.length > 30 ? titleText.slice(0, 30) + "..." : titleText}
        </p>
      </div>

      <div className="premium-price-wrapper">
        <span className="premium-price">{displayPrice}</span>
        {showDiscount && (
          <span className="premium-original">
            ₹{numericPrice + discountDiff}
          </span>
        )}
      </div>
    </a>
  );
};

const DecorSlider = ({
  title,
  data = [],
  catValue,
  showDiscount = false,
  city = "",
  locality = "",
  viewAllHref = "",
  viewAllText = "View All Premium Decoration",
}) => {
  const pathname = usePathname();

  const categorySlug = getCategorySlugFromPath(pathname, city, locality);

  const formatPath = (path) => {
    let base = "";
    if (city) base += `/${city.toLowerCase()}`;
    if (locality) base += `/${locality.toLowerCase()}`;
    return `${base}${path}`;
  };

  const getItemHref = (item) => {
    const rawSlug =
      item?.slug ||
      item?.product_slug ||
      (item?.name || item?.title
        ? String(item.name || item.title)
            .toLowerCase()
            .trim()
            .replace(/\s+/g, "-")
        : "");

    if (!rawSlug || !catValue) return "#";
    return `/balloon-decoration/product/${rawSlug.toLowerCase().replace(/\s+/g, "-")}`;
  };

  const finalViewAllHref =
    viewAllHref ||
    (catValue && categorySlug ? formatPath(`/${categorySlug}/${catValue}`) : "#");

  const handleViewAllClick = () => {
    window.dataLayer = window.dataLayer || [];

    window.dataLayer.push({
      event: city
        ? "decoration_city_landing_page_view_all_clicked"
        : "decoration_landing_page_view_all_clicked",
      sectionTitle: title,
      catValue: catValue || "N/A",
      city: city || "default",
      locality: locality || "default",
    });
  };

  return (
    <section className="premium-slide-decor">
      <div className="premium-slide-decor-header">
        <h2>{title}</h2>
        <a
          href={finalViewAllHref}
          className="premium-slide-link"
          onClick={handleViewAllClick}
        >
          View All
        </a>
      </div>

      <div
        className="premium-scroll-wrapper"
        onScroll={() => videoPlaybackManager.reconcile()}
      >
        {data.map((item, index) => (
          <DecorSliderCardItem
            key={item._id || item.slug || index}
            item={item}
            href={getItemHref(item)}
            showDiscount={showDiscount}
          />
        ))}
      </div>

      <div className="premium-footer">
        <a
          href={finalViewAllHref}
          className="premium-view-all-bottom"
          onClick={handleViewAllClick}
        >
          <span className="premium-view-all-text">{viewAllText}</span>
          <Image
            src={arrowIcon}
            alt=""
            aria-hidden="true"
            width={35}
            height={35}
            className="premium-view-all-arrow"
          />
        </a>
      </div>
    </section>
  );
};

export default DecorSlider;