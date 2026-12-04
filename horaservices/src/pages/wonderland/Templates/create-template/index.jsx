"use client";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, useCallback } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { BASE_URL, BG_REMOVER_URL, GET_TEMPLATES_BY_ID, TEMPLATE_ASSESTS_URL_BASE } from "@/utils/apiconstants";
import "./DynamicTemplateRenderer.css";
import { dateFormatter, splitDateParts } from "../../../../utils/dateTimeFormatters";
import DefaultImageBgCircle from "../../../../../public/assets/templates/DefaultImageBgCircle.png";
import CalendarModal from "@/components/wonderland/create-invite/CalendarModal";
import TimeModal from "@/components/wonderland/create-invite/TimeModal";
import CustomButton from "@/components/wonderland/common/CustomButton";
import TemplatecardSkeleton from "@/components/wonderland/TemplateSkeleton/templatecardSkeleton";
import { applyCase } from "@/components/wonderland/fontsizeformat";
import { captureElementAsImage } from "@/utils/captureElementAsImage";
import { useHeroImageTransform } from "@/hooks/useHeroImageTransform";
import ErrorPopup from "@/components/common/ErrorPopup";
import { getCurrentTimeAMPM, formatToAMPM } from "@/utils/timeFormatters";
import { saveTemplate } from "@/utils/indexedDB";

import AlertIcon from "@/assets/wonderland/AlertIcon.svg";
import { fetchWithError } from "@/utils/fetchWithError";
import axiosApi from "@/utils/axiosApi";
import { safeGetItem } from "@/utils/safeStorage";

const TEMPLATE_ASSETS_BASE = TEMPLATE_ASSESTS_URL_BASE;

const nz = (v, f) =>
  v === "" || v === null || v === undefined || !Number.isFinite(Number(v)) ? f : Number(v);

// ─── Image cache ───────────────────────────────────────────────────────────────
const imageCache = new Map();

// Preload the background image so repeat visits are instant.
// NOTE: the cache key is saved only AFTER the image really loaded (see handleBgLoaded),
// so a wrong URL is never remembered.
const prefetched = new Set();
const prefetchBgImage = (url) => {
  if (!url || prefetched.has(url) || typeof window === "undefined") return;
  prefetched.add(url);
  const img = new window.Image();
  img.fetchPriority = "high";
  img.src = url;
  img.decode?.().catch(() => {});
};

// All places the background image might live (same idea as the builder).
// The <img> moves to the next one on error, so a wrong base URL no longer gives a blank template.
const buildBgCandidates = (template, bgImageName) => {
  const base = String(BASE_URL || "").replace(/\/+$/, "");
  const list = [];
  const add = (u) => {
    if (u && typeof u === "string") list.push(u);
  };

  if (bgImageName) add(`${TEMPLATE_ASSETS_BASE}/${bgImageName}`);
  add(template?.backgroundUrl);

  if (bgImageName) {
    const webp = template?.webpUrl;
    if (typeof webp === "string" && /^https?:\/\//.test(webp)) {
      try {
        const { origin } = new URL(webp);
        const dir = webp.slice(0, webp.lastIndexOf("/"));
        add(`${origin}/templates/${bgImageName}`);
        add(`${dir}/${bgImageName}`);
        add(`${origin}/${bgImageName}`);
      } catch {
        /* bad url, ignore */
      }
    }
    add(`${base}/uploads/templates/${bgImageName}`);
    add(`${base}/templates/${bgImageName}`);
    add(`${base}/uploads/${bgImageName}`);
  }

  return [...new Set(list)];
};

const toText = (val) => (val ?? "").toString();

const replaceFirstInText = (html, value, replacement) => {
  if (!value) return html;
  const parts = html.split(/(<[^>]*>)/);
  let inStyle = false;
  let done = false;

  return parts
    .map((part) => {
      if (done) return part;
      if (part.startsWith("<")) {
        if (/^<style[\s>]/i.test(part)) inStyle = true;
        else if (/^<\/style/i.test(part)) inStyle = false;
        return part;
      }
      if (inStyle) return part;
      const index = part.indexOf(value);
      if (index === -1) return part;
      done = true;
      return part.slice(0, index) + replacement + part.slice(index + value.length);
    })
    .join("");
};

const wrapEditable = (html = "", formData = {}) => {
  let rendered = html.replace(
    /<span class="editable"[^>]*>([\s\S]*?)<\/span>/g,
    "$1",
  );

  ["name", "eventType", "name2"].forEach((field) => {
    const value = toText(formData[field]);
    if (!value) return;
    rendered = replaceFirstInText(
      rendered,
      value,
      `<span class="editable" data-field="${field}">${value}</span>`,
    );
  });

  const wrapBlock = (cls, key) =>
    rendered.replace(
      new RegExp(`<div class="${cls}"([^>]*)>([\\s\\S]*?)</div>`, "g"),
      (_m, attrs, content) =>
        `<div class="${cls}"${attrs}>
          <span class="editable" data-field="${key}">${content.trim()}</span>
        </div>`,
    );

  rendered = wrapBlock("address", "address");
  rendered = wrapBlock("date", "date");
  rendered = wrapBlock("time", "time");
  return rendered;
};

