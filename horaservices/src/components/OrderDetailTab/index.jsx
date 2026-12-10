import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { isVideoEntry, resolveMediaUrl } from "@/utils/DecorationGridHelpers";
import daal_image from "../../assets/daal-image.png";
import OrderDetailsMenu from "../OrderDetailsMenu";
import OrderDetailsIngre from "../OrderDetailsIngre";
import {
  BASE_URL,
  ORDER_CANCEL,
  GET_PHOTOGRAPHY_BY_TAG,
} from "../../utils/apiconstants";
// import { useNavigate } from "react-router-dom";
import OrderDetailsAppliances from "../OrderDetailsAppliances";
import { useRouter } from "next/navigation";
import Image from "next/image";
import checkImage from "../../assets/tick.jpeg";
import logo from "../../assets/new_logo_light.png";
import "./orderDetails.css";
import cancellation from "../../assets/cancellation.png";
import checkIcon from "../../assets/checkIcon.svg";
import inviteGuest from "../../assets/inviteGuest.svg";
import cancleOrderIcon from "../../assets/cancleOrderIcon.png";
import Popup from "../../utils/popup";
import {
  getCancellationPolicy,
  infoList,
  foodDeliveryInclusionItems,
  cateringInclusionItems,
  chefInclusionItems,
  foodDeliveryPolicy,
  chefPolicy,
} from "../../utils/pointsOfPolicies";

import CouponPopup from "../CouponPopup";
import Ratingsection from "../RatingSection";
import PhotographyShareBanner from "../PhotographyMyOrderEventcapsule";
import { fetchWithError } from "@/utils/fetchWithError";
import axiosApi from "@/utils/axiosApi";
import { safeGetItem } from "@/utils/safeStorage";

// order.type is 2 for chef
// order.type is 1 for decoration
// order.type is 3 for waiter
// order type 4 bar tender
// order type 5 cleaner
// order type 6 Food Delivery
// order type 7 Live Catering

// ===================== WHATSAPP HELPERS (NEW) =====================
const SUPPORT_NUMBER = "917338584828"; // country code ke saath, + ya space nahi

// type: "support" (Contact Support button) | "refund" (Initiate Refund button)
const getWhatsappMessage = (type, status) => {
  if (type === "refund") {
    return "I have cancelled my order and would like to request a refund.";
  }

  switch (status) {
    case 0: // Booked
      return "Hi, my order is booked and I need assistance.";
    case 1: // Accepted
      return "Hi, my order is accepted and I need some help regarding it.";
    case 2: // In-progress
      return "Hi, my order is in progress and I need assistance.";
    case 4: // Cancelled
      return "Hi, I cancelled my order and need assistance.";
    default:
      return "I need assistance regarding my order.";
  }
};

// wa.me mobile, desktop aur WhatsApp Web teeno par kaam karta hai
const openWhatsapp = (message) => {
  const url = `https://wa.me/${SUPPORT_NUMBER}?text=${encodeURIComponent(message)}`;
  window.open(url, "_blank", "noopener,noreferrer");
};
// ==================================================================

