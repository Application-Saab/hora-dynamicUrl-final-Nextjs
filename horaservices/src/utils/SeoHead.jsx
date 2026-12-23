import Head from "next/head";
import { getDecorationCatOrganizationSchema } from "@/utils/schema";
import { getPageTitleCategory, getPageMetaDescriptionCategory } from "@/utils/Decorationcatseo";
import { getBalloonDecorationSeo } from "@/utils/balloonDecorationSeo";

// ─────────────────────────────────────────────
// SEO DATA — titles & descriptions per catValue
// ─────────────────────────────────────────────
const seoData = {
  "kids-birthday-decoration": {
    title: (location) =>
      location
        ? `Kids Birthday Balloon Decoration in ${location} by Professional Decorators, Starting at ₹1599`
        : "Kids' Birthday Balloon Decoration by Professional Decorators, Starting at ₹1599",
    description: (location) =>
      location
        ? `At Hora in ${location}, 🎉 Explore popular themes like jungle 🌴, Cocomelon 🍉, candy 🍭, unicorn 🦄, dinosaur 🦖, superhero 🦸‍♂️, princess 👑, space 🚀, pirate 🏴‍☠️, Baby Boss 👔, Barbie 💖, and cars 🚗. Book your perfect party decor today! 🎈✨`
        : "At Hora, 🎉 Explore popular themes like jungle 🌴, Cocomelon 🍉, candy 🍭, unicorn 🦄, dinosaur 🦖, superhero 🦸‍♂️, princess 👑, space 🚀, pirate 🏴‍☠️, Baby Boss 👔, Barbie 💖, and cars 🚗. Book your perfect party decor today! 🎈✨",
  },
  "birthday-decoration": {
    title: (location) =>
      location
        ? `Birthday Balloon Decoration in ${location} at Home by Professional Decorators, Starting at ₹1599`
        : "Birthday Balloon Decoration at Home by Professional Decorators, Starting at ₹1599",
    description: (location) =>
      location
        ? `Celebrate birthdays in ${location} with balloon & flower decorations by professional decorators. Customize your party and make it unforgettable! 🎉`
        : "Celebrate birthdays with balloon & flower decorations by professional decorators. Customize your party and make it unforgettable! 🎉",
  },
  "anniversary-decoration": {
    title: (location) =>
      location
        ? `Anniversary Decorations in ${location} with Balloon & Rose Petals, Starting at ₹1599`
        : "Anniversary Decorations with Balloon & Rose Petals, Starting at ₹1599",
    description: (location) =>
      location
        ? `Make your anniversary in ${location} magical with elegant balloon & rose petal decorations. Book directly online! 💖`
        : "Make your anniversary magical with elegant balloon & rose petal decorations. Book directly online! 💖",
  },
  "first-night-decoration": {
    title: (location) =>
      location
        ? `First Night Decorations in ${location} with Balloon & Rose Petals, Starting at ₹1599`
        : "First Night Decorations with Balloon & Rose Petals, Starting at ₹1599",
    description: (location) =>
      location
        ? `Make your first night in ${location} special with beautiful balloon & rose petal decorations. Book online today! 💕`
        : "Make your first night special with beautiful balloon & rose petal decorations. Book online today! 💕",
  },
  "baby-shower-decoration": {
    title: (location) =>
      location
        ? `Baby Shower in ${location} with Latest Designs by Professional Decorators, Starting at ₹1599`
        : "Baby Shower with Latest Designs by Professional Decorators, Starting at ₹1599",
    description: (location) =>
      location
        ? `Plan the perfect baby shower in ${location} with stunning balloon & floral decorations by professional decorators. Book now! 🍼`
        : "Plan the perfect baby shower with stunning balloon & floral decorations by professional decorators. Book now! 🍼",
  },
  "welcome-baby-decoration": {
    title: (location) =>
      location
        ? `Baby Welcome Decoration in ${location} at Home by Professional Decorators, Starting at ₹1599`
        : "Baby Welcome Decoration at Home by Professional Decorators, Starting at ₹1599",
    description: (location) =>
      location
        ? `Welcome your little one in ${location} with beautiful home decorations by professional decorators. Book today! 👶`
        : "Welcome your little one with beautiful home decorations by professional decorators. Book today! 👶",
  },
  "haldi-mehendi-decoration": {
    title: (location) =>
      location
        ? `Haldi Decoration in ${location} with Latest Designs, Starting at ₹1599`
        : "Haldi Decoration with Latest Designs, Starting at ₹1599",
    description: (location) =>
      location
        ? `Brighten up your Haldi ceremony in ${location} with vibrant and elegant décor! 🌼✨ Explore our stunning Haldi decoration setups.`
        : "Brighten up your Haldi ceremony with vibrant and elegant décor! 🌼✨ Explore our stunning Haldi decoration setups.",
  },
  "naming-ceremony-decoration": {
    title: (location) =>
      location
        ? `Naming Ceremony Decoration in ${location} with Latest Designs, Starting at ₹1599`
        : "Naming Ceremony Decoration with Latest Designs, Starting at ₹1599",
    description: (location) =>
      location
        ? `Celebrate your baby's naming ceremony in ${location} with beautiful & customized decorations. Book HORA today! 🎀`
        : "Celebrate your baby's naming ceremony with beautiful & customized decorations. Book HORA today! 🎀",
  },
  "nation-pride-decoration": {
    title: (location) =>
      location
        ? `Nation Pride Decoration in ${location} with Latest Designs, Starting at ₹1599`
        : "Nation Pride Decoration with Latest Designs, Starting at ₹1599",
    description: (location) =>
      location
        ? `Celebrate national pride in ${location} with patriotic balloon & flag decorations. Book HORA today! 🇮🇳`
        : "Celebrate national pride with patriotic balloon & flag decorations. Book HORA today! 🇮🇳",
  },
  "house-warming-decoration": {
    title: (location) =>
      location
        ? `House Warming Decoration in ${location} with Elegant Balloon & Flower Decor, Starting at ₹1599`
        : "House Warming Decoration with Elegant Balloon & Flower Decor, Starting at ₹1599",
    description: (location) =>
      location
        ? `Celebrate your new home in ${location} with elegant balloon & flower decorations. Book HORA today! 🏠✨`
        : "Celebrate your new home with elegant balloon & flower decorations. Book HORA today! 🏠✨",
  },
  "premium-decoration": {
    title: (location) =>
      location
        ? `Stage Decoration in ${location} with Premium Balloon & Flower Designs, Starting at ₹1599`
        : "Stage Decoration with Premium Balloon & Flower Designs, Starting at ₹1599",
    description: (location) =>
      location
        ? `Get premium stage decoration in ${location} with stunning balloon & floral designs for any occasion. Book HORA! 🌸`
        : "Get premium stage decoration with stunning balloon & floral designs for any occasion. Book HORA! 🌸",
  },
  "wedding": {
    title: (location) =>
      location
        ? `Wedding Decoration in ${location} with Stunning Balloon & Floral Designs, Starting at ₹1599`
        : "Wedding Decoration with Stunning Balloon & Floral Designs, Starting at ₹1599",
    description: (location) =>
      location
        ? `Make your wedding in ${location} unforgettable with stunning balloon & floral decorations. Book HORA today! 💍`
        : "Make your wedding unforgettable with stunning balloon & floral decorations. Book HORA today! 💍",
  },
  "wedding-decoration": {
    title: (location) =>
      location
        ? `Wedding Decoration in ${location} with Stunning Balloon & Floral Designs, Starting at ₹1599`
        : "Wedding Decoration with Stunning Balloon & Floral Designs, Starting at ₹1599",
    description: (location) =>
      location
        ? `Make your wedding in ${location} unforgettable with stunning balloon & floral decorations. Book HORA today! 💍`
        : "Make your wedding unforgettable with stunning balloon & floral decorations. Book HORA today! 💍",
  },
  "bachelorette-decoration": {
    title: (location) =>
      location
        ? `Bachelorette Party Decoration in ${location} with Trendy Balloon & Theme Decor, Starting at ₹1599`
        : "Bachelorette Party Decoration with Trendy Balloon & Theme Decor, Starting at ₹1599",
    description: (location) =>
      location
        ? `Throw the ultimate bachelorette party in ${location} with trendy balloon & theme decorations. Book HORA! 🥂`
        : "Throw the ultimate bachelorette party with trendy balloon & theme decorations. Book HORA! 🥂",
  },
  "corporate-showrooms-decoration": {
    title: (location) =>
      location
        ? `Corporate Showroom Decoration in ${location} for Product Launches & Brand Promotions, Starting at ₹1599`
        : "Corporate Showroom Decoration for Product Launches & Brand Promotions, Starting at ₹1599",
    description: (location) =>
      location
        ? `Transform your corporate showroom in ${location} with professional decoration for product launches, exhibitions & brand promotions. Book HORA today! 🏢✨`
        : "Transform your corporate showroom with professional decoration for product launches, exhibitions & brand promotions. Book HORA today! 🏢✨",
  },
  "car-decoration": {
    title: (location) =>
      location
        ? `Car Decoration in ${location} for Weddings, Engagements & Special Occasions, Starting at ₹1599`
        : "Car Decoration for Weddings, Engagements & Special Occasions, Starting at ₹1599",
    description: (location) =>
      location
        ? `Make your special moments memorable with beautiful car decoration in ${location} for weddings, engagements & anniversaries. Book HORA! 🚗🎊`
        : "Make your special moments memorable with beautiful car decoration for weddings, engagements & anniversaries. Book HORA! 🚗🎊",
  },
  "Pet-Animals-Decoration": {
    title: (location) =>
      location
        ? `Pet Animal Decoration in ${location} for Pet Birthdays, Adoption Celebrations & Parties, Starting at ₹1599`
        : "Pet Animal Decoration for Pet Birthdays, Adoption Celebrations & Parties, Starting at ₹1599",
    description: (location) =>
      location
        ? `Celebrate your furry friend in ${location} with creative pet decoration for birthdays, adoption parties & special occasions. Book HORA! 🐾🎉`
        : "Celebrate your furry friend with creative pet decoration for birthdays, adoption parties & special occasions. Book HORA! 🐾🎉",
  },
  "festivals-decoration": {
    title: (location) =>
      location
        ? `Festival Decoration in ${location} for Diwali, Holi, Christmas, New Year & More, Starting at ₹1599`
        : "Festival Decoration for Diwali, Holi, Christmas, New Year & More, Starting at ₹1599",
    description: (location) =>
      location
        ? `Light up your festivals in ${location} with stunning decoration for Diwali, Holi, Christmas, New Year & Navratri. Book HORA! 🪔🎊`
        : "Light up your festivals with stunning decoration for Diwali, Holi, Christmas, New Year & Navratri. Book HORA! 🪔🎊",
  },
  "engagement-decoration": {
    title: (location) =>
      location
        ? `Engagement Decoration in ${location} with Stage, Ring Ceremony & Couple Themes, Starting at ₹1599`
        : "Engagement Decoration with Stage, Ring Ceremony & Couple Themes, Starting at ₹1599",
    description: (location) =>
      location
        ? `Engagement Decoration in ${location} | Romantic Stage Setup, Couple Theme & Ring Ceremony Decor ✨ Book HORA for dreamy celebrations 💍🎊`
        : "Engagement Decoration | Romantic Stage Setup, Couple Theme & Ring Ceremony Decor ✨ Book HORA for dreamy celebrations 💍🎊",
  },
};

