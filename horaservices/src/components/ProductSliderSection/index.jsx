// "use client";

// import Image from "next/image";
// import Link from "next/link";
// import { usePathname } from "next/navigation";
// import logo from "../../assets/new_logo_light.png";
// import "./ProductSliderSection.css";
// import { decCat } from "@/utils/decorationCategories";
// import { getCategorySlugFromPath } from "@/utils/getCategorySlugFromPath";
// import arrowIcon from "@/assets/arrow-right.svg";
// const getDiscountedPrice = (price) => {
//   const p = parseFloat(price.replace(/[^0-9.-]+/g, "")) || 0;
//   const discount = p < 3000 ? 20 : p <= 5000 ? 27 : 35;
//   return Math.floor(p * (1 + discount / 100));
// };

// const getDiscountedDifference = (price) => {
//   const p = parseFloat(price.replace(/[^0-9.-]+/g, "")) || 0;
//   const discount = p < 3000 ? 20 : p <= 5000 ? 27 : 35;
//   const discountedPrice = p * (1 - discount / 100);
//   return Math.floor(p - discountedPrice);
// };

// const ProductSliderSection = ({
//   title,
//   data = [],
//   viewLink = "",
//   catValue,
//   city = "",
//   locality = "",
//   viewAllText = "", 
// }) => {
//   const pathname = usePathname();

//   const categorySlug = getCategorySlugFromPath(pathname, city, locality);

//   const formatPath = (path) => {
//     let base = "";
//     if (city) base += `/${city.toLowerCase()}`;
//     if (locality) base += `/${locality.toLowerCase()}`;
//     return `${base}${path}`;
//   };

//   const buildViewAllLink = () => {
//     if (viewLink) return viewLink;
//     return formatPath(`/${categorySlug}`);
//   };

//   const getProductHref = (item) => {
//     if (!item?.slug || !catValue) return "#";
//         return `/balloon-decoration/product/${item?.slug?.toLowerCase().replace(/\s+/g, "-")}`
//   };

//   // Only tracking (navigation ab <a href> se hogi)
//   const handleClick = (item) => {
//     if (!item?.slug || !catValue) {
//       return;
//     }

//     const matchedCat = decCat.find(
//       (cat) =>
//         cat.catValue?.toLowerCase() === categorySlug.toLowerCase() ||
//         cat.name.toLowerCase() === item.title.toLowerCase()
//     );

//     const eventData = {
//       title: item.title,
//       categoryName: matchedCat?.name || item.title,
//       subCategory: matchedCat?.subCategory || "unknown",
//       catValue: matchedCat?.catValue || categorySlug || "unknown",
//       imgAlt: matchedCat?.imgAlt || "",
//       price: item.price,
//       city: city || "default",
//       locality: locality || "",
//     };

//     window.dataLayer = window.dataLayer || [];
//     window.dataLayer.push({
//       event: "decoration_item_clicked",
//       event_category: "SliderSection",
//       ...eventData,
//     });
//   };

//   return (
//     <div className="product-section-container">
//      <div className="product-section-header">
//   <Link href={buildViewAllLink()} className="product-section-title-link">
//     <h2>{title}</h2>
//   </Link>
//    <Link href={buildViewAllLink()} className="product-section-link">
//     View All
//   </Link>
// </div>

//       <div className="product-section-grid">
//         {data.map((item, index) =>
//           item.isViewMore ? (
//             <div key={index} className="product-section-view-more-card" />
//           ) : (
//             <a
//               key={index}
//               type="button"
//               href={getProductHref(item)}
//               className="product-section-card"
//               onClick={() => handleClick(item)}
//             >
//               <div className="product-section-image-wrapper">
//                 <Image
//                   src={item.Image || "/placeholder.png"}
//                   alt={item.title}
//                   width={700}
//                   height={200}
//                   className="product-section-image"
//                 />
//                 <div className="product-section-watermark">
//                   <Image src={logo} alt="hora watermark" width={70} height={80} />
//                 </div>
//               </div>

//               <div className="product-section-discount-badge">
//                 ₹{getDiscountedDifference(item.price)} off
//               </div>

