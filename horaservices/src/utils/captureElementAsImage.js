
import { toBlob } from "html-to-image";

/**
 * Captures a DOM element as PNG Blob.
 * Preserves original CSS including text stroke.
 */
export const captureElementAsImage = async (
  elementRef,
  hideSelectors = []
) => {
  if (!elementRef) return null;

  const hiddenElements = [];
  const replacements = [];

  try {
    // Hide unwanted elements temporarily
    hideSelectors.forEach((selector) => {
      const elements = elementRef.querySelectorAll(selector);

      elements.forEach((el) => {
        hiddenElements.push({
          el,
          display: el.style.display,
        });

        el.style.display = "none";
      });
    });

    // Replace textarea with styled div
    const textareas = elementRef.querySelectorAll("textarea");

    textareas.forEach((ta) => {
      const div = document.createElement("div");
      const computed = window.getComputedStyle(ta);

      const styles = [
        "fontFamily",
        "fontSize",
        "fontWeight",
        "fontStyle",
        "letterSpacing",
        "lineHeight",
        "color",
        "textAlign",
        "backgroundColor",
        "padding",
        "margin",
        "border",
        "borderRadius",
        "boxSizing",
        "textTransform",
        "textShadow",
        "webkitTextStroke",
        "whiteSpace",
        "wordBreak",
        "overflowWrap",
      ];

      styles.forEach((property) => {
        div.style[property] = computed[property];
      });

      Object.assign(div.style, {
        display: "block",
        width: `${ta.offsetWidth}px`,
        minHeight: `${ta.offsetHeight}px`,
        whiteSpace: "pre-wrap",
        overflowWrap: "break-word",
      });

      div.textContent = ta.value || ta.placeholder || "";

      ta.parentNode.insertBefore(div, ta);

      replacements.push({
        ta,
        div,
        display: ta.style.display,
      });

      ta.style.display = "none";
    });

    // Wait for fonts
    await document.fonts.ready;

    await new Promise((resolve) => setTimeout(resolve, 300));

    // Generate PNG using browser SVG rendering
    const blob = await toBlob(elementRef, {
      pixelRatio: 3,
      cacheBust: true,
      backgroundColor: null,
    });

    return blob || null;

  } catch (error) {
    console.error("Image capture failed:", error);
    return null;

  } finally {
    // Restore hidden elements
    hiddenElements.forEach(({ el, display }) => {
      el.style.display = display;
    });

    // Restore textareas
    replacements.forEach(({ ta, div, display }) => {
      div.remove();
      ta.style.display = display;
    });
  }
};