const SITE = "https://horaservices.com";

const slugify = (val) =>
  String(val || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "-");

// ─────────────────────────────────────────────
// HELPER — build location string
// ─────────────────────────────────────────────
const getLocation = (city, locality) => {
  if (locality && city) return `${locality}, ${city}`;
  if (city) return city;
  return null;
};

/** Canonical for decoration category pages */
export const buildDecorationCategoryCanonical = ({
  city,
  locality,
  catValue,
  theme,
  isBooster = false,
  parentCategory = "balloon-decoration",   // "balloon-decoration" | "wedding-decoration" etc.
} = {}) => {
  const parts = [];

  const citySlug = city ? slugify(city) : "";
  const localitySlug = locality ? slugify(locality) : "";

  if (citySlug) parts.push(citySlug);
  if (localitySlug) parts.push(localitySlug);

  if (isBooster) {
    parts.push("party-props");
  } else {
    parts.push(parentCategory);
  }


  if (catValue) parts.push(catValue);

  // Theme pages: agar URL me theme path segment hai
  // e.g. /balloon-decoration/kids-birthday-decoration/cocomelon
  // aur tum theme ko alag indexable page maante ho to uncomment:
  if (theme) parts.push(theme);

  // Default: theme filters → base category pe canonical
  // (duplicate index avoid)
  const path = "/" + parts.filter(Boolean).join("/");
  return `${SITE}${path}`;
};

