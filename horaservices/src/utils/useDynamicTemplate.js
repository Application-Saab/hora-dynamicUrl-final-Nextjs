"use client";
import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  BASE_URL,
  BG_REMOVER_URL,
  GET_TEMPLATES_BY_ID,
  TEMPLATE_ASSESTS_URL_BASE,
} from "@/utils/apiconstants";
import { dateFormatter, splitDateParts } from "@/utils/dateTimeFormatters";
import DefaultImageBgCircle from "../../public/assets/templates/DefaultImageBgCircle.png";
import { applyCase } from "@/components/wonderland/fontsizeformat";
import { captureElementAsImage } from "@/utils/captureElementAsImage";
import { useHeroImageTransform } from "@/hooks/useHeroImageTransform";
import { getCurrentTimeAMPM, formatToAMPM } from "@/utils/timeFormatters";
import { saveTemplate } from "@/utils/indexedDB";
import html2canvas from "html2canvas";
import { fetchWithError } from "@/utils/fetchWithError";
import axiosApi from "@/utils/axiosApi";
import { safeGetItem } from "@/utils/safeStorage";
import { savePending, updatePending } from "@/utils/pendingVideo";

const TEMPLATE_ASSETS_BASE = TEMPLATE_ASSESTS_URL_BASE;

// ─── Image cache ───────────────────────────────────────────────────────────────
const imageCache = new Map();

// Preload the background image so repeat visits are instant
const prefetchBgImage = (bgImageName, cacheKey) => {
  if (!bgImageName) return;
  if (imageCache.has(cacheKey)) return;
  const url = `${TEMPLATE_ASSETS_BASE}/${bgImageName}`;
  imageCache.set(cacheKey, url);
  const img = new window.Image();
  img.fetchPriority = "high";
  img.src = url;
  img.decode?.().catch(() => {});
};

const toText = (val) => (val ?? "").toString();

const onlyDigits = (value) => toText(value).replace(/\D/g, "");

const trimNameByWord = (value, limit) => {
  if (!value || !limit || value.length <= limit) return value;

  const trimmed = value.slice(0, limit);

  // Last incomplete word remove karo
  return trimmed.replace(/\s+\S*$/, "").trim();
};
const getSavedAge = (data = {}) =>
  onlyDigits(data?.age ?? data?.names?.age ?? data?.details?.age ?? "");

const hasAgeField = (jsCode = "") => jsCode.includes('data-field="age"');

const replaceFirstInText = (html, value, replacement) => {
  if (!value) return html;
  const parts = html.split(/(<[^>]*>)/);
  let inStyle = false;
  let inAge = false; // AGE: age ke number ko day / year ke saath confuse na karein
  let inSvg = false; // CURVE: SVG ke andar span nahi chalta
  let done = false;

  return parts
    .map((part) => {
      if (done) return part;
      if (part.startsWith("<")) {
        if (/^<svg[\s>]/i.test(part)) inSvg = true;
        else if (/^<\/svg/i.test(part)) inSvg = false;
        else if (/^<style[\s>]/i.test(part)) inStyle = true;
        else if (/^<\/style/i.test(part)) inStyle = false;
        else if (/^<span[^>]*\bage-value\b/.test(part)) inAge = true;
        else if (inAge && /^<\/span/i.test(part)) inAge = false;
        return part;
      }
      if (inStyle || inAge || inSvg) return part;
      const index = part.indexOf(value);
      if (index === -1) return part;
      done = true;
      return part.slice(0, index) + replacement + part.slice(index + value.length);
    })
    .join("");
};

const wrapEditable = (html = "", formData = {}) => {
  // AGE: age ka span chhod ke baaki purane editable spans hatao
  let rendered = html.replace(
    /<span class="editable"(?! age-value)[^>]*>([\s\S]*?)<\/span>/g,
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
      (match, attrs, content) => {
        // CURVE: curved block mein SVG hota hai, use span mein wrap nahi karte
        if (content.includes("<svg")) return match;
        return `<div class="${cls}"${attrs}>
          <span class="editable" data-field="${key}">${content.trim()}</span>
        </div>`;
      },
    );

  rendered = wrapBlock("address", "address");
  rendered = wrapBlock("date", "date");
  rendered = wrapBlock("time", "time");
  return rendered;
};

// AGE: 1 -> st, 2 -> nd, 3 -> rd, 4 -> th (11, 12, 13 -> th)
const ordinalSuffix = (value) => {
  const n = parseInt(value, 10);
  if (n % 100 >= 11 && n % 100 <= 13) return "th";
  return { 1: "st", 2: "nd", 3: "rd" }[n % 10] || "th";
};

