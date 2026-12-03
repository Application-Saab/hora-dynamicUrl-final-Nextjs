// "use client";

// import Image from "next/image";
// import "@/components/DecorSlider/DecorSlider.css";
// import "./similardecorationslider.css";
// import {
//   resolveCategorySlug,
//   findCategorySegment,
// } from "@/utils/Categoryconfig";

// const getDiscountedDifference = (price) => {
//   const numericPrice =
//     parseFloat(price?.toString().replace(/[^0-9.-]+/g, "")) || 0;

//   if (numericPrice <= 0) return 0;

//   const discount = numericPrice < 3000 ? 20 : numericPrice <= 5000 ? 27 : 35;
//   const discountedPrice = Math.floor(numericPrice * (1 - discount / 100));
//   return Math.floor(numericPrice - discountedPrice);
// };

// const SimilarDecorationSlider = ({
//   title = "",
//   viewAllLink = "",
//   data = [],
//   showDiscount = false,
//   city = "",
//   locality = "",
//   catValue = "",
//   icon,
//   sparkleIcon,
//   isDirectProductPage = false,
//   // "balloon-decoration" ya "wedding". Na mile to URL se detect hoga.
//   categorySlug: categorySlugProp,
// }) => {
//   const getCardHref = (item) => {
//     if (!item) return "#";

//     // Direct product page (/wedding/product/<slug>) par catValue ki zaroorat nahi
//     if (!isDirectProductPage && !catValue) return "#";

//     const rawSlug = item.slug || item.product_slug || item.name || item.title;
//     if (!rawSlug) return "#";

//     const productSlug = String(rawSlug)
//       .toLowerCase()
//       .replace(/&/g, "and")
//       .replace(/[^a-z0-9\s-]/g, "")
//       .replace(/\s+/g, "-")
//       .replace(/-+/g, "-");

//     let citySeg = city || "";
//     let localitySeg = locality || "";

//     const pathname =
//       typeof window !== "undefined" ? window.location.pathname : "";
//     const categorySlug = resolveCategorySlug(categorySlugProp, pathname);
//     let segment = categorySlug;

//     if (pathname) {
//       const parts = pathname.split("/").filter(Boolean);

//       const found = findCategorySegment(parts, categorySlug);
//       if (found) segment = found;

//       const segIndex = parts.findIndex(
//         (seg) => seg.toLowerCase() === segment.toLowerCase(),
//       );

//       if (!citySeg && segIndex > 0) citySeg = parts[0];
//       if (!localitySeg && segIndex > 1) localitySeg = parts[1];
//     }

//     if (isDirectProductPage) {
//       return `/${segment}/product/${productSlug}`;
//     }

//     if (citySeg && localitySeg) {
//       return `/${citySeg}/${localitySeg}/${segment}/${catValue}/product/${productSlug}`;
//     }
//     if (citySeg) {
//       return `/${citySeg}/${segment}/${catValue}/product/${productSlug}`;
//     }
//     return `/${segment}/${catValue}/product/${productSlug}`;
//   };

//   return (
//     <section style={{ padding: "10px 0px 10px 10px" }}>
//       {title && (
//         <div className="similar-slide-decor-header">
//           {sparkleIcon && (
//             <Image
//               src={sparkleIcon}
//               alt="Similar decoration packages by HORA"
//               className="similar-slide-decor-icon"
//             />
//           )}
//           <h2>{title}</h2>
//           {icon && (
//             <Image src={icon} alt="Decoration section icon" className="similar-slide-decor-sparkle" />
//           )}
//         </div>
//       )}

//       {viewAllLink && (
//         <a
//           type="button"
//           href={viewAllLink}
//           style={{ cursor: "pointer", color: "#0070f3" }}
//         >
//           View All
//         </a>
//       )}

//       <div className="similar-scroll-wrapper">
//         {Array.isArray(data) && data.length > 0 ? (
//           data.map((item, index) => {
//             const price =
//               typeof item.price === "string"
//                 ? parseInt(item.price.replace(/[^\d]/g, "")) || 0
//                 : item.price || 0;