//               <div className="product-section-details">
//                 <h3>{item.title}</h3>
//                 <div className="product-section-price">
//                   <p className="product-section-price-current">{item.price}</p>
//                   <p className="product-section-price-original">
//                     ₹{getDiscountedPrice(item.price)}
//                   </p>
//                 </div>
//               </div>
//             </a>
//           )
//         )}
//       </div>
//        <div className="product-section-footer">
//        <Link href={buildViewAllLink()} className="product-section-footer-link">
//   <span className="product-section-footer-text">
//     {viewAllText || `View All ${title}`}
//   </span>
//   <Image
//     src={arrowIcon}
//     alt="View all decoration packages"
//     width={35}
//     height={35}
//     className="product-section-footer-arrow"
//   />
// </Link>
//       </div>
//     </div>
//   );
// };

// export default ProductSliderSection;





"use client";

import React, { useState, useEffect, useRef, useId, useMemo } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import logo from "../../assets/new_logo_light.png";
import "./ProductSliderSection.css";
import { decCat } from "@/utils/decorationCategories";
import { getCategorySlugFromPath } from "@/utils/getCategorySlugFromPath";
import arrowIcon from "@/assets/arrow-right.svg";
import { videoPlaybackManager } from "@/utils/videoPlaybackManager";
import { isVideoEntry, resolveMediaUrl } from "@/utils/DecorationGridHelpers";

const getDiscountedPrice = (price) => {
  const p = parseFloat(String(price ?? "").replace(/[^0-9.-]+/g, "")) || 0;
  const discount = p < 3000 ? 20 : p <= 5000 ? 27 : 35;
  return Math.floor(p * (1 + discount / 100));
};

const getDiscountedDifference = (price) => {
  const p = parseFloat(String(price ?? "").replace(/[^0-9.-]+/g, "")) || 0;
  const discount = p < 3000 ? 20 : p <= 5000 ? 27 : 35;
  const discountedPrice = p * (1 - discount / 100);
  return Math.floor(p - discountedPrice);
};