// {{age}} ke baad st / nd / rd / th ho to use badlo.
// Suffix likha hi nahi aur aage "Birthday" / "Anniversary" hai to khud laga do.
const applyAgeOrdinal = (html, age) => {
  if (!/^\d+$/.test(toText(age))) return html;
  const suffix = ordinalSuffix(age);
  // {{age}} ke baad kuch bhi nahi likha: seedha st / nd / rd / th laga do
  html = html.replace(/({{\s*age\s*}})(?=\s*<\/(?:div|textPath)>)/gi, `$1${suffix}`);
  return html.replace(
    /({{\s*age\s*}})((?:\s|&nbsp;|<[^>]+>)*)(?:(st|nd|rd|th)(?=$|[^a-z]|birthday|bday|anniversary)|(?=(birthday|bday|b'day|anniversary)))/gi,
    (_, token, gap, old, word) => {
      const ref = old || word;
      const out = ref === ref.toUpperCase() ? suffix.toUpperCase() : suffix;
      return old ? token + gap + out : token + out + gap;
    },
  );
};

// Type karte waqt hi (blur se pehle) number ke baad wala st / nd / rd / th badlo
const updateLiveSuffix = (el, age) => {
  if (!age || !el.classList.contains("age-value")) return;
  const block = el.parentElement?.closest('[data-field="age"]');
  if (!block) return;
  const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
  let node;
  while ((node = walker.nextNode())) {
    if (el.contains(node)) continue;
    if (!(el.compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING)) continue;
    if (!node.data.trim()) continue;
    node.data = node.data.replace(
      /^(\s*)(st|nd|rd|th)(?=$|[^a-z]|birthday|bday|anniversary)/i,
      (_, gap, old) => {
        const suffix = ordinalSuffix(age);
        return gap + (old === old.toUpperCase() ? suffix.toUpperCase() : suffix);
      },
    );
    return;
  }
};

const renderTemplate = (templateHtml = "", rawData = {}, formData) => {
  // AGE: {{age}} ko editable span mein lapeto, lekin SVG (curved text) ke andar nahi
  const prepared = applyAgeOrdinal(templateHtml, rawData.age).replace(
    /(<svg[\s\S]*?<\/svg>)|{{\s*age\s*}}/g,
    (match, svg) =>
      svg ? svg : '<span class="editable age-value" data-field="age">{{age}}</span>',
  );

  const withConditionals = prepared.replace(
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

const saveCaretPosition = () => {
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

const bakeObjectFit = async (container, scale = 2) => {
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
      // QUALITY: photo ko output resolution par crop karo
      canvas.width = Math.round(bw * scale);
      canvas.height = Math.round(bh * scale);
      const pctx = canvas.getContext("2d");
      pctx.imageSmoothingEnabled = true;
      pctx.imageSmoothingQuality = "high";
      pctx.drawImage(img, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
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

/* ------------------------------------------------------------------
   ROTATED PHOTO -> DOWNLOAD FIX
   html2canvas rotate + border-radius + overflow:hidden sahi se draw nahi karta.
   Capture se pehle photo (crop, shape, border, shadow, rotate) canvas par bana ke
   ek seedhi <img> laga dete hain.
------------------------------------------------------------------- */
const roundedPath = (ctx, w, h, radii) => {
  const [tl, tr, br, bl] = radii;
  const H = Math.PI / 2;
  ctx.beginPath();
  ctx.ellipse(tl[0], tl[1], tl[0], tl[1], 0, 2 * H, 3 * H);
  ctx.ellipse(w - tr[0], tr[1], tr[0], tr[1], 0, 3 * H, 4 * H);
  ctx.ellipse(w - br[0], h - br[1], br[0], br[1], 0, 0, H);
  ctx.ellipse(bl[0], h - bl[1], bl[0], bl[1], 0, H, 2 * H);
  ctx.closePath();
};

const bakeRotatedPhotos = async (container, scale = 2, savedDeg = 0) => {
  const restores = [];

  for (const wrap of container.querySelectorAll(".template-image-wrapper")) {
    try {
      const img = wrap.querySelector("img.template-image");
      const cs = getComputedStyle(wrap);
      let rad = ((Number(savedDeg) || 0) * Math.PI) / 180;
      if (!rad && cs.transform !== "none") {
        const m = new DOMMatrixReadOnly(cs.transform);
        rad = Math.atan2(m.b, m.a);
      }
      if (Math.abs(rad) < 0.001 || !img?.naturalWidth) continue;

      const w = wrap.offsetWidth;
      const h = wrap.offsetHeight;
      if (!w || !h) continue;

      const b = parseFloat(cs.borderTopWidth) || 0;
      const radii = ["TopLeft", "TopRight", "BottomRight", "BottomLeft"].map((c) => {
        const [x, y = x] = cs[`border${c}Radius`].split(" ");
        const px = (v, size) =>
          Math.min(size / 2, v.endsWith("%") ? (parseFloat(v) / 100) * size : parseFloat(v) || 0);
        return [px(x, w), px(y, h)];
      });

      // pehla outer box-shadow
      let shadow = null;
      const first = cs.boxShadow.split(/,(?![^(]*\))/)[0];
      if (first && first !== "none" && !first.includes("inset")) {
        const color = first.match(/rgba?\([^)]*\)/)?.[0];
        const [x = 0, y = 0, blur = 0] = (first.replace(color, "").match(/-?[\d.]+px/g) || []).map(parseFloat);
        if (color) shadow = { color, x, y, blur };
      }
      const pad = shadow ? shadow.blur + Math.abs(shadow.x) + Math.abs(shadow.y) : 2;

      const cos = Math.cos(rad);
      const sin = Math.sin(rad);
      const outW = w * Math.abs(cos) + h * Math.abs(sin) + pad * 2;
      const outH = w * Math.abs(sin) + h * Math.abs(cos) + pad * 2;

      const canvas = document.createElement("canvas");
      canvas.width = Math.round(outW * scale);
      canvas.height = Math.round(outH * scale);
      const ctx = canvas.getContext("2d");
      ctx.imageSmoothingQuality = "high";
      ctx.scale(scale, scale);
      ctx.translate(outW / 2, outH / 2);
      ctx.rotate(rad);
      ctx.translate(-w / 2, -h / 2);

      if (shadow) {
        ctx.save();
        roundedPath(ctx, w, h, radii);
        ctx.shadowColor = shadow.color;
        ctx.shadowBlur = shadow.blur * scale;
        ctx.shadowOffsetX = (shadow.x * cos - shadow.y * sin) * scale;
        ctx.shadowOffsetY = (shadow.x * sin + shadow.y * cos) * scale;
        ctx.fillStyle = "#000";
        ctx.fill();
        ctx.restore();
        ctx.save();
        roundedPath(ctx, w, h, radii);
        ctx.globalCompositeOperation = "destination-out";
        ctx.fillStyle = "#000";
        ctx.fill();
        ctx.restore();
      }

      ctx.save();
      roundedPath(ctx, w, h, radii);
      ctx.clip();

      // object-fit: cover + user ka drag / zoom (img ka transform)
      const iw = img.offsetWidth;
      const ih = img.offsetHeight;
      const ics = getComputedStyle(img);
      ctx.save();
      ctx.translate(b + img.offsetLeft, b + img.offsetTop);
      if (ics.transform !== "none") {
        const m = new DOMMatrixReadOnly(ics.transform);
        const [ox, oy] = ics.transformOrigin.split(" ").map(parseFloat);
        ctx.translate(ox, oy);
        ctx.transform(m.a, m.b, m.c, m.d, m.e, m.f);
        ctx.translate(-ox, -oy);
      }
      const ratio = Math.max(iw / img.naturalWidth, ih / img.naturalHeight);
      const sw = iw / ratio;
      const sh = ih / ratio;
      ctx.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh, 0, 0, iw, ih);
      ctx.restore();

      if (b > 0) {
        roundedPath(ctx, w, h, radii);
        ctx.lineWidth = b * 2; // bahar wala half clip ho jata hai
        ctx.strokeStyle = cs.borderTopColor;
        ctx.stroke();
      }
      ctx.restore();

      const baked = new window.Image();
      baked.alt = "";
      baked.src = canvas.toDataURL("image/png");
      baked.style.cssText = `position:absolute;display:block;max-width:none;pointer-events:none;left:${
        wrap.offsetLeft + w / 2 - outW / 2
      }px;top:${wrap.offsetTop + h / 2 - outH / 2}px;width:${outW}px;height:${outH}px;opacity:${
        cs.opacity
      };z-index:${cs.zIndex};`;
      await baked.decode();

      const prevStyle = wrap.getAttribute("style");
      if (wrap.dataset.tl) baked.dataset.tl = wrap.dataset.tl;
      wrap.after(baked);
      wrap.style.setProperty("display", "none", "important");
      restores.push(() => {
        baked.remove();
        if (prevStyle === null) wrap.removeAttribute("style");
        else wrap.setAttribute("style", prevStyle);
      });
    } catch (err) {
      console.warn("bakeRotatedPhotos skipped:", err);
    }
  }

  return () => restores.forEach((restore) => restore());
};

/* ------------------------------------------------------------------
   CURVED TEXT -> DOWNLOAD FIX
   html2canvas SVG ko alag image bana ke draw karta hai, jisme page ka CSS aur
   Google Fonts nahi jaate. Isliye download se pehle har .curve-svg ko standalone
   SVG image se badalte hain (font base64 embed, styles inline, --curve baked).
------------------------------------------------------------------- */
const fontCssCache = new Map();
const SKIP_SUBSETS =
  /cyrillic|greek|vietnamese|hebrew|arabic|thai|korean|japanese|chinese|math|symbols/i;

const blobToDataUrl = (blob) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });

// Google Fonts CSS ko fetch karke har @font-face ka woff2 base64 mein badal deta hai
const buildEmbeddedFontCss = async (fontUrls = []) => {
  const chunks = await Promise.all(
    fontUrls.map(async (url) => {
      if (fontCssCache.has(url)) return fontCssCache.get(url);
      let result = "";
      try {
        const css = await (await fetch(url)).text();
        const blocks =
          css.match(/(?:\/\*[^*]*\*\/\s*)?@font-face\s*\{[^}]*\}/g) || [];
        const kept = blocks.filter((block) => {
          const label = (block.match(/\/\*\s*([^*]*?)\s*\*\//) || [])[1] || "";
          return !SKIP_SUBSETS.test(label);
        });
        const converted = await Promise.all(
          kept.map(async (block) => {
            const hit = block.match(/url\((['"]?)(https?:[^)'"]+)\1\)/);
            if (!hit) return block;
            try {
              const res = await fetch(hit[2]);
              const dataUrl = await blobToDataUrl(await res.blob());
              return block.replace(hit[2], dataUrl);
            } catch {
              return "";
            }
          }),
        );
        result = converted.join("\n");
      } catch (err) {
        console.warn("Font embed failed:", url, err);
      }
      if (result) fontCssCache.set(url, result);
      return result;
    }),
  );
  return chunks.join("\n");
};

const escapeXml = (value) =>
  toText(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const bakeCurvedText = async (container, fontUrls = [], scale = 1) => {
  const svgs = [...container.querySelectorAll("svg.curve-svg")];
  if (!svgs.length) return () => {};

  const fontCss = await buildEmbeddedFontCss(fontUrls);
  const restores = [];

  for (const svg of svgs) {
    try {
      const pathEl = svg.querySelector(".curve-path");
      const textEl = svg.querySelector("text");
      const textPath = svg.querySelector("textPath");
      const rect = svg.getBoundingClientRect();
      const vb = svg.viewBox.baseVal;
      if (!pathEl || !textEl || !textPath || !rect.width || !vb.width) continue;

      // screen px per SVG unit
      const sx = rect.width / vb.width;

      // --curve ka scaleY computed matrix se, phir path ki geometry mein bake
      const transform = getComputedStyle(pathEl).transform;
      const k = transform && transform !== "none" ? new DOMMatrixReadOnly(transform).d : 1;
      const nums = (pathEl.getAttribute("d") || "").match(/-?\d*\.?\d+/g)?.map(Number) || [];
      if (nums.length !== 6) continue;
      const [x0, y0, cx, cy, x1, y1] = nums;
      const top = pathEl.getBBox().y; // transform-origin: center top
      const ty = (y) => Math.round((top + (y - top) * k) * 100) / 100;
      const bakedD = `M ${x0} ${ty(y0)} Q ${cx} ${ty(cy)} ${x1} ${ty(y1)}`;

      // computed text style
      const cs = getComputedStyle(textEl);
      const fontSize = parseFloat(cs.fontSize) || 20;
      const pad = fontSize * 1.5; // arc ke kinare clip na hon
      const strokeWidth = parseFloat(cs.strokeWidth) || 0;
      const textCss = [
        `font-family: ${cs.fontFamily};`,
        `font-size: ${fontSize}px;`,
        `font-weight: ${cs.fontWeight};`,
        `font-style: ${cs.fontStyle};`,
        cs.letterSpacing && cs.letterSpacing !== "normal"
          ? `letter-spacing: ${parseFloat(cs.letterSpacing) / sx}px;`
          : "",
        `fill: ${cs.fill};`,
        strokeWidth > 0
          ? `stroke: ${cs.stroke}; stroke-width: ${strokeWidth}px; stroke-linejoin: round; paint-order: stroke fill;`
          : "",
      ].join(" ");

      // drop-shadow (shadowSize) ko SVG filter bana do
      const shadow = getComputedStyle(svg).filter.match(
        /drop-shadow\(\s*(rgba?\([^)]*\))\s+(-?[\d.]+)px\s+(-?[\d.]+)px\s+(-?[\d.]+)px/,
      );
      const filterDef = shadow
        ? `<filter id="sh" x="-30%" y="-60%" width="160%" height="240%"><feDropShadow dx="${
            Number(shadow[2]) / sx
          }" dy="${Number(shadow[3]) / sx}" stdDeviation="${
            Number(shadow[4]) / 2 / sx
          }" flood-color="${shadow[1]}"/></filter>`
        : "";

      const imgW = (vb.width + pad * 2) * sx;
      const imgH = (vb.height + pad * 2) * sx;

      const markup =
        `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" ` +
        `width="${imgW * scale}" height="${imgH * scale}" viewBox="${vb.x - pad} ${vb.y - pad} ${
          vb.width + pad * 2
        } ${vb.height + pad * 2}">` +
        `<defs><style>${fontCss}\n.t{${textCss}}</style>${filterDef}` +
        `<path id="p" d="${bakedD}" fill="none"/></defs>` +
        `<text class="t"${shadow ? ' filter="url(#sh)"' : ""}>` +
        `<textPath href="#p" xlink:href="#p" startOffset="50%" text-anchor="middle">${escapeXml(
          textPath.textContent,
        )}</textPath></text></svg>`;

      const img = new window.Image();
      img.alt = "";
      img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`;
      img.style.cssText = `display:block;width:${imgW}px;height:${imgH}px;max-width:none;margin:${
        -pad * sx
      }px ${-pad * sx}px;`;
      await img.decode();

      svg.replaceWith(img);
      restores.push(() => img.replaceWith(svg));
    } catch (err) {
      // fail hone par original SVG hi rehne do
      console.warn("bakeCurvedText skipped:", err);
    }
  }

  return () => restores.forEach((restore) => restore());
};

const even = (n) => Math.max(2, Math.round(n / 2) * 2);

const OUTPUT_WIDTH = 1080;

// Overlay ke andar jo element almost poora template dhakta hai, uska background hatao
const stripBigBackgrounds = (doc, root) => {
  if (!root) return;
  const win = doc.defaultView;
  const rw = root.offsetWidth;
  const rh = root.offsetHeight;
  [root, ...root.querySelectorAll("*")].forEach((el) => {
    // hero photo (img) aur curved text (svg) ko mat chhedo
    if (el.tagName === "IMG" || el.closest("svg")) return;
    const big = el.offsetWidth >= rw * 0.8 && el.offsetHeight >= rh * 0.8;
    if (!big) return;
    const cs = win.getComputedStyle(el);
    if (cs.backgroundImage !== "none") {
      el.style.setProperty("background-image", "none", "important");
    }
    el.style.setProperty("background-color", "transparent", "important");
  });
};

// Sirf text / photo wali transparent PNG (video aur bg ke bina)
// cssCode ke alag alag (show, hide) time. Server bhi isi order mein padhta hai.
const readTimings = (css = "") => {
  const map = new Map();
  for (const m of css.matchAll(/--show-at:\s*([\d.]+);\s*--hide-at:\s*([\d.]+)/g)) {
    const show = Number(m[1]) || 0;
    const hide = Number(m[2]) || 0;
    if (show || hide) map.set(`${show}_${hide}`, { show, hide });
  }
  return [...map.values()].sort((a, b) => a.show - b.show || a.hide - b.hide);
};

// har element par likho ki wo kis time group ka hai ("0" = hamesha dikhta hai)
const tagTimings = (node, timings) => {
  node.querySelectorAll(".invite-card > *").forEach((el) => {
    const css = window.getComputedStyle(el);
    const show = parseFloat(css.getPropertyValue("--show-at")) || 0;
    const hide = parseFloat(css.getPropertyValue("--hide-at")) || 0;
    el.dataset.tl = String(timings.findIndex((t) => t.show === show && t.hide === hide) + 1);
  });
};

// only = null: saara text. only = "0", "1"...: sirf us time group ka text
const captureOverlay = async (node, outputWidth, only = null) => {
  const layer = node.querySelector(".text-layer");
  if (!layer) return null;

  const canvas = await html2canvas(layer, {
    backgroundColor: null,
    scale: outputWidth / Math.max(1, node.clientWidth),
    width: node.clientWidth,
    height: node.clientHeight,
    useCORS: true,
    logging: false,
    ignoreElements: (el) =>
      el.classList?.contains("hide-in-download") || el.tagName === "VIDEO",
    onclone: (doc) => {
      if (only !== null) {
        doc.querySelectorAll(".invite-card [data-tl]").forEach((el) => {
          if (el.dataset.tl !== only) el.style.setProperty("display", "none", "important");
        });
      }
      doc.querySelectorAll("video.bg-video").forEach((v) => v.remove());
      // container aur uske saare parents transparent
      let p = doc.querySelector(".template-container");
      while (p) {
        p.style.setProperty("background", "transparent", "important");
        p = p.parentElement;
      }
      doc.documentElement.style.background = "transparent";
      doc.body.style.background = "transparent";
      // text layer ke andar ka full-size bg bhi hatao
      stripBigBackgrounds(doc, doc.querySelector(".template-container .text-layer"));
    },
  });

  // Debug: overlay kitna opaque hai? (60% se zyada = video dhak jayegi)
  try {
    const d = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height).data;
    let op = 0;
    for (let i = 3; i < d.length; i += 4 * 16) if (d[i] > 200) op++;
    const pct = Math.round((op / (d.length / 64)) * 100);
    console.log("[video] overlay opaque %:", pct);
    if (pct > 60) console.warn("[video] overlay bahut opaque hai - bg video dhak jayegi");
  } catch (e) {}

  return await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
};

// Poster PNG ke liye: video ki current frame ko <img> bana ke video ki jagah dikhao
const bakeVideoFrame = async (container) => {
  const video = container.querySelector("video.bg-video");
  if (!video || !video.videoWidth) return () => {};
  try {
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext("2d").drawImage(video, 0, 0);
    const img = new window.Image();
    img.src = canvas.toDataURL("image/png");
    img.style.cssText = `display:block;width:100%;height:${video.style.height || "auto"};object-fit:fill;`;
    await img.decode?.().catch(() => {});
    video.style.display = "none";
    video.parentNode.insertBefore(img, video);
    return () => {
      img.remove();
      video.style.display = "block";
    };
  } catch (err) {
    // CORS: canvas tainted -> poster mein background nahi aayega
    console.warn("bakeVideoFrame skipped:", err);
    return () => {};
  }
};

// Submit ke waqt video ki current frame (poster) - render page par turant dikhane ke liye
const grabVideoFrame = (container) =>
  new Promise((resolve) => {
    const video = container.querySelector("video.bg-video");
    if (!video || !video.videoWidth) return resolve(null);
    try {
      const k = Math.min(1, 720 / video.videoWidth);
      const c = document.createElement("canvas");
      c.width = Math.round(video.videoWidth * k);
      c.height = Math.round(video.videoHeight * k);
      c.getContext("2d").drawImage(video, 0, 0, c.width, c.height);
      c.toBlob((b) => resolve(b), "image/jpeg", 0.85);
    } catch (err) {
      // CORS: canvas tainted -> imageSrc fallback use hoga
      resolve(null);
    }
  });

// Builder preview jaisa hi: string formats poore month span mein jaate hain
const getDateParts = (dateString, caseNo, split) => {
  if (split) {
    const p = splitDateParts(dateString, caseNo);
    return { full: "", ...p };
  }
  const f = dateFormatter(dateString, caseNo);
  if (f && typeof f === "object") {
    return {
      full: f.full || "",
      day: f.day || "",
      month: f.month || "",
      year: String(f.year || ""),
    };
  }
  return { full: f || "", day: "", month: f || "", year: "" };
};

const PLACEHOLDERS = {
  name: "Name Here",
  address: "Address Here",
  name2: "Name 2",
  age: "Age",
};

// Curved element ka box builder jitna hi rahe (extra padding / min-height na aaye)
export const CURVE_FIX_CSS = `
.template-container .editborder:has(> .curve-svg) {
  padding: 0 !important;
  min-height: 0 !important;
}
.template-container .curve-svg {
  display: block;
  margin: 0;
}
`;

/* ---------- VIDEO TEXT TIMING ---------- */
const ATTR = "data-tb-hidden";
const STYLE_ID = "tb-video-timing";

// Video template: cssCode ke --show-at / --hide-at ke hisaab se text + edit border dikhata hai.
function useVideoTextTiming(containerRef) {
  useEffect(() => {
    // Submit ke waqt body par "saved-mode" hota hai: tab sab text dikhta hai,
    // isliye download / overlay capture mein koi text gayab nahi hota.
    let style = document.getElementById(STYLE_ID);
    if (!style) {
      style = document.createElement("style");
      style.id = STYLE_ID;
      style.textContent = `body:not(.saved-mode) [${ATTR}] { visibility: hidden !important; }`;
      document.head.appendChild(style);
    }

    let frame;
    const tick = () => {
      const root = containerRef.current;
      const video = root?.querySelector("video.bg-video");

      root?.querySelectorAll(".invite-card > *").forEach((node) => {
        const css = window.getComputedStyle(node);
        const show = parseFloat(css.getPropertyValue("--show-at")) || 0;
        const hide = parseFloat(css.getPropertyValue("--hide-at")) || 0;
        const t = video?.currentTime || 0;
        // user abhi type kar raha hai to text mat chhupao
        const editing = node.matches(".editing") || node.querySelector(".editing");
        const hidden = Boolean(video) && !editing && (t < show || (hide > 0 && t >= hide));
        node.toggleAttribute(ATTR, hidden);
      });

      frame = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(frame);
  }, [containerRef]);
}

/* ---------- hook: poora logic yahan hai ---------- */
export default function useDynamicTemplate() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const templateRef = useRef(null);
  const imgRef = useRef(null);
  const fileInputRef = useRef(null);
  const afterCloseRef = useRef(null);
  const submitRef = useRef(false); // double click guard
  useVideoTextTiming(templateRef); // video template: text + edit border apne time par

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
  // Also exposed to the template CSS as --s.
  const [sizeScale, setSizeScale] = useState(1);

  const loading = templateLoading || !imageLoaded;

  const [saving, setSaving] = useState(false);
  const [videoCors, setVideoCors] = useState(true); // true = crossOrigin ke saath try, CORS na ho to false
  const [error, setError] = useState(null);
  const [errorModal, setErrorModal] = useState({ open: false, message: "" });

  const [formData, setFormData] = useState({
    eventType: "",
    name: "",
    name2: "",
    age: "",
    date: "",
    time: "",
    address: "",
    templateId,
  });

  const [templateMeta, setTemplateMeta] = useState(null);
  const [renderedHTML, setRenderedHTML] = useState("");
  const [scaledData, setScaledData] = useState(null);

  const [uploadedImage, setUploadedImage] = useState(null);
  const [originalImage, setOriginalImage] = useState(null);
  const [charCounts, setCharCounts] = useState({
    eventType: 0,
    name: 0,
    name2: 0,
    age: 0,
    address: 0,
  });
  const [formErrors, setFormErrors] = useState({
    eventType: "",
    name: "",
    name2: "",
    age: "",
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

    const parts = getDateParts(
      formData.date || fallback,
      templateMeta?.dateFormatCase || "1",
      templateMeta?.dateSplit,
    );

    const finalTime = formData.time?.trim()
      ? formData.time
      : getCurrentTimeAMPM();

    return {
      eventType: formData.eventType,
      name: applyCase(formData.name || "", templateMeta?.nameCase),
      name2: applyCase(formData.name2 || "", templateMeta?.name2Case),
      age: onlyDigits(formData.age),
      date: applyCase(parts.full, templateMeta?.dateCase || "default"),
      day: parts.day,
      month: applyCase(parts.month, templateMeta?.monthCase || "default"),
      year: parts.year,
      time: finalTime,
      borderColor: templateMeta?.borderColor,
      address: applyCase(formData.address || "", templateMeta?.addressCase),
      templateId,
      image: uploadedImage || originalImage || DefaultImageBgCircle.src,
    };
  }, [
    formData,
    templateMeta?.dateFormatCase,
    templateMeta?.dateSplit,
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

    const fields = ["eventType", "name", "name2", "age", "address"];
    const updates = {};
    const nextCounts = {};
    let needsUpdate = false;

    fields.forEach((field) => {
      // AGE: jis template mein Age nahi hai, wahan saved age ko mat chhedo
      if (field === "age" && !templateMeta.hasAge) {
        nextCounts.age = (formData.age || "").length;
        return;
      }
      const limit = parseInt(templateMeta.charLimits[field], 10);
      const value = formData[field] || "";
     if (Number.isFinite(limit) && limit > 0 && value.length > limit) {
  const trimmed =
    field === "name" || field === "name2"
      ? trimNameByWord(value, limit)
      : value.slice(0, limit);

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
        prev.age === nextCounts.age &&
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
    formData.age,
    formData.address,
    templateMeta?.charLimits,
    templateMeta?.hasAge,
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
        const bgVideoName = template.configs?.bgVideoName || "";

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

        const src = bgImageName ? `${TEMPLATE_ASSETS_BASE}/${bgImageName}` : null;
        if (!cachedSrc) {
          setImageSrc(src);
        }

        prefetchBgImage(bgImageName, `bg_${templateId}`);

        // Curved text ho to fonts pehle se base64 bana ke cache kar lo (submit fast ho)
        try {
          const urls = fontUrls ? JSON.parse(fontUrls) : [];
          if (urls.length && (jsCode || "").includes("curve")) {
            buildEmbeddedFontCss(urls).catch(() => {});
          }
        } catch {}

        setTemplateMeta({
          cssCode: cssCode || "",
          jsCode: jsCode || "",
          fontUrls: fontUrls ? JSON.parse(fontUrls) : [],
          bgImageName,
          bgVideoName,
          videoUrl: bgVideoName ? `${TEMPLATE_ASSETS_BASE}/${bgVideoName}` : "",
          charLimits: template.configs?.charLimits || {},
          dateFormatCase: template.configs?.dateFormatCase || "1",
          dateSplit: (jsCode || "").includes('class="date-day '),
          hasAge: hasAgeField(jsCode || ""),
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
        // AGE: event ke saath saved age
        const savedAge = getSavedAge(data);

        setFormData((prev) => ({
          ...prev,
          name: applyCase(data.names?.one || "", templateMeta?.nameCase),
          name2: applyCase(data.names?.two || "", templateMeta?.name2Case),
          age: savedAge,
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
          age: savedAge.length,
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
      age: onlyDigits(formData.age) || PLACEHOLDERS.age,
    };

    setRenderedHTML(
      renderTemplate(templateMeta.jsCode, payloadWithPlaceholder, formData),
    );
  }, [templateMeta?.jsCode, templatePayload, scaledData, formData]);

  /* Scale = (screen par dikh rahi width) / (template ki original width) */
  const handleImageLoad = useCallback(() => {
    if (!imgRef.current || !templateMeta?.templateInfo) return;
    const info = templateMeta.templateInfo;
    if (!info.templateWidth || !info.templateHeight) return;

    const effectiveWidth =
      templateRef.current?.clientWidth ||
      imgRef.current?.clientWidth ||
      Math.min(window.innerWidth, 480);
    const scale = effectiveWidth / info.templateWidth;

    setSizeScale(scale);

    setScaledData({
      imgHeight: scale * info.templateHeight,
      nameFontSize: scale * info.templateNameSize,
      nameLineHeight:
        scale * info.templateNameSize + info.templateNamelineHeight,
      namePosition: scale * info.templateNamePosition,
      dateTimeFontSize: scale * info.templateDateTimeSize,
      dateTimeLineHeight:
        scale * info.templateDateTimeSize + info.templateDatetimelineHeight,
      dateTimePosition: scale * info.templateDateTimePosition,
      addressFontSize: scale * info.templateAddressSize,
      addressLineHeight:
        scale * info.templateAddressSize * info.templateAddresslineHeight,
      addressPosition: scale * info.templateAddressPosition,
      imgCirclePosition: scale * info.templateCirclePosition,
      imgCircleHeight: scale * info.templateCircleHeight,
      imgCircleWidth: scale * info.templateCircleWidth,
      dayFontSize: scale * info.templatedayfontSize,
      dayPosition: scale * info.templatedayposition,
      name2FontSize: scale * (info.templateName2Size || info.templateNameSize),
      name2Position:
        scale * (info.templateName2Position || info.templateNamePosition),
      // AGE: builder ke templateAgeSize / templateAgePosition se
      ageFontSize: scale * (Number(info.templateAgeSize) || 22),
      agePosition: scale * (Number(info.templateAgePosition) || 0),
    });

    setImgBlurred(false);
    setImageLoaded(true);
  }, [templateMeta?.templateInfo]);

  // Recalculate when the screen is resized / rotated
  useEffect(() => {
    const node = templateRef.current;
    if (!node || typeof ResizeObserver === "undefined") return undefined;
    const observer = new ResizeObserver(() => {
      // preview ke time editor hidden hota hai (width 0), tab recalculate mat karo
      if (node.clientWidth) handleImageLoad();
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [handleImageLoad]);

  const handleEditableClick = useCallback(
    (field, node) => {
      // Already editing: listeners dobara add na hon
      if (node.dataset.editing === "true") return;

      const isAge = field === "age";
      const charLimit =
        parseInt(templateMeta?.charLimits?.[field], 10) || (isAge ? 3 : Infinity);

      /*
        CURVE: SVG contentEditable nahi ho sakta. Edit ke waqt plain text
        dikhate hain, blur par SVG wapas lagate hain.
      */
      const isCurved = !!node.querySelector(".curve-svg");
      const savedHTML = isCurved ? node.innerHTML : null;
      if (isCurved) {
        node.innerText = formData[field] || "";
      }

      node.contentEditable = "true";
      node.dataset.editing = "true";
      node.classList.add("editing");
      // AGE: mobile par number keyboard khule
      if (isAge) node.inputMode = "numeric";

      const placeholder = PLACEHOLDERS[field] || "";
      const isPlaceholder = node.innerText.trim() === placeholder;
      const isEmpty = !node.innerText.trim();

      if (isEmpty || isPlaceholder) {
        node.innerText = "";
      }

      node.focus();
      setCaretAtEnd(node);

      const onKeyDown = (ev) => {
        const printable =
          ev.key.length === 1 && !ev.ctrlKey && !ev.metaKey && !ev.altKey;

        // AGE: sirf number type ho
        if (isAge && printable && !/^\d$/.test(ev.key)) {
          ev.preventDefault();
          setFormErrors((prev) => ({ ...prev, age: "Age mein sirf number likho" }));
          return;
        }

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
          node.innerText = formData[field] || (isAge && !isCurved ? PLACEHOLDERS.age : "");
          node.blur();
        }
      };

      const onInput = (ev) => {
        const el = ev.target;
        const field = el.getAttribute("data-field");
        let text = el.innerText;

        // AGE: mobile keyboard se aaye non-digit characters hatao
        if (field === "age") {
          const digits = onlyDigits(text).slice(0, charLimit);
          if (digits !== text) {
            const caret = saveCaretPosition(el);
            el.innerText = digits;
            restoreCaretPosition(el, Math.min(caret, digits.length));
          }
          updateLiveSuffix(el, digits);
          setCharCounts((prev) => ({ ...prev, age: el.innerText.length }));
          return;
        }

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
        let pasted = (ev.clipboardData || window.clipboardData).getData("text");
        if (isAge) pasted = onlyDigits(pasted);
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
        } else if (isAge) {
          value = onlyDigits(value).slice(0, charLimit);
          // khaali chhoda to placeholder wapas dikhe
          if (!value && !isCurved) el.innerText = PLACEHOLDERS.age;
        } else {
          if (value.length > charLimit) value = value.slice(0, charLimit);
        }

        // CURVE: SVG wapas lagao, phir React naya text render kar dega
        if (isCurved) el.innerHTML = savedHTML;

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
      let editable = e.target.closest?.(".editable");
      if (!editable) return;
      const field = editable.dataset.field;
      if (!field) return;

      // AGE: prefix / suffix par click ho to bhi sirf number wala span edit ho
      if (field === "age" && !editable.classList.contains("age-value")) {
        const inner = editable.querySelector('[data-field="age"].age-value');
        if (inner) editable = inner;
      }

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

  // Submit ke baad jaane wala page pehle se load kar lo
  useEffect(() => {
    if (!eventId) return;
    try {
      router.prefetch(`/wonderland/invite?eventid=${eventId}`);
      router.prefetch(`/wonderland/invite?eventid=${eventId}&frompanel=true`);
    } catch {}
  }, [eventId, router]);

  useHeroImageTransform(heroTransform, setHeroTransform, fileInputRef, [
    renderedHTML,
  ]);

  const handleDownload = async (saveGate) => {
    if (!templateRef.current) throw new Error("Template not ready");

    setSaving(true);

    const node = templateRef.current;
    const hasVideo = Boolean(templateMeta?.videoUrl);

    // purani video ki URL pehle se fetch shuru karo (capture ke saath parallel),
    // taaki navigation iske liye na ruke
    const posterPromise = hasVideo ? grabVideoFrame(node) : null;
    const oldUrlPromise = hasVideo
      ? fetch(`${BASE_URL}/api/customer/event/event-invites/${eventId}`, {
          headers: { Authorization: token || "" },
          cache: "no-store",
        })
          .then((r) => r.json())
          .then((j) => j?.data?.externalTemplateVideoUrl || "")
          .catch(() => "")
      : null;

    const bgNativeW = hasVideo
      ? node.querySelector("video.bg-video")?.videoWidth || 0
      : imgRef.current?.naturalWidth || 0;
    const outW = even(Math.min(1920, Math.max(OUTPUT_WIDTH, bgNativeW)));
    const outH = even((outW * node.clientHeight) / Math.max(1, node.clientWidth));
    const renderScale = outW / Math.max(1, node.clientWidth);

    // VIDEO TIMING: capture se pehle har element ka time group mark karo
    const timings = hasVideo ? readTimings(templateMeta?.cssCode) : [];
    if (timings.length) tagTimings(node, timings);

    // CURVE: curved text ko standalone SVG image bana do
    const restoreCurves = await bakeCurvedText(
      node,
      templateMeta?.fontUrls || [],
      renderScale,
    );
    const restoreRotated = await bakeRotatedPhotos(
      node,
      renderScale,
      templateMeta?.templateInfo?.templateCircleRotate,
    );
    const restorePhotos = await bakeObjectFit(node, renderScale);

    let blob = null;
    let overlayBlob = null; // saara text (local preview ke liye)
    let serverOverlay = null; // server ke liye
    let timed = null; // local preview ki timing
    try {
      if (hasVideo) {
        // Text layer usi resolution par jis par final video banegi
        overlayBlob = await captureOverlay(node, outW);
        serverOverlay = overlayBlob;
        if (timings.length) {
          // ek ke peeche ek PNG: [hamesha wala text, time group 1, time group 2, ...]
          const parts = [];
          for (let i = 0; i <= timings.length; i++) {
            const part = await captureOverlay(node, outW, String(i));
            if (!part) throw new Error("Could not create invite video. Please try again.");
            parts.push(part);
          }
          serverOverlay = new Blob(parts, { type: "image/png" });
          timed = { parts, timings };
        }
      }
      const restoreFrame = hasVideo ? await bakeVideoFrame(node) : () => {};
      try {
        blob = await captureElementAsImage(node, [".hide-in-download"], {
          scale: renderScale,
        });
      } finally {
        restoreFrame();
      }
    } finally {
      restorePhotos();
      restoreRotated();
      restoreCurves();
    }

    if (!blob) throw new Error("Could not create invite image. Please try again.");

    // Event details ka PUT capture ke saath parallel chal raha tha, yahan confirm karo
    if (saveGate) await saveGate;

    const file = new File(
      [blob],
      `invite_${templateMeta?.bgImageName || "image"}.png`,
      { type: "image/png", lastModified: Date.now() },
    );

    const form = new FormData();
    form.append("image", file);
    form.append("userId", hostId);
    form.append("templateType", hasVideo ? "video" : "image");
    if (hasVideo && overlayBlob) {
      // VIDEO: server is overlay ko bg video ke upar jod ke MP4 banayega (background mein)
      form.append(
        "overlay",
        new File([serverOverlay], `overlay_${eventId || "invite"}.png`, { type: "image/png" }),
      );
      form.append("templateId", templateId);
      form.append("videoWidth", String(outW));
      form.append("videoHeight", String(outH));
    }

    // Upload se PEHLE local preview save karo
    let savedLocal = false;
    if (hasVideo && overlayBlob) {
      try {
        // purani video ki URL yaad rakho, taaki usko nayi video na samjhe
        const oldUrl = await oldUrlPromise;
        await savePending(eventId, {
          oldUrl,
          overlay: overlayBlob,
          timed,
          bgVideo: templateMeta.videoUrl,
          bgPosterBlob: await posterPromise, // video ki asli frame
          bgPoster: imageSrc || "", // fallback poster
          width: outW,
          height: outH,
          uploaded: false,
        });
        savedLocal = true;
      } catch (e) {
        console.warn("local preview save nahi hua", e);
      }
    }

    // Upload chalta rahega, user ko rukna nahi padega
    (async () => {
      try {
        const res = await fetchWithError(
          `${BASE_URL}/api/customer/event/event-invites/external-template/${eventId}`,
          {
            method: "PUT",
            headers: { Authorization: token || "" },
            body: form,
          },
        );
        if (!res.ok) throw new Error(`Upload status ${res.status}`);
        if (savedLocal) await updatePending(eventId, { uploaded: true });
      } catch (err) {
        console.error("Upload failed:", err);
        if (savedLocal) {
          await updatePending(eventId, { failed: true }).catch(console.warn);
        }
      }
    })();

    if (!savedLocal) {
      // image template: yaad rakho, taaki purani video na dikhe
      await savePending(eventId, { type: "image" }).catch(console.warn);
      try {
        await saveTemplate(`template_${eventId}`, await blobToDataUrl(blob));
      } catch (err) {
        console.error("Failed to save template in IndexedDB:", err);
      }
    }

    // saving true hi rehne do: page badalne tak button disabled rahe
    if (frompanel === "true") {
      router.replace(`/wonderland/invite?eventid=${eventId}&frompanel=true`);
    } else {
      router.replace(`/wonderland/invite?eventid=${eventId}`);
    }
  };

  const handleSave = async () => {
    if (submitRef.current) return; // double / triple click ignore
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

    // AGE: sirf un templates mein zaroori jinme Age element hai
    if (templateMeta?.hasAge && !onlyDigits(formData.age)) {
      errors.push("Age is required");
    }

    if (errors.length > 0) {
      setErrorModal({ open: true, message: errors.join("\n") });
      return;
    }

    submitRef.current = true;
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
      // Event details ka PUT aur image capture ek saath chalu (pehle ek ke baad ek tha)
      const savePromise = fetchWithError(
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
            // AGE: hamesha bhejo, taaki agle template mein bhi mil jaye
            age: onlyDigits(formData.age),
            eventDate: finalDate,
            eventTime: finalTime,
            location: formData.address,
          }),
        },
      ).then(async (res) => {
        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.message || "Unknown error");
        }
        return res;
      });
      savePromise.catch(() => {}); // unhandled warning na aaye, error neeche await par aayega

      await handleDownload(savePromise);
    } catch (err) {
      setErrorModal({
        open: true,
        message: err.message || "Something went wrong",
      });
      submitRef.current = false;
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
    try {
      if (templateMeta?.isBgRemove) {
        await handleBackgroundRemoval(file);
      } else {
        const url = URL.createObjectURL(file);
        setUploadedImage(url);
        setOriginalImage(url);
      }
    } catch (err) {
      console.error("Image upload failed:", err);
    }
  };

  return {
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
  };
}