import { getCityCategoryLanding } from "@/utils/Citycategorydecorationlanding";

// Convert "name-reveal-decoration" → "Name Reveal Decoration"
const slugToLabel = (slug) =>
  String(slug || "").trim().toLowerCase().replace(/-/g, " ")
    .replace(/\b\w/g, (ch) => ch.toUpperCase());

// Entries below take a city: title(city) / description(city). The same text is used
// for the national page when city is empty. A city-specific title keeps pages for
// cities without their own copy from being identical across cities.
const cityText = (city, withCity, without) => (city ? withCity(city) : without);

const defaultCategorySeo = {
  "birthday-decoration": {
    title: (city) =>
      cityText(city, (c) => `Birthday Decoration in ${c} from Rs 1,599 | HORA`,
        "Birthday Decoration at Home from Rs 1,599 | HORA Services"),
    description: (city) =>
      cityText(city,
        (c) => `Book birthday decoration at home in ${c} from Rs 1,599. Kids and adult themes, first birthday and surprise setups, same-day and midnight slots, by verified decorators.`,
        "Book birthday decoration at home from Rs 1,599. Kids and adult themes, first birthday and surprise setups, same-day and midnight slots, and verified decorators across 8 cities."),
  },
  "naming-ceremony-decoration": {
    title: (city) =>
      cityText(city, (c) => `Naming Ceremony Decoration in ${c} from Rs 1,599 | HORA`,
        "Naming Ceremony Decoration from Rs 1,599 | HORA"),
    description: (city) =>
      cityText(city,
        (c) => `Book naming ceremony and namkaran decoration at home in ${c} from Rs 1,599. Name reveal backdrops, decorated cradle, and traditional or balloon themes, by verified decorators.`,
        "Book naming ceremony and namkaran decoration at home from Rs 1,599. Name reveal backdrops, decorated cradle, and traditional or balloon themes, by verified decorators across 8 cities."),
  },
  "welcome-baby-decoration": {
    title: (city) =>
      cityText(city, (c) => `Welcome Baby Decoration in ${c} from Rs 1,599 | HORA`,
        "Welcome Baby Decoration at Home from Rs 1,599 | HORA"),
    description: (city) =>
      cityText(city,
        (c) => `Book welcome baby decoration at home in ${c} from Rs 1,599. Entrance welcomes, baby name backdrops, room setups, and boy or girl themes, by verified decorators.`,
        "Book welcome baby decoration at home from Rs 1,599. Entrance welcomes, baby name backdrops, room setups, and boy or girl themes, by verified decorators across 8 cities."),
  },
  "baby-shower-decoration": {
    title: (city) =>
      cityText(city, (c) => `Baby Shower Decoration in ${c} from Rs 1,599 | HORA`,
        "Baby Shower Decoration at Home from Rs 1,599 | HORA"),
    description: (city) =>
      cityText(city,
        (c) => `Book baby shower decoration at home in ${c} from Rs 1,599. Godh bharai and seemantham setups, a decorated mum-to-be seat, themes and flowers, by verified decorators.`,
        "Book baby shower decoration at home from Rs 1,599. Godh bharai and seemantham setups, a decorated mum-to-be seat, themes and flowers, by verified decorators across 8 cities."),
  },
  "anniversary-decoration": {
    title: (city) =>
      cityText(city, (c) => `Anniversary Decoration in ${c} from Rs 1,599 | HORA`,
        "Anniversary Decoration at Home from Rs 1,599 | HORA"),
    description: (city) =>
      cityText(city,
        (c) => `Book anniversary decoration at home in ${c} from Rs 1,599. Romantic room setups, candlelight dinners, surprise and midnight slots, and milestone 25th and 50th designs.`,
        "Book anniversary decoration at home from Rs 1,599. Romantic room setups, candlelight dinners, surprise and midnight slots, and milestone 25th and 50th designs, in 8 cities."),
  },
  "wedding": {
    title: (city) =>
      cityText(city, (c) => `Wedding Decoration in ${c} for Every Function | HORA`,
        "Wedding Decoration for Every Function | HORA Services"),
    description: (city) =>
      cityText(city,
        (c) => `Book wedding decoration in ${c} with HORA, one partner for every function: haldi, mehndi, mandap, stage, entrance, lighting and reception. Home to banquet.`,
        "Book wedding decoration with HORA, one partner coordinating every function, from haldi, mehndi and the mandap to the stage, entrance, lighting and reception. Home to banquet, in 8 cities."),
  },
  "wedding-decoration": {
    title: (city) =>
      cityText(city, (c) => `Wedding Decoration in ${c} for Every Function | HORA`,
        "Wedding Decoration for Every Function | HORA Services"),
    description: (city) =>
      cityText(city,
        (c) => `Book wedding decoration in ${c} with HORA, one partner for every function: haldi, mehndi, mandap, stage, entrance, lighting and reception. Home to banquet.`,
        "Book wedding decoration with HORA, one partner coordinating every function, from haldi, mehndi and the mandap to the stage, entrance, lighting and reception. Home to banquet, in 8 cities."),
  },

   // ── Wedding sub-categories ───────────────────────────────────────────────
   // title is a function so city can be injected: "Mandap Decoration in Mumbai"
   "mandap-decoration": {
     title: (city) => city
       ? `Mandap Decoration in ${city} from Rs 1,599 | HORA Services`
       : "Mandap Decoration from Rs 1,599 | HORA Services",
     description: "Book mandap decoration from Rs 1,599. Floral, draping and themed mandap setups for Hindu, Punjabi and South Indian weddings. Same-day setup by verified HORA decorators.",
   },
   "reception-decoration": {
     title: (city) => city
       ? `Reception Decoration in ${city} from Rs 1,599 | HORA Services`
       : "Reception Decoration from Rs 1,599 | HORA Services",
     description: "Book reception decoration from Rs 1,599. Stage, backdrop and table setups for wedding receptions. Balloon, floral and luxury designs by verified HORA decorators.",
   },
   "sangeet-decoration": {
     title: (city) => city
       ? `Sangeet Decoration in ${city} from Rs 1,599 | HORA Services`
       : "Sangeet Decoration from Rs 1,599 | HORA Services",
     description: "Book sangeet decoration from Rs 1,599. Colourful backdrops, dance floor lighting and themed setups. Same-day setup by verified HORA decorators.",
   },
   "mehendi-decoration": {
     title: (city) => city
       ? `Mehndi Decoration in ${city} from Rs 1,599 | HORA Services`
       : "Mehndi Decoration from Rs 1,599 | HORA Services",
     description: "Book mehndi decoration from Rs 1,599. Floral swings, yellow and green themes, and outdoor setups. Same-day setup by verified HORA decorators.",
   },
   "haldi-decoration": {
     title: (city) => city
       ? `Haldi Decoration in ${city} from Rs 1,599 | HORA Services`
       : "Haldi Decoration from Rs 1,599 | HORA Services",
     description: "Book haldi decoration from Rs 1,599. Marigold, sunflower and turmeric-theme setups for home and banquet. Same-day setup by verified HORA decorators.",
   },
   "haldi-mehendi-decoration": {
     title: (city) => city
       ? `Haldi Mehndi Decoration in ${city} from Rs 1,599 | HORA Services`
       : "Haldi Mehndi Decoration from Rs 1,599 | HORA Services",
     description: "Book haldi mehndi decoration from Rs 1,599. Combined floral and yellow-green setups for home or banquet. Same-day setup by verified HORA decorators.",
   },
   "engagement-decoration": {
     title: (city) => city
       ? `Engagement Decoration in ${city} from Rs 1,599 | HORA Services`
       : "Engagement Decoration from Rs 1,599 | HORA Services",
     description: "Book engagement decoration from Rs 1,599. Ring ceremony backdrops, arches and stage setups. Same-day and midnight slots by verified HORA decorators.",
   },
   "wedding-car-decoration": {
     title: (city) => city
       ? `Wedding Car Decoration in ${city} from Rs 1,599 | HORA Services`
       : "Wedding Car Decoration from Rs 1,599 | HORA Services",
     description: "Book wedding car decoration from Rs 1,599. Floral, ribbon and theme-based setups for baraat and wedding exits. Same-day setup by verified HORA decorators.",
   },
   "bachelorette-decoration": {
     title: (city) => city
       ? `Bachelorette Party Decoration in ${city} from Rs 1,599 | HORA Services`
       : "Bachelorette Party Decoration from Rs 1,599 | HORA Services",
     description: "Book bachelorette party decoration from Rs 1,599. Bride-to-be backdrops, balloons and props. Same-day setup by verified decorators.",
   },
   "premium-decoration": {
     title: (city) => city
       ? `Premium Stage Decoration in ${city} from Rs 1,599 | HORA Services`
       : "Premium Stage Decoration from Rs 1,599 | HORA Services",
     description: "Book premium stage decoration from Rs 1,599. Luxury balloon, floral and draping setups for weddings, receptions and corporate events. Verified HORA decorators.",
   },
 };