const renderTemplate = (templateHtml = "", rawData = {}, formData) => {
  const withConditionals = templateHtml.replace(
    /{{#if (.*?)}}([\s\S]*?){{\/if}}/g,
    (_, key, inner) => {
      const value = rawData[key.trim()];
      if (!value) return "";
      return inner.replace(
        /{{(.*?)}}/g,
        (_, innerKey) => rawData[innerKey.trim()] || "",
      );
    },
  );

  let rendered = withConditionals.replace(/{{(.*?)}}/g, (_, key) => {
    try {
      return (
        key
          .trim()
          .split(".")
          .reduce(
            (acc, part) => (acc && acc[part] !== undefined ? acc[part] : ""),
            rawData,
          ) ?? ""
      );
    } catch {
      return "";
    }
  });

  ["name", "name2", "eventType", "address", "time", "day", "month", "year"].forEach(
    (field) => {
      const value = toText(rawData[field]);
      if (!value) return;
      rendered = replaceFirstInText(
        rendered,
        value,
        `<span class="editable" data-field="${field}">${value}</span>`,
      );
    },
  );

  return wrapEditable(rendered, formData);
};

const setCaretAtEnd = (node) => {
  if (!node || typeof window === "undefined") return;
  const selection = window.getSelection?.();
  if (!selection) return;
  const range = document.createRange();
  range.selectNodeContents(node);
  range.collapse(false);
  selection.removeAllRanges();
  selection.addRange(range);
};

const saveCaretPosition = (el) => {
  const selection = window.getSelection();
  if (!selection || !selection.rangeCount) return 0;
  const range = selection.getRangeAt(0);
  return range.startOffset;
};

const restoreCaretPosition = (el, offset) => {
  try {
    const selection = window.getSelection();
    const range = document.createRange();
    let node = el;
    if (el.childNodes.length > 0) {
      node = [...el.childNodes].find((n) => n.nodeType === Node.TEXT_NODE) || el;
    }
    const textLength = node.textContent?.length ?? 0;
    const safeOffset = Math.min(offset, textLength);
    range.setStart(node, safeOffset);
    range.collapse(true);
    selection.removeAllRanges();
    selection.addRange(range);
  } catch (err) {
    console.warn("restoreCaretPosition failed on device:", err);
  }
};

const bakeObjectFit = async (container) => {
  const restores = [];
  const images = [...container.querySelectorAll("img.template-image")];

  for (const img of images) {
    try {
      const nw = img.naturalWidth;
      const nh = img.naturalHeight;
      const bw = img.clientWidth;
      const bh = img.clientHeight;
      if (!nw || !nh || !bw || !bh) continue;

      const ratio = Math.max(bw / nw, bh / nh);
      const sw = bw / ratio;
      const sh = bh / ratio;
      const sx = (nw - sw) / 2;
      const sy = (nh - sh) / 2;

      const canvas = document.createElement("canvas");
      canvas.width = Math.round(bw * 2);
      canvas.height = Math.round(bh * 2);
      canvas.getContext("2d").drawImage(img, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
      const croppedUrl = canvas.toDataURL("image/png");

      const prevSrc = img.getAttribute("src");
      const prevFit = img.style.objectFit;
      img.src = croppedUrl;
      img.style.objectFit = "fill";
      await img.decode?.().catch(() => {});

      restores.push(() => {
        img.setAttribute("src", prevSrc);
        img.style.objectFit = prevFit;
      });
    } catch (err) {
      // cross-origin image without CORS: leave it as is
      console.warn("bakeObjectFit skipped:", err);
    }
  }

  return () => restores.forEach((restore) => restore());
};

const PLACEHOLDERS = {
  name: "Name Here",
  address: "Address Here",
  name2: "Name 2",
};

/* ---------- component ---------- */
const DynamicTemplateRenderer = () => {
  const router = useRouter();
  const searchParams = useSearchParams();

  const templateRef = useRef(null);
  const imgRef = useRef(null);
  const fileInputRef = useRef(null);
  const stageRef = useRef(null); // design-size stage that gets scaled
  const capturingRef = useRef(false); // true while the download image is being captured
  const bgQueueRef = useRef([]); // background URLs still to try if the current one fails

  const templateId = searchParams.get("templateId") || "";
  const eventId = searchParams.get("id");
  const frompanel = searchParams.get("frompanel");

  const loadToken = () =>
    typeof window !== "undefined" ? safeGetItem("token") : null;

  const token = loadToken();

  const [templateLoading, setTemplateLoading] = useState(true);
  const [imageLoaded, setImageLoaded] = useState(false);
  const [imageSrc, setImageSrc] = useState(null);
  const [imgBlurred, setImgBlurred] = useState(true);
  const [hostId, setHostId] = useState("");

  // Scale between the template's original width and the width actually shown on screen.
  // Also exposed to the template CSS as --s (builder uses var(--s) for left/padding/gap/stroke).
  const [sizeScale, setSizeScale] = useState(1);

  const loading = templateLoading || !imageLoaded;

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [errorModal, setErrorModal] = useState({ open: false, message: "" });

  const [formData, setFormData] = useState({
    eventType: "",
    name: "",
    name2: "",
    date: "",
    time: "",
    address: "",
    templateId,
  });

  const [templateMeta, setTemplateMeta] = useState(null);
  const [renderedHTML, setRenderedHTML] = useState("");
  // Design-size values (builder ke numbers jaise ke waise). Screen ke hisaab se scale
  // poora template ek saath karta hai (transform), isliye yahan koi multiply nahi.
  const scaledData = useMemo(() => {
    const info = templateMeta?.templateInfo;
    if (!info) return null;
    const v = (x) => nz(x, 0);
    return {
      imgHeight: nz(info.templateHeight, 416),
      nameFontSize: v(info.templateNameSize),
      namePosition: v(info.templateNamePosition),
      dateTimeFontSize: v(info.templateDateTimeSize),
      dateTimePosition: v(info.templateDateTimePosition),
      addressFontSize: v(info.templateAddressSize),
      addressPosition: v(info.templateAddressPosition),
      imgCirclePosition: v(info.templateCirclePosition),
      imgCircleHeight: v(info.templateCircleHeight),
      imgCircleWidth: v(info.templateCircleWidth),
      dayFontSize: v(info.templatedayfontSize),
      dayPosition: v(info.templatedayposition),
      name2FontSize: v(info.templateName2Size) || v(info.templateNameSize),
      name2Position: v(info.templateName2Position) || v(info.templateNamePosition),
    };
  }, [templateMeta?.templateInfo]);

  const [uploadedImage, setUploadedImage] = useState(null);
  const [originalImage, setOriginalImage] = useState(null);
  const [charCounts, setCharCounts] = useState({
    eventType: 0,
    name: 0,
    name2: 0,
    address: 0,
  });
  const [formErrors, setFormErrors] = useState({
    eventType: "",
    name: "",
    name2: "",
    address: "",
  });
  const [isSaved, setIsSaved] = useState(false);
  const [modal, setModal] = useState({ calendar: false, time: false });
  const [selectedDate, setSelectedDate] = useState("");
  const [selectedTime, setSelectedTime] = useState("");
  const [heroTransform, setHeroTransform] = useState({ x: 0, y: 0, scale: 1 });

  const templatePayload = useMemo(() => {
    const today = new Date();
    const fallback = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(
      today.getDate(),
    ).padStart(2, "0")}`;

    // Template built with "Month / Date / Year alag alag": every format gives separate parts
    const isSplit = Boolean(templateMeta?.jsCode?.includes('class="date-day '));
    const formatted = isSplit
      ? splitDateParts(formData.date || fallback, templateMeta?.dateFormatCase || "1")
      : dateFormatter(formData.date || fallback, templateMeta?.dateFormatCase || "1");

    // String formats (1,2,3,5) -> poori date month span mein, day/year khaali
    // Object formats (4,6,7)   -> day / month / year alag
    const dateParts =
      formatted && typeof formatted === "object"
        ? {
            full: formatted.full || "",
            day: formatted.day || "",
            month: formatted.month || "",
            year: String(formatted.year || ""),
          }
        : { full: formatted || "", day: "", month: formatted || "", year: "" };

    const finalTime = formData.time?.trim()
      ? formData.time
      : getCurrentTimeAMPM();

    return {
      eventType: formData.eventType,
      name: applyCase(formData.name || "", templateMeta?.nameCase),
      name2: applyCase(formData.name2 || "", templateMeta?.name2Case),
      date: applyCase(dateParts.full, templateMeta?.dateCase || "default"),
      day: dateParts.day,
      month: applyCase(dateParts.month, templateMeta?.monthCase || "default"),
      year: dateParts.year,
      time: finalTime,
      borderColor: templateMeta?.borderColor,
      address: applyCase(formData.address || "", templateMeta?.addressCase),
      templateId,
      image: uploadedImage || originalImage || DefaultImageBgCircle.src,
    };
  }, [
    formData,
    templateMeta?.dateFormatCase,
    templateMeta?.jsCode,
    templateId,
    uploadedImage,
    originalImage,
    templateMeta?.nameCase,
    templateMeta?.name2Case,
    templateMeta?.addressCase,
    templateMeta?.monthCase,
  ]);

  /* --- enforce char limits on pre-filled data --- */
  useEffect(() => {
    if (!templateMeta?.charLimits) return;

    const fields = ["eventType", "name", "name2", "address"];
    const updates = {};
    const nextCounts = {};
    let needsUpdate = false;

    fields.forEach((field) => {
      const limit = parseInt(templateMeta.charLimits[field], 10);
      const value = formData[field] || "";
      if (Number.isFinite(limit) && limit > 0 && value.length > limit) {
        const trimmed = value.slice(0, limit);
        updates[field] = trimmed;
        nextCounts[field] = trimmed.length;
        needsUpdate = true;
      } else {
        nextCounts[field] = value.length;
      }
    });

    if (needsUpdate) {
      setFormData((prev) => ({ ...prev, ...updates }));
    }

    setCharCounts((prev) => {
      if (
        prev.eventType === nextCounts.eventType &&
        prev.name === nextCounts.name &&
        prev.name2 === nextCounts.name2 &&
        prev.address === nextCounts.address
      ) {
        return prev;
      }
      return { ...prev, ...nextCounts };
    });
  }, [
    formData.eventType,
    formData.name,
    formData.name2,
    formData.address,
    templateMeta?.charLimits,
  ]);

  /* --- fetch template --- */
  useEffect(() => {
    let active = true;
    const fetchTemplate = async () => {
      if (!templateId) {
        setTemplateLoading(false);
        return;
      }
      try {
        // Use cached background immediately (before API call)
        const cachedSrc = imageCache.get(`bg_${templateId}`);
        if (cachedSrc) {
          setImageSrc(cachedSrc);
        }

        const res = await fetchWithError(
          `${BASE_URL}${GET_TEMPLATES_BY_ID}/${templateId}`,
        );
        const { template, error: apiError, message } = await res.json();

        if (!active) return;
        if (apiError || !template) {
          setError(message || "Failed to fetch template");
          return;
        }

        let { cssCode, jsCode, fontUrls } = template.configs;
        if (template.backgroundUrl) {
          cssCode = cssCode?.replace(
            /url\((['"]?).*?\1\)/g,
            `url('${template.backgroundUrl}')`,
          );
        }

        const heroConfig = template.configs?.heroImageConfig || {};
        const cropShape = heroConfig.cropShape === "round" ? "round" : "rect";
        const ratioW = parseInt(heroConfig?.cropRatio?.width, 10) || 4;
        const ratioH = parseInt(heroConfig?.cropRatio?.height, 10) || 3;

        const bgImageName = template.configs?.bgImageName || "";

        // Inject preload link immediately
        if (bgImageName && typeof document !== "undefined") {
          const existingPreload = document.head.querySelector(
            `link[rel="preload"][href*="${bgImageName}"]`,
          );
          if (!existingPreload) {
            const preloadLink = document.createElement("link");
            preloadLink.rel = "preload";
            preloadLink.as = "image";
            preloadLink.href = `${TEMPLATE_ASSETS_BASE}/${bgImageName}`;
            preloadLink.setAttribute("fetchpriority", "high");
            document.head.appendChild(preloadLink);
          }
        }

        const candidates = buildBgCandidates(template, bgImageName);
        bgQueueRef.current = cachedSrc
          ? candidates.filter((u) => u !== cachedSrc)
          : candidates.slice(1);
        if (!cachedSrc) {
          setImageSrc(candidates[0] || null);
        }

        prefetchBgImage(cachedSrc || candidates[0]);

        setTemplateMeta({
          cssCode: cssCode || "",
          jsCode: jsCode || "",
          fontUrls: fontUrls ? JSON.parse(fontUrls) : [],
          bgImageName,
          charLimits: template.configs?.charLimits || {},
          dateFormatCase: template.configs?.dateFormatCase || "1",
          templateInfo: template.configs?.templateinfo || {},
          cropShape,
          nameCase: template.configs?.nameCase || "default",
          addressCase: template.configs?.addressCase || "default",
          monthCase: template.configs?.monthCase || "default",
          aspectRatio: cropShape === "round" ? 1 : ratioW / ratioH,
          borderColor: template.configs?.borderColor,
          isBgRemove: template.configs?.isBgRemove || false,
          name2Case: template.configs?.name2Case || "default",
          name2Size: template.configs?.templateinfo?.templateName2Size,
          name2Position: template.configs?.templateinfo?.templateName2Position,
        });
      } catch (err) {
        if (active) setError(`Error fetching template: ${err.message}`);
      } finally {
        if (active) setTemplateLoading(false);
      }
    };

    fetchTemplate();
    return () => {
      active = false;
    };
  }, [templateId]);

  /* --- fetch existing event data --- */
  useEffect(() => {
    if (!eventId) return;
    let active = true;
    const fetchOrder = async () => {
      try {
        const res = await fetchWithError(
          `${BASE_URL}/api/customer/event/event-invites/${eventId}`,
          {
            headers: {
              "Content-Type": "application/json",
              Authorization: token || "",
            },
          },
        );
        const { data } = await res.json();
        if (!active || res.status !== 200 || !data) return;
        setHostId(data?.userId);

        const formattedDate = data.eventDate
          ? new Date(data.eventDate).toISOString().split("T")[0]
          : "";
        const formattedTime = data.eventTime
          ? formatToAMPM(data.eventTime)
          : "";

        setFormData((prev) => ({
          ...prev,
          name: applyCase(data.names?.one || "", templateMeta?.nameCase),
          name2: applyCase(data.names?.two || "", templateMeta?.name2Case),
          eventType: applyCase(
            data.eventType || "",
            templateMeta?.eventTypeCase,
          ),
          address: applyCase(data.location || "", templateMeta?.addressCase),
          date: formattedDate,
          time: formattedTime,
        }));

        setCharCounts({
          eventType: data.eventType?.length || 0,
          name: data.names?.one?.length || 0,
          name2: data.names?.two?.length || 0,
          address: data.location?.length || 0,
        });

        if (data.imageUrl) {
          setUploadedImage(data.imageUrl);
          setOriginalImage(data.imageUrl);
        }
      } catch (err) {
        console.error("Fetch order failed:", err);
      }
    };

    fetchOrder();
    return () => {
      active = false;
    };
  }, [
    eventId,
    token,
    templateMeta?.nameCase,
    templateMeta?.name2Case,
    templateMeta?.addressCase,
  ]);

  /* --- render HTML --- */
  useEffect(() => {
    if (!templateMeta?.jsCode) return;

    const payloadWithPlaceholder = {
      ...templatePayload,
      ...scaledData,
      name: formData.name || "Name Here",
      address: formData.address || "Address Here",
      name2: formData.name2 || "Name 2",
    };

    setRenderedHTML(
      renderTemplate(templateMeta.jsCode, payloadWithPlaceholder, formData),
    );
  }, [templateMeta?.jsCode, templatePayload, scaledData, formData]);

  const designW = nz(templateMeta?.templateInfo?.templateWidth, 377);
  const designH = nz(templateMeta?.templateInfo?.templateHeight, 416);

  /*
    EASY MODE
    Template hamesha builder ke design size (designW x designH) par banta hai, phir poora
    ek saath screen ke hisaab se scale hota hai (transform: scale). Isliye builder mein jo
    position / size / font set kiya, wahi har screen par same proportion mein dikhega.
    Yahan sirf scale nikalta hai: scale = screen par dikhne wali width / designW.
  */
  const handleImageLoad = useCallback(() => {
    if (capturingRef.current) return; // download capture ke time scale mat badlo
    const width = templateRef.current?.clientWidth || Math.min(window.innerWidth, 480);
    if (!width) return;
    setSizeScale(width / designW);
  }, [designW]);

  // Background image really loaded
  const handleBgLoaded = useCallback(() => {
    if (imageSrc) imageCache.set(`bg_${templateId}`, imageSrc);
    handleImageLoad();
    setImgBlurred(false);
    setImageLoaded(true);
  }, [imageSrc, templateId, handleImageLoad]);

  // Background failed: try the next URL, only give up when none are left
  const handleBgError = useCallback(() => {
    imageCache.delete(`bg_${templateId}`);
    const next = bgQueueRef.current.shift();
    if (next) {
      setImageSrc(next);
      return;
    }
    handleImageLoad();
    setImgBlurred(false);
    setImageLoaded(true);
  }, [templateId, handleImageLoad]);

  // Recalculate when the screen is resized / rotated
  useEffect(() => {
    const node = templateRef.current;
    if (!node || typeof ResizeObserver === "undefined") return undefined;
    const observer = new ResizeObserver(() => handleImageLoad());
    observer.observe(node);
    return () => observer.disconnect();
  }, [handleImageLoad]);

  // No background URL at all: do not stay hidden behind the skeleton forever
  useEffect(() => {
    if (!templateLoading && !imageSrc) setImageLoaded(true);
  }, [templateLoading, imageSrc]);

  // Image already finished loading (browser cache) before React attached onLoad
  useEffect(() => {
    const img = imgRef.current;
    if (img && imageSrc && img.complete && img.naturalWidth > 0) handleBgLoaded();
  }, [imageSrc, handleBgLoaded]);

  /*
    POSITION FIX (border waisa hi rahega, sirf text ki jagah builder jaisi hogi)

    Elements `top` se placed hain. Page CSS in boxes par border + padding-top laga deta hai (fixed px,
    scale nahi hota), to box ka upar ka kinara wahin rehta hai par text neeche khisak jata hai.
    Builder mein ye border / padding nahi hota, isliye text wahan upar hota hai.
    Yahan har box ka border-top + padding-top napke utna hi margin-top (negative) laga dete hain.
    Box ka border / size / left-right bilkul nahi badalta.
  */
  useLayoutEffect(() => {
    const root = templateRef.current;
    if (!root) return;
    root
      .querySelectorAll(".name, .name2, .time, .address, .date-row, .date-day, .date-month, .date-year")
      .forEach((el) => {
        el.style.removeProperty("margin-top");
        const cs = getComputedStyle(el);
        const offset =
          (parseFloat(cs.borderTopWidth) || 0) + (parseFloat(cs.paddingTop) || 0);
        if (offset > 0) el.style.setProperty("margin-top", `${-offset}px`, "important");
      });
  }, [renderedHTML, sizeScale, loading]);

  const handleEditableClick = useCallback(
    (field, node) => {
      const charLimit =
        parseInt(templateMeta?.charLimits?.[field], 10) || Infinity;
      node.contentEditable = "true";
      node.dataset.editing = "true";
      node.classList.add("editing");

      const placeholder = PLACEHOLDERS[field] || "";
      const isPlaceholder = node.innerText.trim() === placeholder;
      const isEmpty = !node.innerText.trim();

      if (isEmpty || isPlaceholder) {
        node.innerText = "";
        setCaretAtEnd(node);
      }

      node.focus();

      const onKeyDown = (ev) => {
        const printable =
          ev.key.length === 1 && !ev.ctrlKey && !ev.metaKey && !ev.altKey;
        if (printable && node.innerText.length >= charLimit) {
          const allowed = [
            "Backspace",
            "Delete",
            "ArrowLeft",
            "ArrowRight",
            "ArrowUp",
            "ArrowDown",
            "Home",
            "End",
            "Tab",
          ];
          if (!allowed.includes(ev.key)) {
            ev.preventDefault();
            setFormErrors((prev) => ({
              ...prev,
              [field]: `Character limit of ${charLimit} reached`,
            }));
            return;
          }
        } else {
          setFormErrors((prev) => ({ ...prev, [field]: "" }));
        }

        if (ev.key === "Enter") {
          ev.preventDefault();
          node.blur();
        } else if (ev.key === "Escape") {
          node.innerText = formData[field] || "";
          node.blur();
        }
      };

      const onInput = (ev) => {
        const el = ev.target;
        const field = el.getAttribute("data-field");
        let text = el.innerText;

        if (text.length > charLimit) {
          const trimmed = text.slice(0, charLimit);
          const caret = saveCaretPosition(el);
          el.innerText = trimmed;
          restoreCaretPosition(el, caret);
          return;
        }

        if (field !== "time") {
          const caseKey = field === "name2" ? "name2Case" : `${field}Case`;
          const formattedValue = applyCase(text, templateMeta?.[caseKey]);
          if (formattedValue !== text) {
            const caret = saveCaretPosition(el);
            el.innerText = formattedValue;
            restoreCaretPosition(el, caret);
          }
        }

        setCharCounts((prev) => ({ ...prev, [field]: el.innerText.length }));
      };

      const onPaste = (ev) => {
        ev.preventDefault();
        const pasted = (ev.clipboardData || window.clipboardData).getData("text");
        const allowed = Math.max(0, charLimit - node.innerText.length);
        document.execCommand("insertText", false, pasted.slice(0, allowed));
      };

      const onBlur = (ev) => {
        const el = ev.target;
        let value = el.innerText.trim();

        if (field === "time") {
          if (!value) {
            value = new Date().toLocaleTimeString("en-US", {
              hour: "2-digit",
              minute: "2-digit",
            });
          }
        } else {
          if (value.length > charLimit) value = value.slice(0, charLimit);
        }

        setFormData((prev) => ({ ...prev, [field]: value }));

        el.contentEditable = "false";
        el.removeAttribute("data-editing");
        el.classList.remove("editing");

        el.removeEventListener("keydown", onKeyDown);
        el.removeEventListener("input", onInput);
        el.removeEventListener("paste", onPaste);
        el.removeEventListener("blur", onBlur);
      };

      node.addEventListener("keydown", onKeyDown);
      node.addEventListener("input", onInput);
      node.addEventListener("paste", onPaste);
      node.addEventListener("blur", onBlur);
    },
    [formData, templateMeta],
  );

  useEffect(() => {
    const container = templateRef.current;
    if (!container) return undefined;

    const handleClick = (e) => {
      const editable = e.target.closest?.(".editable");
      if (!editable) return;
      const field = editable.dataset.field;
      if (!field) return;

      if (["date", "day", "month", "year"].includes(field)) {
        setModal((prev) => ({ ...prev, calendar: true }));
        return;
      }
      if (field === "time") {
        setModal((prev) => ({ ...prev, time: true }));
        return;
      }
      handleEditableClick(field, editable);
    };

    container.addEventListener("click", handleClick);
    return () => container.removeEventListener("click", handleClick);
  }, [handleEditableClick]);

  useHeroImageTransform(heroTransform, setHeroTransform, fileInputRef, [
    renderedHTML,
  ]);

  const handleDownload = async () => {
    if (!templateRef.current) return;

    setSaving(true);

    // Image screen size par depend na kare: capture ke time design size par le aate hain
    const node = templateRef.current;
    const stage = stageRef.current;
    const prev = {
      w: node.style.width,
      h: node.style.height,
      t: stage ? stage.style.transform : "",
    };
    capturingRef.current = true;
    node.style.width = `${designW}px`;
    node.style.height = `${designH}px`;
    if (stage) stage.style.transform = "none";
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

    let restorePhotos = () => {};
    let blob;
    try {
      restorePhotos = await bakeObjectFit(node);
      blob = await captureElementAsImage(node, [".hide-in-download"]);
    } finally {
      restorePhotos();
      node.style.width = prev.w;
      node.style.height = prev.h;
      if (stage) stage.style.transform = prev.t;
      capturingRef.current = false;
      handleImageLoad();
    }

    if (!blob) {
      setSaving(false);
      return;
    }

    const file = new File(
      [blob],
      `invite_${templateMeta?.bgImageName || "image"}.png`,
      { type: "image/png", lastModified: Date.now() },
    );

    const reader = new FileReader();
    reader.onloadend = async () => {
      try {
        await saveTemplate(`template_${eventId}`, reader.result);
        if (frompanel === "true") {
          router.replace(`/wonderland/invite?eventid=${eventId}&frompanel=true`);
        } else {
          router.replace(`/wonderland/invite?eventid=${eventId}`);
        }
      } catch (err) {
        console.error("Failed to save template in IndexedDB:", err);
      }
    };
    reader.readAsDataURL(blob);

    const form = new FormData();
    form.append("image", file);
    form.append("userId", hostId);

    try {
      await fetchWithError(
        `${BASE_URL}/api/customer/event/event-invites/external-template/${eventId}`,
        {
          method: "PUT",
          headers: { Authorization: token || "" },
          body: form,
        },
      );
    } catch (err) {
      console.error("Upload failed:", err);
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async () => {
    if (!hostId) {
      setErrorModal({
        open: true,
        message: "User not logged in or UserId missing.",
      });
      return;
    }
    const errors = [];

    if (!formData.name?.trim() || formData.name === "Name Here") {
      errors.push("Name is required");
    }

    const addressExistsInTemplate =
      renderedHTML.includes("address") ||
      renderedHTML.includes("{{address}}") ||
      renderedHTML.includes("Type your address");

    if (addressExistsInTemplate) {
      if (
        !formData.address?.trim() ||
        formData.address === "Type your address"
      ) {
        errors.push("Address is required");
      }
    }

    if (errors.length > 0) {
      setErrorModal({ open: true, message: errors.join("\n") });
      return;
    }

    setSaving(true);
    setIsSaved(true);
    document.body.classList.add("saved-mode");

    const finalDate = formData.date
      ? new Date(formData.date).toISOString()
      : new Date().toISOString();

    const finalTime = formData.time
      ? formatToAMPM(formData.time)
      : formatToAMPM(new Date().toLocaleTimeString());

    try {
      const res = await fetchWithError(
        `${BASE_URL}/api/customer/event/event-invites/${eventId || ""}`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: token || "",
          },
          body: JSON.stringify({
            userId: hostId,
            eventType: formData.eventType,
            names: {
              one: formData.name,
              two: formData.name2,
            },
            eventDate: finalDate,
            eventTime: finalTime,
            location: formData.address,
          }),
        },
      );

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.message || "Unknown error");
      }

      await handleDownload();
    } catch (err) {
      setErrorModal({
        open: true,
        message: err.message || "Something went wrong",
      });
      setSaving(false);
      setIsSaved(false);
      document.body.classList.remove("saved-mode");
    } finally {
      document.body.classList.remove("saved-mode");
    }
  };

  useEffect(() => {
    if (!templateMeta?.borderColor) return;
    document.documentElement.style.setProperty(
      "--borderColor",
      templateMeta.borderColor,
    );
  }, [templateMeta?.borderColor]);

  /*
    Photo box: exact saved size / position (same math as the builder).
    Parent boxes (.invite-wrapper / .invite-card) are reset too, so page CSS
    padding / margin / max-width cannot shift the 50% reference point.
    `transform` is NOT forced here: rotation comes from cssCode and
    useHeroImageTransform may need to set its own transform.
  */
  const heroCss = useMemo(() => {
    const info = templateMeta?.templateInfo || {};
    const w = Number(info.templateCircleWidth) || 0;
    const h = Number(info.templateCircleHeight) || 0;
    if (!w || !h) return "";
    const left = Number(info.templateCircleLeft) || 0;
    const top = Number(info.templateCirclePosition) || 0;
    return `
.template-container .invite-wrapper {
  position: relative !important;
  width: 100% !important;
  height: 100% !important;
  margin: 0 !important;
  padding: 0 !important;
  display: flex !important;
  align-items: flex-start !important;
  justify-content: flex-start !important;
}
.template-container .invite-card {
  position: relative !important;
  width: 100% !important;
  max-width: none !important;
  margin: 0 !important;
  padding: 0 !important;
  box-sizing: border-box !important;
}
.template-container .template-image-wrapper {
  position: absolute !important;
  box-sizing: content-box !important;
  margin: 0 !important;
  padding: 0 !important;
  right: auto !important;
  bottom: auto !important;
  translate: none !important;
  left: calc(50% + ${left}px * var(--s, 1) - ${w / 2}px * var(--s, 1)) !important;
  top: calc(${top}px * var(--s, 1)) !important;
  width: calc(${w}px * var(--s, 1)) !important;
  height: calc(${h}px * var(--s, 1)) !important;
}
.template-container .template-image {
  position: absolute !important;
  inset: 0 !important;
  width: 100% !important;
  height: 100% !important;
  max-width: none !important;
  max-height: none !important;
  object-fit: cover !important;
}`;
  }, [templateMeta?.templateInfo]);

  const handleBackgroundRemoval = async (file) => {
    const formDataObj = new FormData();
    formDataObj.append("file", file);

    try {
      const response = await axiosApi.post(`${BG_REMOVER_URL}`, formDataObj, {
        responseType: "blob",
      });
      const imageUrl = URL.createObjectURL(response.data);
      setUploadedImage(imageUrl);
      setOriginalImage(imageUrl);
    } catch (err) {
      console.error("Background removal error:", err);
      alert(
        "Error connecting to server. Make sure your Python backend is running on port 8000.",
      );
    }
  };

  const handleImageUploadClick = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (templateMeta?.isBgRemove) {
      await handleBackgroundRemoval(file);
    } else {
      const url = URL.createObjectURL(file);
      setUploadedImage(url);
      setOriginalImage(url);
    }
  };

  return (
    <div
      className="d-flex justify-content-center"
      style={{ maxWidth: "480px", margin: "0 auto" }}
    >
      <div style={{ padding: "8px", maxWidth: "480px", width: "100%" }}>
        {loading && (
          <div style={{ padding: "8px" }}>
            <TemplatecardSkeleton />
          </div>
        )}

        {/* Height = design height x scale (same box as the builder preview). */}
        <div
          ref={templateRef}
          className="template-container"
          style={{
            position: "relative",
            width: "100%",
            height: designH * sizeScale,
            overflow: "hidden",
            opacity: loading ? 0 : 1,
            pointerEvents: loading ? "none" : "auto",
          }}
        >
         {/* Stage = builder wala design size. --s = 1, poora stage screen ke hisaab se scale hota hai */}
         <div
          ref={stageRef}
          className="template-stage"
          style={{
            "--s": 1,
            position: "absolute",
            top: 0,
            left: 0,
            width: designW,
            height: designH,
            transform: `scale(${sizeScale})`,
            transformOrigin: "top left",
          }}
         >
          {imageSrc && (
            <img
              ref={imgRef}
              src={imageSrc}
              alt="bg"
              fetchPriority="high"
              decoding="async"
              loading="eager"
              onLoad={handleBgLoaded}
              onError={handleBgError}
              style={{
                position: "absolute",
                inset: 0,
                width: "100%",
                height: "100%",
                display: "block",
                objectFit: "fill",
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

          {heroCss && <style dangerouslySetInnerHTML={{ __html: heroCss }} />}

          {!loading && renderedHTML && (
            <div
              style={{ position: "absolute", inset: 0, zIndex: 2, cursor: "text" }}
              dangerouslySetInnerHTML={{ __html: renderedHTML }}
            />
          )}
         </div>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          hidden
          onChange={handleImageUploadClick}
        />

        <div style={{ textAlign: "center", marginTop: "20px" }}>
          <CustomButton title="Submit" onClick={handleSave} />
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
        onClose={() => setErrorModal({ open: false, message: "" })}
        heading="Missing information"
        message={errorModal.message}
        buttonLabel="OK"
        icon={AlertIcon}
      />
    </div>
  );
};

export default DynamicTemplateRenderer;