export function dateFormatter(dateString, caseNo) {
  if (!dateString) return "";

  const date = new Date(dateString);
  const day = String(date.getDate()).padStart(2, "0");
  const monthNum = String(date.getMonth() + 1).padStart(2, "0");
  const year = date.getFullYear();
  const month = (locale, style = "long") =>
    date.toLocaleDateString(locale, { month: style });

  switch (String(caseNo)) {
    case "1": return `${month("en-US")} ${day}, ${year}`; // January 05, 2024
    case "2": return `${day} ${month("en-GB")} ${year}`; // 05 January 2024
    case "3": return `${day} ${month("en-GB")}`; // 05 January
    case "4": return { full: `${day}.${monthNum}.${year}`, day, month: monthNum, year }; // 05.12.2024
    case "5": return `${month("en-GB")} ${day}`; // January 05
    case "6": return { day, month: month("en-GB"), year }; // long month, parts
    case "7": return { day, month: month("en-GB", "short"), year }; // short month, parts
    default: return "";
  }
}

/*
  Day / month / year as separate parts for EVERY format (used by the builder's
  "alag alag" mode). Formats without a year (3, 5) give an empty year.
*/
export function splitDateParts(dateString, caseNo) {
  if (!dateString) return { day: "", month: "", year: "" };

  const date = new Date(dateString);
  const day = String(date.getDate()).padStart(2, "0");
  const monthLong = date.toLocaleDateString("en-GB", { month: "long" });
  const year = String(date.getFullYear());

  switch (String(caseNo)) {
    case "3":
    case "5": return { day, month: monthLong, year: "" };
    case "4": return { day, month: String(date.getMonth() + 1).padStart(2, "0"), year };
    case "7": return { day, month: date.toLocaleDateString("en-GB", { month: "short" }), year };
    default: return { day, month: monthLong, year }; // 1, 2, 6
  }
}

export function timeFormatter(timeString, caseNo) {
  return timeString;
}