//             const discountDiff = getDiscountedDifference(item.price);
//             const originalPrice = price + discountDiff;

//             const imageUrl =
//               item.Image ||
//               (item.featured_images?.[0]?.fileName
//                 ? `https://horaservices.com/api/uploads/compressed_webp/${
//                     item.featured_images[0].fileName.split(".")[0]
//                   }.webp`
//                 : "/default.png");

//             const titleText = item.title || item.name || "Decoration";

//             return (
//               <a
//                 key={item._id || index}
//                 type="button"
//                 href={getCardHref(item)}
//                 className="similar-card"
//                 style={{ cursor: "pointer" }}
//               >
//                 <div className="similar-img-wrapper">
//                   <Image
//                     src={imageUrl}
//                     alt={titleText}
//                     className="similar-img"
//                     fill
//                     sizes="(max-width:480px) 100vw"
//                   />

//                   {showDiscount && discountDiff > 0 && (
//                     <div className="similar-discount">₹{discountDiff} off</div>
//                   )}
//                 </div>

//                 <div className="similar-content">
//                   <p className="similar-title">
//                     {titleText.length > 20
//                       ? `${titleText.slice(0, 20)}...`
//                       : titleText}
//                   </p>
//                 </div>

//                 <div className="similar-price-wrapper">
//                   <span className="similar-price">₹{price}</span>
//                   {showDiscount && (
//                     <span className="similar-original">₹{originalPrice}</span>
//                   )}
//                 </div>
//               </a>
//             );
//           })
//         ) : (
//           <p style={{ padding: "10px", color: "#888" }}>No items found</p>
//         )}
//       </div>
//     </section>
//   );
// };

// export default SimilarDecorationSlider;
















"use client";

import React, { useState, useEffect, useRef, useId, useMemo } from "react";
import Image from "next/image";
import "@/components/DecorSlider/DecorSlider.css";
import "./similardecorationslider.css";
import {
  resolveCategorySlug,
  findCategorySegment,
} from "@/utils/Categoryconfig";
import { videoPlaybackManager } from "@/utils/videoPlaybackManager";
import { isVideoEntry, resolveMediaUrl } from "@/utils/DecorationGridHelpers";

const getDiscountedDifference = (price) => {
  const numericPrice =
    parseFloat(price?.toString().replace(/[^0-9.-]+/g, "")) || 0;

  if (numericPrice <= 0) return 0;

  const discount = numericPrice < 3000 ? 20 : numericPrice <= 5000 ? 27 : 35;
  const discountedPrice = Math.floor(numericPrice * (1 - discount / 100));
  return Math.floor(numericPrice - discountedPrice);
};