const ProductSliderCardItem = ({ item, href, onCardClick }) => {
  const [activeSlide, setActiveSlide] = useState(0);
  const [isShortVideo, setIsShortVideo] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [shouldPlayVideo, setShouldPlayVideo] = useState(false);

  const uniqueCardId = useId();
  const sliderRef = useRef(null);
  const cardMediaRef = useRef(null);
  const mainVideoRef = useRef(null);
  const mirrorVideoRef = useRef(null);

  const titleText = item.title || item.name || "Decoration";
  const displayPrice =
    typeof item.price === "string" && item.price.trim().startsWith("₹")
      ? item.price
      : `₹${parseInt(String(item.price || "").replace(/[^\d]/g, "")) || 0}`;

  const discountDiff = getDiscountedDifference(item.price);
  const originalPrice = getDiscountedPrice(item.price);

  // 1. Detect Video (supports DB `featured_images`, `featured_image`, or `Image`)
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

    return list.length > 0 ? list : ["/placeholder.png"];
  }, [item, hasVideo]);

  const isMultipleImages = !hasVideo && imageList.length > 1;

  // 3. Register video card with global sequential manager (100% visible = 0.98)
  useEffect(() => {
    if (!hasVideo || !cardMediaRef.current) return;
    const cardId = `prod-slider-${item._id || item.slug || uniqueCardId}-${uniqueCardId}`;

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
    const cardId = `prod-slider-${item._id || item.slug || uniqueCardId}-${uniqueCardId}`;
    videoPlaybackManager.notifyEnded(cardId);
  };

  // 5. Check Video Height vs Card Height for Mirror Effect
  const handleVideoMetadata = (e) => {
    const video = e.target;
    const container = cardMediaRef.current;
    if (!video || !container || !video.videoWidth) return;

    const containerWidth = container.clientWidth || 175;
    const containerHeight = container.clientHeight || 260;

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
        className="product-section-card product-section-video-card"
        onClick={() => onCardClick?.(item)}
      >
        <div className="product-section-video-wrapper" ref={cardMediaRef}>
          {isShortVideo && (
            <video
              ref={mirrorVideoRef}
              src={resolvedVideoUrl}
              className="product-section-video-mirror-bg"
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
                ? "product-section-video-contain"
                : "product-section-video-cover"
            }
            muted
            playsInline
            preload="metadata"
            onLoadedMetadata={handleVideoMetadata}
            onEnded={handleVideoEnded}
          />

          <div className="product-section-discount-badge">
            ₹{discountDiff} off
          </div>

          <div className="product-section-video-overlay">
            <div className="product-section-details product-section-video-details">
              <h3 className="product-section-video-title">{titleText}</h3>
              <div className="product-section-price">
                <p className="product-section-price-current product-section-video-price-current">
                  {displayPrice}
                </p>
                <p className="product-section-price-original product-section-video-price-original">
                  ₹{originalPrice}
                </p>
              </div>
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
    <a
      type="button"
      href={href}
      className="product-section-card"
      onClick={() => onCardClick?.(item)}
    >
      <div
        className="product-section-image-wrapper"
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
        onTouchStart={() => setIsPaused(true)}
        onTouchEnd={() => setIsPaused(false)}
      >
        {isMultipleImages ? (
          <>
            <div
              className="product-section-carousel-track"
              ref={sliderRef}
              onScroll={handleManualScroll}
            >
              {imageList.map((imgSrc, idx) => (
                <div className="product-section-carousel-slide" key={idx}>
                  <Image
                    src={imgSrc}
                    alt={`${titleText} - ${idx + 1}`}
                    width={700}
                    height={200}
                    className="product-section-image"
                  />
                </div>
              ))}
            </div>

            <div
              className="product-section-swiper-indicators"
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
                  className={`product-section-swiper-dot ${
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
            width={700}
            height={200}
            className="product-section-image"
          />
        )}

      </div>

      <div className="product-section-discount-badge">
        ₹{discountDiff} off
      </div>

      <div className="product-section-details">
        <h3>{titleText}</h3>
        <div className="product-section-price">
          <p className="product-section-price-current">{displayPrice}</p>
          <p className="product-section-price-original">₹{originalPrice}</p>
        </div>
      </div>
    </a>
  );
};

const ProductSliderSection = ({
  title,
  data = [],
  viewLink = "",
  catValue,
  city = "",
  locality = "",
  viewAllText = "",
}) => {
  const pathname = usePathname();

  const categorySlug = getCategorySlugFromPath(pathname, city, locality);

  const formatPath = (path) => {
    let base = "";
    if (city) base += `/${city.toLowerCase()}`;
    if (locality) base += `/${locality.toLowerCase()}`;
    return `${base}${path}`;
  };

  const buildViewAllLink = () => {
    if (viewLink) return viewLink;
    return formatPath(`/${categorySlug}`);
  };

  const getProductHref = (item) => {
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

  const handleClick = (item) => {
    const titleStr = item?.title || item?.name || "";
    if (!item?.slug && !titleStr) {
      return;
    }

    const matchedCat = decCat.find(
      (cat) =>
        cat.catValue?.toLowerCase() === categorySlug.toLowerCase() ||
        cat.name.toLowerCase() === titleStr.toLowerCase(),
    );

    const eventData = {
      title: titleStr,
      categoryName: matchedCat?.name || titleStr,
      subCategory: matchedCat?.subCategory || "unknown",
      catValue: matchedCat?.catValue || categorySlug || "unknown",
      imgAlt: matchedCat?.imgAlt || "",
      price: item.price,
      city: city || "default",
      locality: locality || "",
    };

    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({
      event: "decoration_item_clicked",
      event_category: "SliderSection",
      ...eventData,
    });
  };

  return (
    <div className="product-section-container">
      <div className="product-section-header">
        <Link href={buildViewAllLink()} className="product-section-title-link">
          <h2>{title}</h2>
        </Link>
        <Link href={buildViewAllLink()} className="product-section-link">
          View All
        </Link>
      </div>

      <div className="product-section-grid">
        {data.map((item, index) =>
          item.isViewMore ? (
            <div key={index} className="product-section-view-more-card" />
          ) : (
            <ProductSliderCardItem
              key={item._id || item.slug || index}
              item={item}
              href={getProductHref(item)}
              onCardClick={handleClick}
            />
          ),
        )}
      </div>

      <div className="product-section-footer">
        <Link
          href={buildViewAllLink()}
          className="product-section-footer-link"
        >
          <span className="product-section-footer-text">
            {viewAllText || `View All ${title}`}
          </span>
          <Image
            src={arrowIcon}
            alt="View all decoration packages"
            width={35}
            height={35}
            className="product-section-footer-arrow"
          />
        </Link>
      </div>
    </div>
  );
};

export default ProductSliderSection;