const OrderDecorationMedia = ({ product, customProductImage }) => {
  const [activeSlide, setActiveSlide] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const sliderRef = useRef(null);
  const videoRefs = useRef({});
  const mirrorRefs = useRef({});

  // Build ordered media list: Custom Image (if any) -> Videos First -> Images After
  const mediaList = useMemo(() => {
    const vids = [];
    const imgs = [];

    if (customProductImage) {
      const customUrl = /^https?:\/\//i.test(customProductImage)
        ? customProductImage
        : `${BASE_URL}/api/uploads/compressed_webp/${customProductImage}`;
      imgs.push({ type: "image", url: customUrl });
    }

    if (
      typeof product?.featured_image === "string" &&
      isVideoEntry(product.featured_image)
    ) {
      const url = resolveMediaUrl(product.featured_image);
      if (url) vids.push({ type: "video", url });
    }

    const rawList =
      Array.isArray(product?.featured_images) &&
      product.featured_images.length > 0
        ? product.featured_images
        : Array.isArray(product?.featured_image)
          ? product.featured_image
          : product?.featured_image
            ? [product.featured_image]
            : [];

    rawList.forEach((entry) => {
      const url = resolveMediaUrl(entry);
      if (!url) return;
      if (isVideoEntry(entry)) {
        if (!vids.some((v) => v.url === url)) {
          vids.push({ type: "video", url });
        }
      } else if (!imgs.some((i) => i.url === url)) {
        imgs.push({ type: "image", url });
      }
    });

    const combined = [...vids, ...imgs];
    return combined.length > 0
      ? combined
      : [{ type: "image", url: "/default-image.webp" }];
  }, [product, customProductImage]);

  const isMultiMedia = mediaList.length > 1;
  const currentMedia = mediaList[activeSlide] || mediaList[0];
  const isCurrentSlideVideo = currentMedia?.type === "video";

  const goToSlide = useCallback((index) => {
    setActiveSlide(index);
    if (sliderRef.current) {
      sliderRef.current.scrollTo({
        left: index * sliderRef.current.clientWidth,
        behavior: "smooth",
      });
    }
  }, []);

  useEffect(() => {
    setActiveSlide(0);
    if (sliderRef.current) {
      sliderRef.current.scrollTo({ left: 0, behavior: "auto" });
    }
  }, [product?._id]);

  // Play active video, pause & reset inactive videos
  useEffect(() => {
    mediaList.forEach((media, idx) => {
      if (media.type !== "video") return;
      const mainVid = videoRefs.current[idx];
      const mirrorVid = mirrorRefs.current[idx];

      if (idx === activeSlide) {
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
    });
  }, [activeSlide, mediaList]);

  // Auto-scroll ONLY when active slide is an IMAGE
  useEffect(() => {
    if (!isMultiMedia || isPaused || isCurrentSlideVideo) return;

    const interval = setInterval(() => {
      const next = (activeSlide + 1) % mediaList.length;
      goToSlide(next);
    }, 2800);

    return () => clearInterval(interval);
  }, [
    isMultiMedia,
    isPaused,
    isCurrentSlideVideo,
    activeSlide,
    mediaList.length,
    goToSlide,
  ]);

  const handleVideoEnded = (idx) => {
    if (idx !== activeSlide) return;

    if (mediaList.length > 1) {
      const next = (idx + 1) % mediaList.length;
      goToSlide(next);
    } else {
      const mainVid = videoRefs.current[idx];
      const mirrorVid = mirrorRefs.current[idx];
      if (mainVid) {
        mainVid.currentTime = 0;
        mainVid.play().catch(() => {});
      }
      if (mirrorVid) {
        mirrorVid.currentTime = 0;
        mirrorVid.play().catch(() => {});
      }
    }
  };

  const handleManualScroll = () => {
    if (!sliderRef.current) return;
    const { scrollLeft, clientWidth } = sliderRef.current;
    if (clientWidth > 0) {
      const index = Math.round(scrollLeft / clientWidth);
      if (index !== activeSlide && index < mediaList.length) {
        setActiveSlide(index);
      }
    }
  };

  return (
    <div
      className="order-decor-media-container"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onTouchStart={() => setIsPaused(true)}
      onTouchEnd={() => setIsPaused(false)}
    >
      <div
        className="order-decor-media-track"
        ref={sliderRef}
        onScroll={handleManualScroll}
      >
        {mediaList.map((media, idx) => (
          <div className="order-decor-media-slide" key={idx}>
            {media.type === "video" ? (
              <div className="order-decor-video-wrap">
                {/* Side empty space blurred mirror background */}
                <video
                  ref={(el) => {
                    mirrorRefs.current[idx] = el;
                  }}
                  src={media.url}
                  className="order-decor-video-mirror"
                  muted
                  playsInline
                  preload="metadata"
                  aria-hidden="true"
                />

                {/* Uncropped full video (contain) */}
                <video
                  ref={(el) => {
                    videoRefs.current[idx] = el;
                  }}
                  src={media.url}
                  className="order-decor-video-contain"
                  muted
                  playsInline
                  preload="metadata"
                  onEnded={() => handleVideoEnded(idx)}
                />
              </div>
            ) : (
              <Image
                src={media.url}
                alt={`${product?.name || "Decoration Product"} - ${idx + 1}`}
                width={600}
                height={600}
                className="order-decor-media-img"
              />
            )}
          </div>
        ))}
      </div>

      {/* Swiper Dots (only when > 1 media item) */}
      {isMultiMedia && (
        <div className="order-decor-media-dots">
          {mediaList.map((_, idx) => (
            <button
              key={idx}
              type="button"
              aria-label={`Slide ${idx + 1}`}
              className={`order-decor-media-dot ${
                activeSlide === idx ? "active" : ""
              }`}
              onClick={() => goToSlide(idx)}
            />
          ))}
        </div>
      )}

      {/* Existing HORA Watermark */}
      <div className="order-decor-media-watermark">
        <Image
          src={logo}
          alt="HORA"
          style={{ width: "50px", height: "55px" }}
          className="hora-watermark-image"
        />
      </div>
    </div>
  );
};

const OrderDetailTab = ({
  orderDetail,
  orderType,
  decorationItems,
  decorationComments,
  addOn,
  themes,
}) => {
  const decorationArray = Array.isArray(decorationItems)
    ? decorationItems
    : [decorationItems];
  const router = useRouter();
  const [tab, setTab] = useState("Menu");
  const [name, setname] = useState();
  const [photographyImage, setPhotographyImage] = useState();
  const [popupMessage, setPopupMessage] = useState(null);
  const [isPopupVisible, setIsPopupVisible] = useState(false);
  const [reviewSubmitted, setReviewSubmitted] = useState(false);
  const [selectedRating, setSelectedRating] = useState(null);
  const [couponCode, setCouponCode] = useState("");

  const comments = orderDetail.decoration_comments
    ? orderDetail.decoration_comments
        .split("\n")
        .map((comment) => comment.trim())
        .filter(Boolean)
    : [];

  const closePopup = () => {
    setIsPopupVisible(false);
  };

  const [orderStatus, setOrderStatus] = useState(orderDetail?.order_status);

  const getItemInclusion = (inclusion) => {
    if (!Array.isArray(inclusion) || inclusion.length === 0) {
      return null;
    }

    const htmlString = inclusion[0];
    const withoutTags = htmlString.replace(/<[^>]*>/g, ""); // Remove HTML tags
    const withoutSpecialChars = withoutTags.replace(/&#[^;]*;/g, " "); // Replace &# sequences with space
    const statements = withoutSpecialChars.split("<div>");
    const inclusionItems = statements.flatMap((statement) =>
      statement.split("-").filter((item) => item.trim() !== ""),
    );
    const inclusionList = inclusionItems.map((item, index) => (
      <div className="info-row" key={index}>
        <div className="info-icon">
          <Image src={checkIcon} alt="Info" className="info-icon-img" />
        </div>
        <div>{item.trim()}</div>
      </div>
    ));
    return (
      <div>
        <div className="fw-semiBold myOrderDetails-heading">Inclusions</div>
        <ul>{inclusionList}</ul>
      </div>
    );
  };
  const handleCancelOrder = async () => {
    setPopupMessage({
      img: cancleOrderIcon,
      title: "Cancel Order",
      body: "Are you sure you Want To cancel this order? This action cannot be undone!",
      button: "Yes ,Cancel Order",
    });
    setIsPopupVisible(true);
    // const confirmCancel = window.confirm("Do you want to cancel the order?");

    // if (confirmCancel) {
    //   await cancelOrder();
    // } else {
    //   console.log("Order cancellation aborted.");
    // }
  };

  const primaryButtonAction = async () => {
    await cancelOrder();
  };

  const cancelOrder = async () => {
    try {
      const token = safeGetItem("token");

      const response = await fetchWithError(BASE_URL + ORDER_CANCEL, {
        method: "POST",
        headers: {
          Accept: "application/json, text/plain, /",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          _id: orderDetail?._id,
          Authorisation: token,
        }),
      });

      if (response.ok) {
        // Handle success response
        alert("Order cancelled successfully");
        router.push("/orderlist");
      } else {
        // Handle error response
        alert("Failed to cancel the order. Please try again.");
      }
    } catch (error) {
      console.log("cancelOrder error", error);
    }
  };
  const contactUsRedirection = async () => {
    try {
      openWhatsapp(
        getWhatsappMessage("refund", orderStatus, orderDetail?.order_id),
      );
    } catch (error) {
      console.log("contactUsRedirection error", error);
    }
  };

  const cancelcontactUsRedirection = async () => {
    try {
      openWhatsapp(
        getWhatsappMessage("support", orderStatus, orderDetail?.order_id),
      );
    } catch (error) {
      console.log("cancelcontactUsRedirection error", error);
    }
  };
  const fetchAndMatchItems = async (orderDetail) => {
    try {
      const { items } = orderDetail;
      console.log(items, "orderedItems");

      if (!items || items.length === 0) {
        return;
      }

      for (const itemId of items) {
        const url = `${BASE_URL}${GET_PHOTOGRAPHY_BY_TAG}`;

        try {
          const response = await axiosApi.get(url);
          const apiData = response.data;

          if (apiData && apiData.data && apiData.data.length > 0) {
            const responseData = apiData.data[0];

            if (responseData._id === itemId) {
              console.log(`Match found for ID ${itemId}:`, responseData.name);
              setname(responseData.name);
              setPhotographyImage(responseData.featured_image);
            }
          }
        } catch (axiosError) {
          console.error(
            `Error fetching data for ID ${itemId}:`,
            axiosError.message,
          );
        }
      }
    } catch (error) {
      console.error("Error in fetchAndMatchItems:", error);
    }
  };

  fetchAndMatchItems(orderDetail);

  const cancellationPolicy = [
    `If the order is beyond 48 Hours: You are eligible for a 100% refund of the advance payment.`,
    `If the order is cancelled more than 24 hours before the scheduled delivery: You will not receive a refund of the advance payment.`,
    `If the order is cancelled within 24 hours: The full advance amount will be non-refundable, and 100% of the payment for ${orderType === 8 ? "Photography" : "Decoration"} has to be paid by the customer.`,
  ];

  const infoList = [
    "Our Supply Team will contact you 1 day prior to your order date to confirm all details and customizations, ensuring smooth communication and flawless execution.",
    "The scheduled time slots for decoration cannot be changed on the day of order fulfillment.",
    "A power socket near the decoration area is required. If unavailable, please arrange for appropriate extensions in advance.",
    "Any rented items used for decoration will be collected within 24 hours of order completion. Please ensure accessibility for timely pickup. 🚚",
  ];
  const foodDeliveryInclusionItems = [
    "Food Delivery at Door-Step",
    "Free Delivery",
    "Hygienically Packed boxes",
    "Freshly Cooked Food",
    "Quality Disposable set of Plates & Spoons & Forks",
    "Water bottles (small bottles equal to number of people)",
  ];
  const cateringInclusionItems = [
    "Well Groomed Waiters (2 Nos)",
    "Bone-china Crockery & Quality disposal for loose items.",
    "Transport (to & fro)",
    "Dustbin with Garbage bag",
    "Head Mask for waiters & chefs",
    "Tandoor/Other cooking Utensiles",
    "Chafing Dish",
    "Cocktail Napkins",
    "2 Chef",
    "Water Can (Bisleri)(20 litres)",
    "Hand gloves",
  ];
  const chefInclusionItems = [
    "Professional Chef For Select Dishes",
    "Fresh Cooking at your Location",
    "Chef service available for up to 5 hours after arrival ",
    "All dishes prepared as per selected menu",
    "Hygiene & quality maintained throughout the service",
  ];
  const foodDeliveryPolicy = [
    "If the order is not assigned to the kitchen: You are eligible for a 100% refund of the advance payment.",
    "If the order is cancelled more than 24 hours before the scheduled delivery: You will receive a 50% refund of the advance payment.",
    "If the order is cancelled within 24 hours of the scheduled delivery: The full advance amount will be non-refundable, and 100% of the payment is required.",
  ];
  const chefPolicy = [
    "Till the order is not assign to the service provider , 100% of the amount will be refunded, othewise 50%of the advance will be deducted as a cancellation charges to componsate the service provider.",
    "The order cannot be edited after paying the advance customers can cancel the order and replace it with a new order with the required changes.",
  ];

  useEffect(() => {
    if (orderDetail?.userReviewRatingArray?.length > 0) {
      setReviewSubmitted(true);

      const rating = orderDetail.userReviewRatingArray[0];

      if (rating === "1-6") setSelectedRating("low");
      if (rating === "7-8") setSelectedRating("mid");
      if (rating === "9-10") setSelectedRating("high");

      setCouponCode(orderDetail?.couponCode);
    }
  }, [orderDetail]);

  const showRating = [3, 4, 6].includes(orderDetail?.order_status);
  return (
    <>
      {/* <div className="chef-details">
        <img src="chef-image.jpg" alt="Chef" className="chef-image" />
        <div className="chef-info">
          <h3>Rahul Kumar Gupta</h3>
          <p>⭐⭐⭐⭐</p>
          <button className="rate-us-button">Rate Us</button>
        </div>
      </div> */}

      {parseInt(orderType) === 2 ? (
        <div className="myOrder-decDetails">
          <div className="myOrder-decDetailsLeft">
            <div>
              <Image
                src={inviteGuest}
                style={{ width: "100%", height: "auto" }}
                width={300}
                height={300}
              />
            </div>
          </div>
          <div className="myOrder-decDetailsRight">
            <div className="fw-semiBold myOrderDetails-heading">
              Chef For Party
            </div>
            <div className="fw-semiBold myOrderDetails-heading">Inclusions</div>
            {chefInclusionItems.map((item, index) => (
              <div className="info-row" key={index}>
                <div className="info-icon">
                  <Image src={checkIcon} alt="Info" className="info-icon-img" />
                </div>
                <div>{item}</div>
              </div>
            ))}
            <div className="fw-semiBold myOrderDetails-heading">
              Required Procurement
            </div>

            <div className="tabs">
              <button
                className={`${tab === "Menu" ? "tab active" : "tab"}`}
                onClick={() => setTab("Menu")}
              >
                Menu
              </button>
              <button
                className={`${tab === "Appliances" ? "tab active" : "tab"}`}
                onClick={() => setTab("Appliances")}
              >
                Appliances
              </button>
              <button
                className={`${tab === "Ingredients" ? "tab active" : "tab"}`}
                onClick={() => setTab("Ingredients")}
              >
                Ingredients
              </button>
            </div>
            <div className="myTab-container">
              {tab === "Menu" && (
                <OrderDetailsMenu
                  orderDetail={orderDetail}
                  orderType={orderType}
                />
              )}
              {tab === "Appliances" && (
                <OrderDetailsAppliances
                  orderDetail={orderDetail}
                  orderType={orderType}
                />
              )}
              {tab === "Ingredients" && (
                <OrderDetailsIngre
                  orderDetail={orderDetail}
                  orderType={orderType}
                />
              )}
            </div>
            <div className="fw-semiBold myOrderDetails-heading">
              Additional Comments
            </div>
            {orderDetail.comments ? (
              <div className="info-row">
                <div className="info-icon">
                  <Image src={checkIcon} alt="Info" className="info-icon-img" />
                </div>

                <div className="info-text">{orderDetail.comments}</div>
              </div>
            ) : (
              "NA"
            )}

            <div className="fw-semiBold myOrderDetails-heading">
              Price Details
            </div>

            <div style={{ fontSize: "14px", color: "#97538C" }}>
              {/* <div className="myOrder-amountList">
                <div className="myOrder-labelStyle">Original Price :</div>
                <div>₹ {orderDetail?.total_amount || 0}</div>
              </div>

              <div className="myOrder-amountList">
                <div className="myOrder-labelStyle">Discount :</div>
                <div style={{ color: "#F7941D" }}>₹ {orderDetail?.discount || 0} OFF</div>
              </div> */}

              <div className="myOrder-amountList">
                <div className="myOrder-labelStyle">Final Amount :</div>
                <div>₹ {orderDetail?.payable_amount || 0}</div>
              </div>

              <div className="myOrder-amountList">
                <div className="myOrder-labelStyle">Advance Amount :</div>
                <div>₹ {orderDetail?.advance_amount || 0}</div>
              </div>

              <div className="myOrder-amountList">
                <div className="myOrder-labelStyle">Balance Amount :</div>
                <div>₹ {orderDetail?.balance_amount || 0}</div>
              </div>
            </div>

            <div className="fw-semiBold myOrderDetails-heading">
              Venue Details
            </div>

            <div style={{ fontSize: "13.17px" }}>
              <div style={{ marginBottom: "8px" }}>
                <span className="fw-semiBold">Address :</span>
                <span> {`${orderDetail?.addressId?.address1 || "NA"}`}</span>
              </div>
              <div style={{ marginBottom: "8px" }}>
                <span className="fw-semiBold">City :</span>
                <span> {orderDetail?.addressId?.city || "N/A"}</span>
              </div>
              <div style={{ marginBottom: "8px" }}>
                <span className="fw-semiBold">Pin Code :</span>
                <span> {orderDetail?.order_pincode || "N/A"}</span>
              </div>
              <div style={{ marginBottom: "8px" }}>
                <span className="fw-semiBold">Google Map Location :</span>
                <a
                  href={orderDetail?.addressId?.address2}
                  className="myordergoogle-location"
                  target="_blank"
                  rel="noopener"
                >
                  {" "}
                  {orderDetail?.addressId?.address2}
                </a>
              </div>
            </div>

            <div className="fw-semiBold myOrderDetails-heading ">
              Points For Considerations :
            </div>

            <div>
              {infoList.map((text, index) => (
                <div key={index} className="info-row">
                  <div className="info-icon">
                    <Image
                      src={checkIcon}
                      alt="Info"
                      className="info-icon-img"
                    />
                  </div>
                  <div>{text}</div>
                </div>
              ))}
            </div>

            {/* Cancellation and Order Change Policy */}
            <div className="cancellation-policy border-0">
              <div style={{ display: "flex", alignItems: "center" }}>
                <span>
                  <Image
                    src={cancellation}
                    alt="cancellation"
                    style={{ height: 15, width: 13, marginRight: "4px" }}
                  />
                </span>
                <p
                  style={{
                    fontSize: "13.54px",
                    color: "#4C494A",
                    margin: "0px",
                  }}
                >
                  Cancellation and Order Change Policy
                </p>
              </div>

              {chefPolicy.map((policy, index) => (
                <p
                  key={index}
                  style={{ fontSize: "11.6px", color: "#9D60B3" }}
                  className="m-1"
                >
                  {index + 1}. {policy}
                </p>
              ))}
            </div>
          </div>
        </div>
      ) : orderType === 6 ? (
        <div className="myOrder-decDetails">
          <div className="myOrder-decDetailsLeft">
            <div>
              <Image
                src={inviteGuest}
                style={{ width: "100%", height: "auto" }}
                width={300}
                height={300}
              />
            </div>
          </div>
          <div className="myOrder-decDetailsRight">
            <div className="fw-semiBold myOrderDetails-heading">
              Bulk Food Delivery
            </div>
            <div className="fw-semiBold myOrderDetails-heading">Inclusions</div>
            {foodDeliveryInclusionItems.map((item, index) => (
              <div className="info-row" key={index}>
                <div className="info-icon">
                  <Image src={checkIcon} alt="Info" className="info-icon-img" />
                </div>
                <div>{item}</div>
              </div>
            ))}
            <div className="fw-semiBold myOrderDetails-heading">Menu</div>
            <OrderDetailsMenu orderDetail={orderDetail} orderType={orderType} />
            <div className="fw-semiBold myOrderDetails-heading">
              Price Details
            </div>

            <div style={{ fontSize: "14px", color: "#97538C" }}>
              {/* <div className="myOrder-amountList">
                <div className="myOrder-labelStyle">Original Price :</div>
                <div>₹ {orderDetail?.total_amount || 0}</div>
              </div>

              <div className="myOrder-amountList">
                <div className="myOrder-labelStyle">Discount :</div>
                <div style={{ color: "#F7941D" }}>₹ {orderDetail?.discount || 0} OFF</div>
              </div> */}

              <div className="myOrder-amountList">
                <div className="myOrder-labelStyle">Final Amount :</div>
                <div>₹ {orderDetail?.payable_amount || 0}</div>
              </div>

              <div className="myOrder-amountList">
                <div className="myOrder-labelStyle">Advance Amount :</div>
                <div>₹ {orderDetail?.advance_amount || 0}</div>
              </div>

              <div className="myOrder-amountList">
                <div className="myOrder-labelStyle">Balance Amount :</div>
                <div>₹ {orderDetail?.balance_amount || 0}</div>
              </div>
            </div>

            <div className="fw-semiBold myOrderDetails-heading">
              Venue Details
            </div>

            <div style={{ fontSize: "13.17px" }}>
              <div style={{ marginBottom: "8px" }}>
                <span className="fw-semiBold">Address :</span>
                <span> {`${orderDetail?.addressId?.address1 || "NA"}`}</span>
              </div>
              <div style={{ marginBottom: "8px" }}>
                <span className="fw-semiBold">City :</span>
                <span> {orderDetail?.addressId?.city || "N/A"}</span>
              </div>
              <div style={{ marginBottom: "8px" }}>
                <span className="fw-semiBold">Pin Code :</span>
                <span> {orderDetail?.order_pincode || "N/A"}</span>
              </div>
              <div style={{ marginBottom: "8px" }}>
                <span className="fw-semiBold">Google Map Location :</span>
                <a
                  href={orderDetail?.addressId?.address2}
                  className="myordergoogle-location"
                  target="_blank"
                  rel="noopener"
                >
                  {" "}
                  {orderDetail?.addressId?.address2}
                </a>
              </div>
            </div>

            <div className="fw-semiBold myOrderDetails-heading ">
              Points For Considerations :
            </div>

            <div>
              {infoList.map((text, index) => (
                <div key={index} className="info-row">
                  <div className="info-icon">
                    <Image
                      src={checkIcon}
                      alt="Info"
                      className="info-icon-img"
                    />
                  </div>
                  <div>{text}</div>
                </div>
              ))}
            </div>

            {/* Cancellation and Order Change Policy */}
            <div className="  cancellation-policy border-0">
              <div style={{ display: "flex", alignItems: "center" }}>
                <span>
                  <Image
                    src={cancellation}
                    alt="cancellation"
                    style={{ height: 15, width: 13, marginRight: "4px" }}
                  />
                </span>
                <p
                  style={{
                    fontSize: "13.54px",
                    color: "#4C494A",
                    margin: "0px",
                  }}
                >
                  Cancellation and Order Change Policy
                </p>
              </div>

              {foodDeliveryPolicy.map((policy, index) => (
                <p
                  key={index}
                  style={{ fontSize: "11.6px", color: "#9D60B3" }}
                  className="m-1"
                >
                  {index + 1}. {policy}
                </p>
              ))}
            </div>
          </div>
        </div>
      ) : orderType === 7 ? (
        <div className="myOrder-decDetails">
          <div className="myOrder-decDetailsLeft">
            <div>
              <Image
                src={inviteGuest}
                style={{ width: "100%", height: "auto" }}
                width={300}
                height={300}
              />
            </div>
          </div>
          <div className="myOrder-decDetailsRight">
            <div className="fw-semiBold myOrderDetails-heading">
              Live Catering
            </div>
            <div className="fw-semiBold myOrderDetails-heading">Inclusions</div>
            {cateringInclusionItems.map((item, index) => (
              <div className="info-row" key={index}>
                <div className="info-icon">
                  <Image src={checkIcon} alt="Info" className="info-icon-img" />
                </div>
                <div>{item}</div>
              </div>
            ))}
            <div className="fw-semiBold myOrderDetails-heading">Menu</div>
            <OrderDetailsMenu orderDetail={orderDetail} orderType={orderType} />
            {/* Additional Comments */}
            <div>
              <div className="fw-semiBold myOrderDetails-heading">
                Additional Comments
              </div>
              {orderDetail.comments ? (
                <div className="info-row">
                  <div className="info-icon">
                    <Image
                      src={checkIcon}
                      alt="Info"
                      style={{ height: 13, width: 13, marginRight: "5px" }}
                    />
                  </div>
                  <div className="info-text">{orderDetail.comments}</div>
                </div>
              ) : (
                "NA"
              )}
            </div>
            <div className="fw-semiBold myOrderDetails-heading">
              Price Details
            </div>

            <div style={{ fontSize: "14px", color: "#97538C" }}>
              {/* <div className="myOrder-amountList">
                      <div className="myOrder-labelStyle">Original Price :</div>
                      <div>₹ {orderDetail?.total_amount || 0}</div>
                    </div>

                    <div className="myOrder-amountList">
                      <div className="myOrder-labelStyle">Discount :</div>
                      <div style={{ color: "#F7941D" }}>₹ {orderDetail?.discount || 0} OFF</div>
                    </div> */}

              <div className="myOrder-amountList">
                <div className="myOrder-labelStyle">Final Amount :</div>
                <div>₹ {orderDetail?.payable_amount || 0}</div>
              </div>

              <div className="myOrder-amountList">
                <div className="myOrder-labelStyle">Advance Amount :</div>
                <div>₹ {orderDetail?.advance_amount || 0}</div>
              </div>

              <div className="myOrder-amountList">
                <div className="myOrder-labelStyle">Balance Amount :</div>
                <div>₹ {orderDetail?.balance_amount || 0}</div>
              </div>
            </div>
            <div className="fw-semiBold myOrderDetails-heading">
              Venue Details
            </div>

            <div style={{ fontSize: "13.17px" }}>
              <div style={{ marginBottom: "8px" }}>
                <span className="fw-semiBold">Address :</span>
                <span> {orderDetail?.addressId?.address1 || "NA"}</span>
              </div>
              <div style={{ marginBottom: "8px" }}>
                <span className="fw-semiBold">City :</span>
                <span> {orderDetail?.addressId?.city || "NA"}</span>
              </div>
              <div style={{ marginBottom: "8px" }}>
                <span className="fw-semiBold">Pin Code :</span>
                <span> {orderDetail?.order_pincode || "NA"}</span>
              </div>
              <div style={{ marginBottom: "8px" }}>
                <span className="fw-semiBold">Google Map Location :</span>
                <a
                  href={orderDetail?.addressId?.address2}
                  className="myordergoogle-location"
                  target="_blank"
                  rel="noopener"
                >
                  {" "}
                  {orderDetail?.addressId?.address2}
                </a>
              </div>
            </div>

            <div className="fw-semiBold myOrderDetails-heading ">
              Points For Considerations :
            </div>

            <div>
              {infoList.map((text, index) => (
                <div key={index} className="info-row">
                  <div className="info-icon">
                    <Image
                      src={checkIcon}
                      alt="Info"
                      className="info-icon-img"
                    />
                  </div>
                  <div>{text}</div>
                </div>
              ))}
            </div>

            {/* Cancellation and Order Change Policy */}
            <div className="cancellation-policy border-0">
              <div style={{ display: "flex", alignItems: "center" }}>
                <span>
                  <Image
                    src={cancellation}
                    alt="cancellation"
                    style={{ height: 15, width: 13, marginRight: "4px" }}
                  />
                </span>
                <p
                  style={{
                    fontSize: "13.54px",
                    color: "#4C494A",
                    margin: "0px",
                  }}
                >
                  Cancellation and Order Change Policy
                </p>
              </div>

              {foodDeliveryPolicy.map((policy, index) => (
                <p
                  key={index}
                  style={{ fontSize: "11.6px", color: "#9D60B3" }}
                  className="m-1"
                >
                  {index + 1}. {policy}
                </p>
              ))}
            </div>
            {/* <div class="live-catering-title">Exclusion:</div>
            <ul class="live-catering-exclusions">
              <li>
                ❌ Buffet table/kitchen table is in client scope (can be
                provided at additional cost)
              </li>
            </ul> */}
          </div>
        </div>
      ) : orderType === 1 ? (
        <div className="decoration-container orderdetails">
          {showRating &&
            (!reviewSubmitted ? (
              <Ratingsection
                orderId={orderDetail?.order_id}
                onSubmitSuccess={() => setReviewSubmitted(true)}
                setSelectedRating={setSelectedRating}
                setCouponCode={setCouponCode}
              />
            ) : (
              <CouponPopup
                selectedRating={selectedRating}
                couponCode={couponCode}
              />
            ))}
          {decorationArray?.map((product, index) => {
            return (
              <div className="myOrder-decDetails">
               <div className="myOrder-decDetailsLeft">
                  <OrderDecorationMedia
                    product={product}
                    customProductImage={orderDetail?.customProductImage}
                  />
                </div>

                <div className="myOrder-decDetailsRight">
                  <h1>{product.name}</h1>
                  {product.inclusion && product.inclusion.length > 0 && (
                    <div style={{ marginBottom: "12px" }}>
                      {getItemInclusion(product.inclusion)}
                    </div>
                  )}

                  {orderDetail.customInclusion?.length > 0 && (
                    <div style={{ marginBottom: "12px" }}>
                      <div>
                        {orderDetail.customInclusion.map((item, index) => (
                          <div key={index} className="info-row">
                            <div className="info-icon">
                              <Image
                                src={checkIcon}
                                alt="Info"
                                className="info-icon-img"
                              />
                            </div>

                            <div>{item}</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div style={{ marginBottom: "12px" }}>
                    <div className="fw-semiBold myOrderDetails-heading">
                      Add-Ons
                    </div>
                    {addOn.length > 0 ? (
                      <div>
                        {addOn.map((item, index) => (
                          <div key={index} className="info-row">
                            <div className="info-icon">
                              <Image
                                src={checkIcon}
                                alt="Info"
                                className="info-icon-img"
                              />
                            </div>

                            <div>
                              {/* {item.name || "NA"} =  ₹{item.price || "NA"} x 1 = ₹{item.price || "NA"} */}
                              {(() => {
                                const rawTitle = item?.name || item?.title;
                                ("N/A");

                                const quantityMatch =
                                  rawTitle?.match(/Quantity\s*(\d+)/i);
                                const extractedQuantity = quantityMatch
                                  ? Number(quantityMatch[1])
                                  : null;

                                const cleanedTitle = rawTitle
                                  ?.replace(/\s*-\s*Quantity\s*\d+/i, "")
                                  .trim();

                                const quantity =
                                  extractedQuantity ||
                                  Number(item?.quantity) ||
                                  1;

                                const price = Number(item?.price || 0);

                                const total = item?.totalPrice
                                  ? Number(item.totalPrice)
                                  : price * quantity;

                                return (
                                  <>
                                    {cleanedTitle} = ₹{price} x {quantity} = ₹
                                    {total}
                                  </>
                                );
                              })()}
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      "NA"
                    )}
                  </div>

                  {/* Additional Comments */}
                  <div>
                    <div className="fw-semiBold myOrderDetails-heading">
                      Additional Comments
                    </div>
                    {decorationComments && (
                      <div>
                        {decorationComments
                          .split("\n")
                          .map((comment, index) => (
                            <div key={index} className="info-row">
                              <div className="info-icon">
                                <Image
                                  src={checkIcon}
                                  alt="Info"
                                  className="info-icon-img"
                                />
                              </div>

                              <div className="info-text">{comment}</div>
                            </div>
                          ))}
                      </div>
                    )}
                  </div>

                  <div className="fw-semiBold myOrderDetails-heading">
                    Price Details
                  </div>

                  <div style={{ fontSize: "14px", color: "#97538C" }}>
                    {/* <div className="myOrder-amountList">
                      <div className="myOrder-labelStyle">Original Price :</div>
                      <div>₹ {orderDetail?.total_amount || 0}</div>
                    </div>

                    <div className="myOrder-amountList">
                      <div className="myOrder-labelStyle">Discount :</div>
                      <div style={{ color: "#F7941D" }}>₹ {orderDetail?.discount || 0} OFF</div>
                    </div> */}

                    <div className="myOrder-amountList">
                      <div className="myOrder-labelStyle">Final Amount :</div>
                      <div>₹ {orderDetail?.payable_amount || 0}</div>
                    </div>

                    <div className="myOrder-amountList">
                      <div className="myOrder-labelStyle">Advance Amount :</div>
                      <div>₹ {orderDetail?.advance_amount || 0}</div>
                    </div>

                    <div className="myOrder-amountList">
                      <div className="myOrder-labelStyle">Balance Amount :</div>
                      <div>₹ {orderDetail?.balance_amount || 0}</div>
                    </div>
                  </div>
                  <div className="fw-semiBold myOrderDetails-heading">
                    Venue Details
                  </div>

                  <div style={{ fontSize: "13.17px" }}>
                    <div style={{ marginBottom: "8px" }}>
                      <span className="fw-semiBold">Address :</span>
                      <span> {orderDetail?.addressId?.address1 || "NA"}</span>
                    </div>
                    <div style={{ marginBottom: "8px" }}>
                      <span className="fw-semiBold">City :</span>
                      <span> {orderDetail?.addressId?.city || "NA"}</span>
                    </div>
                    <div style={{ marginBottom: "8px" }}>
                      <span className="fw-semiBold">Pin Code :</span>
                      <span> {orderDetail?.order_pincode || "NA"}</span>
                    </div>
                    <div style={{ marginBottom: "8px" }}>
                      <span className="fw-semiBold">Google Map Location :</span>
                      <a
                        href={orderDetail?.addressId?.address2}
                        className="myordergoogle-location"
                        target="_blank"
                        rel="noopener"
                      >
                        {" "}
                        {orderDetail?.addressId?.address2}
                      </a>
                    </div>
                  </div>

                  <div className="fw-semiBold myOrderDetails-heading ">
                    Points For Considerations :
                  </div>

                  <div>
                    {infoList.map((text, index) => (
                      <div key={index} className="info-row">
                        <div className="info-icon">
                          <Image
                            src={checkIcon}
                            alt="Info"
                            className="info-icon-img"
                          />
                        </div>
                        <div>{text}</div>
                      </div>
                    ))}
                  </div>

                  {/* Cancellation and Order Change Policy */}
                  <div className="  cancellation-policy border-0">
                    <div style={{ display: "flex", alignItems: "center" }}>
                      <span>
                        <Image
                          src={cancellation}
                          alt="cancellation"
                          style={{ height: 15, width: 13, marginRight: "4px" }}
                        />
                      </span>
                      <p
                        style={{
                          fontSize: "13.54px",
                          color: "#4C494A",
                          margin: "0px",
                        }}
                      >
                        Cancellation and Order Change Policy
                      </p>
                    </div>

                    {cancellationPolicy.map((policy, index) => (
                      <p
                        key={index}
                        style={{ fontSize: "11.6px", color: "#9D60B3" }}
                        className="m-1"
                      >
                        {index + 1}. {policy}
                      </p>
                    ))}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : orderType === 8 ? (
        <div className="decoration-container">
          {(orderDetail?.orderDriveLink || orderDetail?.orderWebLink) && (
            <PhotographyShareBanner
              googleDriveUrl={orderDetail.orderDriveLink}
              eventCapsuleUrl={orderDetail.orderWebLink}
              daysLeft={3}
            />
          )}
          {showRating &&
            (!reviewSubmitted ? (
              <Ratingsection
                orderId={orderDetail?.order_id}
                onSubmitSuccess={() => setReviewSubmitted(true)}
                setSelectedRating={setSelectedRating}
                setCouponCode={setCouponCode}
              />
            ) : (
              <CouponPopup
                selectedRating={selectedRating}
                couponCode={couponCode}
              />
            ))}
          <div className="decDetails">
            {(() => {
              const photography = orderDetail?.items?.[0]?.photography;

              return (
                <div className="myOrder-decDetailsRight">
                  {/* ================= PRODUCT NAME ================= */}
                  <h1 className="mb-2">
                    {photography?.name || "Photography Service"}
                  </h1>

                  {/* ================= INCLUSIONS ================= */}
                  {photography?.inclusion?.length > 0 && (
                    <>
                      <div className="fw-semiBold myOrderDetails-heading">
                        Inclusions
                      </div>

                      <div
                        className="photography-inclusions"
                        dangerouslySetInnerHTML={{
                          __html: photography.inclusion.join(""),
                        }}
                      />
                    </>
                  )}

                  {/* ================= ADD ONS ================= */}
                  <div className="fw-semiBold myOrderDetails-heading">
                    Add-ons
                  </div>

                  {orderDetail?.add_on?.length > 0 ? (
                    orderDetail.add_on.map((item, index) => (
                      <div key={index} className="info-row">
                        <Image
                          src={checkIcon}
                          alt=""
                          width={13}
                          height={13}
                          style={{ marginRight: 8 }}
                        />
                        <div>
                          {item?.title || "NA"} = ₹{item?.price} x{" "}
                          {item?.quantity} = ₹
                          {item?.totalPrice ||
                            item?.price * item?.quantity ||
                            "N/A"}
                        </div>
                      </div>
                    ))
                  ) : (
                    <div style={{ fontSize: 13 }}>NA</div>
                  )}
                  {/* ================= THEMES ================= */}
                  {orderDetail?.themes?.length > 0 && (
                    <>
                      <div className="fw-semiBold myOrderDetails-heading">
                        Themes
                      </div>
                      {orderDetail.themes.map((item, index) => {
                        const fileName =
                          item?.image ||
                          item?.featured_image ||
                          item?.icon ||
                          "";
                        const imgUrl = !fileName
                          ? "/default-image.webp"
                          : fileName.startsWith("http")
                            ? fileName
                            : `https://horaservices.com/api/uploads/compressed_webp/${fileName.split(".")[0]}.webp`;

                        return (
                          <div
                            key={index}
                            className="info-row"
                            style={{ alignItems: "center" }}
                          >
                            <Image
                              src={imgUrl}
                              alt={item?.title || "Theme"}
                              width={28}
                              height={28}
                              style={{
                                borderRadius: "4px",
                                objectFit: "cover",
                                marginRight: 8,
                              }}
                            />
                            <div>{item?.title || item?.name || "NA"}</div>
                          </div>
                        );
                      })}
                    </>
                  )}
                  {/* ================= ADDITIONAL COMMENTS ================= */}
                  <div className="fw-semiBold myOrderDetails-heading">
                    Additional Comments
                  </div>

                  {orderDetail.decoration_comments && (
                    <div>
                      {orderDetail.decoration_comments
                        .split("\n")
                        .map((comment, index) => (
                          <div key={index} className="info-row">
                            <div className="info-icon">
                              <Image
                                src={checkIcon}
                                alt="Info"
                                width={13}
                                height={13}
                                style={{ marginRight: 8 }}
                              />
                            </div>

                            <div className="info-text">{comment}</div>
                          </div>
                        ))}
                    </div>
                  )}

                  {/* ================= PRICE DETAILS ================= */}
                  <div className="fw-semiBold myOrderDetails-heading">
                    Price Details
                  </div>

                  <div style={{ fontSize: 14, color: "#97538C" }}>
                    <div className="myOrder-amountList">
                      <div>Final Amount :</div>
                      <div>₹ {orderDetail?.total_amount || 0}</div>
                    </div>

                    <div className="myOrder-amountList">
                      <div>Advance Amount :</div>
                      <div>₹ {orderDetail?.advance_amount || 0}</div>
                    </div>

                    <div className="myOrder-amountList">
                      <div>Balance Amount :</div>
                      <div>₹ {orderDetail?.balance_amount || 0}</div>
                    </div>
                  </div>

                  {/* ================= DURATION ================= */}
                  {photography?.duration && (
                    <>
                      <div className="fw-semiBold myOrderDetails-heading">
                        Duration
                      </div>
                      <div style={{ fontSize: 13 }}>{photography.duration}</div>
                    </>
                  )}

                  {/* ================= VENUE DETAILS ================= */}
                  <div className="fw-semiBold myOrderDetails-heading">
                    Venue Details
                  </div>

                  <div style={{ fontSize: 13 }}>
                    <div className="mb-2">
                      <strong>Address :</strong>{" "}
                      {orderDetail?.addressId?.address1 || "NA"}
                    </div>

                    <div className="mb-2">
                      <strong>City :</strong>{" "}
                      {orderDetail?.addressId?.city || "NA"}
                    </div>

                    <div className="mb-2">
                      <strong>Pin Code :</strong>{" "}
                      {orderDetail?.order_pincode || "NA"}
                    </div>

                    {orderDetail?.addressId?.address2 && (
                      <div className="mb-2">
                        <strong>Google Map :</strong>{" "}
                        <a
                          href={orderDetail.addressId.address2}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="myordergoogle-location"
                        >
                          View Location
                        </a>
                      </div>
                    )}
                  </div>

                  {/* ================= CANCELLATION POLICY ================= */}
                  {cancellationPolicy?.length > 0 && (
                    <div className="mt-3 cancellation-policy">
                      <div className="d-flex align-items-center mb-1">
                        <Image
                          src={cancellation}
                          alt="cancellation"
                          width={14}
                          height={14}
                          style={{ marginRight: "6" }}
                        />
                        <span style={{ fontSize: "13" }}>
                          Cancellation and Order Change Policy
                        </span>
                      </div>

                      {cancellationPolicy.map((policy, index) => (
                        <p
                          key={index}
                          style={{ fontSize: "11.5", color: "#9D60B3" }}
                          className="m-0"
                        >
                          {index + 1}. {policy}
                        </p>
                      ))}
                    </div>
                  )}
                </div>
              );
            })()}
          </div>
        </div>
      ) : null}

      {/* <div className="rate-us-footer">
        <button className="rate-us-button">Rate Us</button>
      </div> */}
      {/* bottom buttons */}
      <div style={{ padding: "8px" }}>
        {(orderStatus === 0 || orderStatus === 1 || orderStatus === 2) && (
          <div className="order-btn-row">
            {/* CONTACT SUPPORT */}
            <button
              className="contact-support-btn"
              onClick={cancelcontactUsRedirection}
            >
              CONTACT SUPPORT
            </button>

            {/* CANCEL ORDER */}
            <button className="cancel-order-btn" onClick={handleCancelOrder}>
              CANCEL ORDER
            </button>
          </div>
        )}

        {orderStatus === 4 ? (
          <div className="order-btn-row">
            <button
              className="contact-support-btn"
              onClick={cancelcontactUsRedirection}
            >
              CONTACT SUPPORT
            </button>

            <button className="cancel-order-btn" onClick={contactUsRedirection}>
              INITIATE REFUND
            </button>
          </div>
        ) : null}
      </div>
      {isPopupVisible && (
        <Popup
          style={{ backgroundColor: "rgba(0, 0, 0, 0.1)" }}
          onClose={closePopup}
          popupMessage={popupMessage}
          primaryButtonAction={primaryButtonAction}
        />
      )}
    </>
  );
};

export default OrderDetailTab;