// ─────────────────────────────────────────────
// HELPER — get title
// ─────────────────────────────────────────────
export const getPageTitle = (catValue, city, locality, theme) => {
  const location = getLocation(city, locality);
  const normalizedKey = Object.keys(seoData).find(
    (key) => key.toLowerCase() === (catValue || "").toLowerCase(),
  );

  const baseTitle = normalizedKey
    ? seoData[normalizedKey].title(location)
    : location
      ? `Professional Balloon & Flower Decorations for Birthdays, Parties, & Weddings in ${location} – Starting at ₹1599`
      : "Professional Balloon & Flower Decorations for Birthdays, Parties, & Weddings – Starting at ₹1599";

  // Theme pages that aren't in the SEO sheet fall back to this. The theme name
  // leads so the title is distinct from the parent category page's title —
  // identical titles across themes were part of why Google treated the theme
  // pages as duplicates of their parent.
  if (!theme) return baseTitle;

  const themeLabel = String(theme)
    .replace(/-/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());

  return `${themeLabel} Theme — ${baseTitle}`;
};

// ─────────────────────────────────────────────
// HELPER — get description
// ─────────────────────────────────────────────
export const getPageMetaDescription = (catValue, city, locality) => {
  const location = getLocation(city, locality);
  const normalizedKey = Object.keys(seoData).find(
    (key) => key.toLowerCase() === (catValue || "").toLowerCase(),
  );

  return normalizedKey
    ? seoData[normalizedKey].description(location)
    : location
      ? `Professional Balloon & Flower Decorations for Birthdays, Parties, & Weddings in ${location} – Starting at ₹1599`
      : "Professional Balloon & Flower Decorations for Birthdays, Parties, & Weddings – Starting at ₹1599";
};