const genericFallback = {
  title: "Balloon Decoration at Home from Rs 1,599 | HORA Services",
  description:
    "Book balloon decoration at home from Rs 1,599. Real setups with prices, same-day and midnight slots, and verified decorators across 8 cities. Arch, wall, ring and themed designs.",
};

export const getPageTitleCategory = (catValue, city, locality, theme) => {
  const catKey = catValue?.toLowerCase();
  const catLabel = catKey ? slugToLabel(catKey) : "";

  // Theme pages must never share a title with their parent category page.
  // The SEO sheet (balloonDecorationSeo.json) covers most of them and is
  // applied before this helper is reached, but any theme outside the sheet
  // used to fall through to the parent's title verbatim — which is part of
  // why Search Console reported the theme pages as duplicates.
  if (theme) {
    const themeLabel = slugToLabel(String(theme).toLowerCase());
    const base = catLabel || "Balloon Decoration";
    return city
      ? `${themeLabel} ${base} in ${city} | HORA`
      : `${themeLabel} ${base} at Home | HORA`;
  }

  if (city) {
    // 1. Specific city+category override table takes top priority
    const cityData = getCityCategoryLanding(catValue, city);
    if (cityData?.title) return cityData.title;
  }

  // 2. Default entry — call as function (city-aware) or use plain string
  const entry = defaultCategorySeo[catKey];
  if (entry) {
    return typeof entry.title === "function"
      ? entry.title(city || null)
      : entry.title;
  }

  // 3. Auto-generate from slug so new categories always get a clean title
  if (catKey) {
    return city ? `${catLabel} in ${city} | HORA` : `${catLabel} at Home | HORA`;
  }

  return genericFallback.title;
};

