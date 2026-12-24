"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import CategoryTabs from "@/components/wonderland/CategoryTabs";
import TemplateSkeleton from "@/components/wonderland/TemplateSkeleton";
import { BASE_URL, GET_ALL_TEMPLATES } from "@/utils/apiconstants";
import "./Templates.css";
import TemplateGrid from "@/components/wonderland/TemplatesGrid";
import UploadCustomTemplate from "@/components/wonderland/UploadCustomTemplate";
import { INVITE_CATEGORIES } from "@/utils/constants";
import { fetchWithError } from "@/utils/fetchWithError";
import { safeGetItem, safeGetSessionItem, safeSetSessionItem } from "@/utils/safeStorage";

// latest update (ya create) ka time
const getTime = (t) => new Date(t.updatedAt || t.createdAt || 0).getTime();

// "Baby Shower" aur "BabyShower" ko ek hi maano
const categoryKey = (value) => {
  const key = String(value || "").toLowerCase().replace(/\s+/g, "");
  return key === "namingceremony" ? "namingcermony" : key; // constants wali spelling
};

const TemplatesPage = () => {
  const router = useRouter();
  const searchParams = useSearchParams();
  const eventId = searchParams.get("eventid");
  const frompanel = searchParams.get("frompanel");

  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(true);

  const [activeCategory, setActiveCategory] = useState("Birthday");

  useEffect(() => {
    const categoryFromUrl = searchParams.get("category");

    if (categoryFromUrl) {
      setActiveCategory(categoryFromUrl);
      return;
    }

    const stored = safeGetSessionItem("activeTemplateCategory");

    if (stored) {
      setActiveCategory(stored);
    }
  }, [searchParams]);

  useEffect(() => {
    safeSetSessionItem("activeTemplateCategory", activeCategory);
  }, [activeCategory]);

  const userId =
    typeof window !== "undefined" ? safeGetItem("userID") : null;
  const token =
    typeof window !== "undefined" ? safeGetItem("token") : null;

  // Cache nahi: har baar fresh templates aate hain, naya template turant dikhe
  useEffect(() => {
    let active = true;

    // purana cache bacha ho to hata do
    try {
      window.sessionStorage.removeItem("allTemplates");
    } catch {}

    const fetchTemplates = async () => {
      try {
        const res = await fetchWithError(`${BASE_URL}${GET_ALL_TEMPLATES}`, {
          cache: "no-store",
        });
        const data = await res.json();

        if (data.error) throw new Error();
        if (active) setTemplates(data.templates || []);
      } catch (err) {
        console.error(err);
      } finally {
        if (active) setLoading(false);
      }
    };

    fetchTemplates();
    return () => {
      active = false;
    };
  }, []);

  // fixed list + templates mein lagi nayi categories
  const categories = useMemo(() => {
    const map = new Map(INVITE_CATEGORIES.map((c) => [categoryKey(c), c]));
    templates.forEach((t) => {
      const name = t.category?.trim();
      if (name && !t.isDisabled && !map.has(categoryKey(name))) {
        map.set(categoryKey(name), name);
      }
    });
    return [...map.values()];
  }, [templates]);

  const filteredTemplates = useMemo(
    () =>
      templates
        .filter(
          (template) =>
            categoryKey(template.category) === categoryKey(activeCategory) &&
            !template.isDisabled,
        )
        .sort((a, b) => getTime(b) - getTime(a)) // latest sabse upar
        // sirf "small" likha ho to small, baaki sab big
        .map((t) => ({
          ...t,
          templateSize:
            t.templateSize?.trim().toLowerCase() === "small" ? "small" : "big",
        })),
    [templates, activeCategory],
  );

  const smallTemplates = filteredTemplates.filter(
    (t) => t.templateSize === "small",
  );

  const bigTemplates = filteredTemplates.filter(
    (t) => t.templateSize === "big",
  );

  const smartOrdered = [];
  let smallIndex = 0;
  let bigIndex = 0;

  while (smallIndex < smallTemplates.length || bigIndex < bigTemplates.length) {
    // 2 small
    if (smallTemplates[smallIndex])
      smartOrdered.push(smallTemplates[smallIndex++]);
    if (smallTemplates[smallIndex])
      smartOrdered.push(smallTemplates[smallIndex++]);

    // 2 big
    if (bigTemplates[bigIndex]) smartOrdered.push(bigTemplates[bigIndex++]);
    if (bigTemplates[bigIndex]) smartOrdered.push(bigTemplates[bigIndex++]);
  }

  const handleApply = (templateId) => {
    if (!eventId) {
      alert("Missing event ID.");
      return;
    }
    // agle page ke skeleton ko pehle se shape bata do (small = chaura, big = lamba)
    const picked = filteredTemplates.find((t) => (t._id || t.id) === templateId);
    if (picked) {
      try {
        const key = `tplRatio_${templateId}`;
        // pehle se asli ratio saved ho to use mat badlo
        if (!window.localStorage.getItem(key)) {
          const ratio = picked.templateSize === "small" ? 16 / 9 : 9 / 16;
          window.localStorage.setItem(key, String(ratio));
        }
      } catch {}
    }
    if (frompanel == "true") {
      router.push(
        `/wonderland/templates/create-template?id=${eventId}&templateId=${templateId}&frompanel=true`,
      );
      return;
    }
    router.push(
      `/wonderland/templates/create-template?id=${eventId}&templateId=${templateId}`,
    );
  };

  if (loading) return <TemplateSkeleton />;

  return (
    <div className="templates-page">
      <h2 className="templates-title">Explore Themes</h2>

      <CategoryTabs
        categories={categories}
        selectedCategory={activeCategory}
        onSelectCategory={setActiveCategory}
      />

      <UploadCustomTemplate eventId={eventId} userId={userId} token={token} />

      {/* ONLY FIRST LOAD SKELETON */}
      {loading ? (
        <TemplateSkeleton />
      ) : smartOrdered.length ? (
        <TemplateGrid templates={smartOrdered} onApply={handleApply} />
      ) : (
        <p className="no-templates-text">No templates found.</p>
      )}
    </div>
  );
};

export default TemplatesPage;