const SimilarCardItem = ({ item, href, showDiscount }) => {
  const [activeSlide, setActiveSlide] = useState(0);
  const [isShortVideo, setIsShortVideo] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [shouldPlayVideo, setShouldPlayVideo] = useState(false);

  const uniqueCardId = useId();
  const sliderRef = useRef(null);
  const cardMediaRef = useRef(null);
  const mainVideoRef = useRef(null);
  const mirrorVideoRef = useRef(null);

  const price =
    typeof item.price === "string"
      ? parseInt(item.price.replace(/[^\d]/g, "")) || 0
      : item.price || 0;

  const discountDiff = getDiscountedDifference(item.price);
  const originalPrice = price + discountDiff;
  const titleText = item.title || item.name || "Decoration";

  // 1. Detect Video (any position)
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
    return null;
  }, [item]);

  const hasVideo = Boolean(videoEntry);
  const resolvedVideoUrl = hasVideo ? resolveMediaUrl(videoEntry) : null;

  // 2. Collect Images if no video
  const imageList = useMemo(() => {
    if (hasVideo) return [];
    const list = [];

    if (item.Image) {
      list.push(item.Image);
    } else if (
      Array.isArray(item.featured_image) &&
      item.featured_image.length > 0
    ) {
      item.featured_image.forEach((img) => {
        const url = resolveMediaUrl(img);
        if (url) list.push(url);
      });
    } else if (
      Array.isArray(item.featured_images) &&
      item.featured_images.length > 0
    ) {
      item.featured_images.forEach((img) => {
        const url = resolveMediaUrl(img);
        if (url) list.push(url);
      });
    } else if (
      item.featured_image &&
      typeof item.featured_image === "string"
    ) {
      const url = resolveMediaUrl(item.featured_image);
      if (url) list.push(url);
    }

    return list.length > 0 ? list : ["/default.png"];
  }, [item, hasVideo]);

  const isMultipleImages = !hasVideo && imageList.length > 1;

  // 3. Register video card with global sequential manager (100% visible = 0.98)
  useEffect(() => {
    if (!hasVideo || !cardMediaRef.current) return;
    const cardId = `similar-${item._id || uniqueCardId}-${uniqueCardId}`;

    videoPlaybackManager.register(
      cardId,
      cardMediaRef.current,
      0.98,
      setShouldPlayVideo,
    );

    return () => videoPlaybackManager.unregister(cardId);
  }, [hasVideo, item._id, uniqueCardId]);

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
    const cardId = `similar-${item._id || uniqueCardId}-${uniqueCardId}`;
    videoPlaybackManager.notifyEnded(cardId);
  };

  // 5. Check Video Height vs Card Height for Mirror Effect
  const handleVideoMetadata = (e) => {
    const video = e.target;
    const container = cardMediaRef.current;
    if (!video || !container || !video.videoWidth) return;

    const containerWidth = container.clientWidth || 130;
    const containerHeight = container.clientHeight || 215;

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
      <a
        type="button"
        href={href}
        className="similar-card similar-video-card"
        style={{ cursor: "pointer" }}
      >
        <div className="similar-video-wrapper" ref={cardMediaRef}>
          {showDiscount && discountDiff > 0 && (
            <div className="similar-discount">₹{discountDiff} off</div>
          )}

          {isShortVideo && (
            <video
              ref={mirrorVideoRef}
              src={resolvedVideoUrl}
              className="similar-video-mirror-bg"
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
              isShortVideo
                ? "similar-video-contain"
                : "similar-video-cover"
            }
            muted
            playsInline
            preload="metadata"
            onLoadedMetadata={handleVideoMetadata}
            onEnded={handleVideoEnded}
          />

          <div className="similar-video-overlay">
            <div className="similar-content similar-video-content">
              <p className="similar-title similar-video-title">
                {titleText.length > 16
                  ? `${titleText.slice(0, 16)}...`
                  : titleText}
              </p>
            </div>

            <div className="similar-price-wrapper similar-video-price-wrapper">
              <span className="similar-price similar-video-price">
                ₹{price}
              </span>
              {showDiscount && (
                <span className="similar-original similar-video-original">
                  ₹{originalPrice}
                </span>
              )}
            </div>
            <p className="similar-view-more-txt">View More</p>
          </div>
        </div>
      </a>
    );
  }

  // =========================================================
  // SINGLE IMAGE & MULTI-IMAGE SLIDER CARD LAYOUT
  // =========================================================
  return (
    <a
      type="button"
      href={href}
      className="similar-card"
      style={{ cursor: "pointer" }}
    >
      <div
        className="similar-img-wrapper"
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
        onTouchStart={() => setIsPaused(true)}
        onTouchEnd={() => setIsPaused(false)}
      >
        {isMultipleImages ? (
          <>
            <div
              className="similar-carousel-track"
              ref={sliderRef}
              onScroll={handleManualScroll}
            >
              {imageList.map((imgSrc, idx) => (
                <div className="similar-carousel-slide" key={idx}>
                  <Image
                    src={imgSrc}
                    alt={`${titleText} - ${idx + 1}`}
                    className="similar-img"
                    fill
                    sizes="(max-width:480px) 100vw"
                  />
                </div>
              ))}
            </div>

            <div
              className="similar-swiper-indicators"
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
                  className={`similar-swiper-dot ${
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
            className="similar-img"
            fill
            sizes="(max-width:480px) 100vw"
          />
        )}

        {showDiscount && discountDiff > 0 && (
          <div className="similar-discount">₹{discountDiff} off</div>
        )}
      </div>

      <div className="similar-content">
        <p className="similar-title">
          {titleText.length > 20 ? `${titleText.slice(0, 20)}...` : titleText}
        </p>
      </div>

      <div className="similar-price-wrapper">
        <span className="similar-price">₹{price}</span>
        {showDiscount && (
          <span className="similar-original">₹{originalPrice}</span>
        )}
      </div>
    </a>
  );
};

const SimilarDecorationSlider = ({
  title = "",
  viewAllLink = "",
  data = [],
  showDiscount = false,
  city = "",
  locality = "",
  catValue = "",
  icon,
  sparkleIcon,
  isDirectProductPage = false,
  categorySlug: categorySlugProp,
}) => {
  const getCardHref = (item) => {
    if (!item) return "#";

    if (!isDirectProductPage && !catValue) return "#";

    const rawSlug = item.slug || item.product_slug || item.name || item.title;
    if (!rawSlug) return "#";

    const productSlug = String(rawSlug)
      .toLowerCase()
      .replace(/&/g, "and")
      .replace(/[^a-z0-9\s-]/g, "")
      .replace(/\s+/g, "-")
      .replace(/-+/g, "-");

    let citySeg = city || "";
    let localitySeg = locality || "";

    const pathname =
      typeof window !== "undefined" ? window.location.pathname : "";
    const categorySlug = resolveCategorySlug(categorySlugProp, pathname);
    let segment = categorySlug;

    if (pathname) {
      const parts = pathname.split("/").filter(Boolean);

      const found = findCategorySegment(parts, categorySlug);
      if (found) segment = found;

      const segIndex = parts.findIndex(
        (seg) => seg.toLowerCase() === segment.toLowerCase(),
      );

      if (!citySeg && segIndex > 0) citySeg = parts[0];
      if (!localitySeg && segIndex > 1) localitySeg = parts[1];
    }

    if (isDirectProductPage) {
      return `/${segment}/product/${productSlug}`;
    }

    if (citySeg && localitySeg) {
      return `/${citySeg}/${localitySeg}/${segment}/${catValue}/product/${productSlug}`;
    }
    if (citySeg) {
      return `/${citySeg}/${segment}/${catValue}/product/${productSlug}`;
    }
    return `/${segment}/${catValue}/product/${productSlug}`;
  };

  return (
    <section style={{ padding: "10px 0px 10px 10px" }}>
      {title && (
        <div className="similar-slide-decor-header">
          {sparkleIcon && (
            <Image
              src={sparkleIcon}
              alt="Similar decoration packages by HORA"
              className="similar-slide-decor-icon"
            />
          )}
          <h2>{title}</h2>
          {icon && (
            <Image
              src={icon}
              alt="Decoration section icon"
              className="similar-slide-decor-sparkle"
            />
          )}
        </div>
      )}

      {viewAllLink && (
        <a
          type="button"
          href={viewAllLink}
          style={{ cursor: "pointer", color: "#0070f3" }}
        >
          View All
        </a>
      )}

      <div className="similar-scroll-wrapper">
        {Array.isArray(data) && data.length > 0 ? (
          data.map((item, index) => (
            <SimilarCardItem
              key={item._id || index}
              item={item}
              href={getCardHref(item)}
              showDiscount={showDiscount}
            />
          ))
        ) : (
          <p style={{ padding: "10px", color: "#888" }}>No items found</p>
        )}
      </div>
    </section>
  );
};

export default SimilarDecorationSlider;