export const getPageMetaDescriptionCategory = (catValue, city, locality, theme) => {
  const catKey = catValue?.toLowerCase();

  // Same reasoning as the title: a theme page outside the SEO sheet must not
  // reuse its parent category page's meta description.
  if (theme) {
    const themeLabel = slugToLabel(String(theme).toLowerCase());
    const base = (catKey ? slugToLabel(catKey) : "Balloon Decoration").toLowerCase();
    const where = city ? ` in ${city}` : " at home";
    return `Book ${themeLabel} ${base}${where} from Rs 1,599. Browse real ${themeLabel} setups with photos and prices, personalised name boards, and same-day or midnight slots by verified HORA decorators.`;
  }

  if (city) {
    const cityData = getCityCategoryLanding(catValue, city);
    if (cityData?.metaDescription) return cityData.metaDescription;
  }

  const entry = defaultCategorySeo[catKey];
  if (entry) {
    return typeof entry.description === "function"
      ? entry.description(city || null)
      : entry.description;
  }

  // 3. Auto-generate from slug so new categories always get a clean description
  if (catKey) {
    const label = slugToLabel(catKey).toLowerCase();
    return city
      ? `Book ${label} at home in ${city} from Rs 1,599. Same-day setup by verified HORA decorators.`
      : `Book ${label} at home from Rs 1,599. Same-day setup by verified HORA decorators across 8 cities.`;
  }

  return genericFallback.description;
};