// ─────────────────────────────────────────────
// MAIN COMPONENT
// ─────────────────────────────────────────────
const SeoHead = ({ catValue, city, locality, theme, isBooster = false, parentCategory = "balloon-decoration" }) => {
  console.log('%c [ theme ]', 'font-size:13px; background:pink; color:#bf2c9f;', theme)
  console.log('%c [ city ]', 'font-size:13px; background:pink; color:#bf2c9f;', city)
  console.log('%c [ catValue ]', 'font-size:13px; background:pink; color:#bf2c9f;', catValue)
  const seoCity = city;
  const seoCityName = seoCity
    ? String(seoCity).replace(/\b\w/g, (c) => c.toUpperCase())
    : null;
  const seoCitySlug = seoCity ? String(seoCity).toLowerCase().replace(/\s+/g, "-") : null;

  // SEO sheet copy (category, kids theme, city × category, city × theme)
  // takes priority; anything not in the sheet keeps the existing copy.
  const sheetSeo = isBooster
    ? null
    : getBalloonDecorationSeo({ city, locality, catValue, theme });

  const title =
    sheetSeo?.title || getPageTitleCategory(catValue, city, locality, theme);
  const description =
    sheetSeo?.description ||
    getPageMetaDescriptionCategory(catValue, city, locality, theme);

  // one source for canonical + og:url
  const canonicalUrl = buildDecorationCategoryCanonical({
    city,
    locality,
    catValue,
    theme,
    isBooster,
    parentCategory,
  });

  // Product schema
  const schemaOrg = getDecorationCatOrganizationSchema(catValue, seoCity, {
    url: canonicalUrl,
    description,
    parentCategory,
  });
  const scriptTag = JSON.stringify(schemaOrg);

  // LocalBusiness schema — city-specific for local SEO
  const localBusinessSchema = seoCityName
    ? {
        "@context": "https://schema.org",
        "@type": "LocalBusiness",
        name: "HORA Services",
        url: canonicalUrl,
        telephone: "+917338584828",
        priceRange: "₹999 - ₹39,999",
        description: description,
        areaServed: { "@type": "City", name: seoCityName },
        address: {
          "@type": "PostalAddress",
          addressLocality: seoCityName,
          addressCountry: "IN",
        },
        aggregateRating: {
          "@type": "AggregateRating",
          ratingValue: "4.5",
          reviewCount: "4566",
        },
        logo: "https://horaservices.com/api/uploads/logo-icon.png",
        image: "https://horaservices.com/api/uploads/attachment-1706520980436.png",
      }
    : null;

  // BreadcrumbList schema — derived from parentCategory so it works for
  // balloon-decoration, wedding-decoration, and any other parent category.
  const parentCategoryLabel = String(parentCategory || "balloon-decoration")
    .replace(/-/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase()); // e.g. "Balloon Decoration"

  // Global category hub URL: /balloon-decoration
  const parentCategoryUrl = `https://horaservices.com/${parentCategory}`;

  // City-specific category hub URL: /gurugram/balloon-decoration
  const cityCategoryUrl = seoCitySlug
    ? `https://horaservices.com/${seoCitySlug}/${parentCategory}`
    : null;

  const breadcrumbItems = [
    { "@type": "ListItem", position: 1, name: "Home", item: "https://horaservices.com" },
    { "@type": "ListItem", position: 2, name: parentCategoryLabel, item: parentCategoryUrl },
  ];

  const toLabel = (slug) =>
    String(slug || "").replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

  // Category page URL — the theme page's real parent. On a theme page the
  // canonical points at the theme, so the category level must not reuse it.
  const categoryPageUrl = buildDecorationCategoryCanonical({
    city,
    locality,
    catValue,
    isBooster,
    parentCategory,
  });

  if (seoCityName && cityCategoryUrl) {
    // /balloon-decoration → /[city]/balloon-decoration → [catValue] → [theme]
    breadcrumbItems.push({
      "@type": "ListItem",
      position: 3,
      name: seoCityName,
      item: cityCategoryUrl,
    });
    if (catValue) {
      breadcrumbItems.push({
        "@type": "ListItem",
        position: 4,
        name: toLabel(catValue),
        item: categoryPageUrl,
      });
    }
  } else if (catValue) {
    // No city: /balloon-decoration → [catValue] → [theme]
    breadcrumbItems.push({
      "@type": "ListItem",
      position: 3,
      name: toLabel(catValue),
      item: categoryPageUrl,
    });
  }

  // Theme is its own level. Without it the structured data said the theme
  // page *was* the category page, reinforcing Google's duplicate verdict.
  if (theme) {
    breadcrumbItems.push({
      "@type": "ListItem",
      position: breadcrumbItems.length + 1,
      name: toLabel(theme),
      item: canonicalUrl,
    });
  }

  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: breadcrumbItems,
  };

  return (
    <Head>
      <title>{title}</title>
      <meta name="description" content={description} />

      {/* one source for canonical + og:url, so they never drift apart */}
      <link rel="canonical" href={canonicalUrl} />

      <meta property="og:title" content={title} />
      <meta property="og:description" content={description} />
      <meta
        property="og:image"
        content="https://horaservices.com/api/uploads/attachment-1706520980436.png"
      />
      <meta property="og:url" content={canonicalUrl} />
      <meta property="og:type" content="website" />

      {/* Twitter Card */}
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={title} />
      <meta name="twitter:description" content={description} />
      <meta
        name="twitter:image"
        content="https://horaservices.com/api/uploads/attachment-1706520980436.png"
      />

      <meta name="robots" content="index, follow" />
      <meta name="author" content="Hora Services" />
      <link
        rel="icon"
        href="https://horaservices.com/api/uploads/logo-icon.png"
        type="image/x-icon"
      />

      {/* Product schema */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: scriptTag }}
      />

      {/* LocalBusiness schema — city-specific */}
      {localBusinessSchema && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(localBusinessSchema) }}
        />
      )}

      {/* BreadcrumbList schema */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }}
      />
    </Head>
  );
};

export default SeoHead;