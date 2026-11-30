import { KNOWN_BRANDS } from "./catalog";
import type { PriceMatchClaim } from "./types";

const COLOR_TOKENS = [
  "heather grey",
  "heather gray",
  "navy",
  "indigo",
  "khaki",
  "camel",
  "black",
  "white",
  "brown",
  "grey",
  "gray",
  "beige",
  "olive",
  "cream",
  "red",
  "blue",
  "green",
] as const;

const SIZE_LETTER = /\b(XXS|XS|S|M|L|XL|XXL|XXXL)\b/i;
const SIZE_WAIST = /\b(\d{2})\s*[x×]\s*(\d{2})\b/i;
const SIZE_NUMERIC = /\b(?:size\s*)?(\d{1,2}(?:\.\d{1,2})?)\b/i;
const SKU_TOKEN = /\b([A-Z]{2,}(?:-[A-Z0-9]+){2,})\b/;
const GTIN_TOKEN = /\b(\d{8}|\d{12}|\d{13}|\d{14})\b/;

/**
 * Parse a dollar amount from number or string forms: 128, "$128", "$1,289.00", "128 USD".
 * Returns cents, or null if no price found.
 */
export function parsePriceToCents(raw: unknown): number | null {
  if (typeof raw === "number" && Number.isFinite(raw)) {
    // Treat integers that look like dollar amounts as dollars when < 100000,
    // and values already in cents only when explicitly very large is uncommon —
    // API contract: numbers are dollars.
    return Math.round(raw * 100);
  }
  if (typeof raw !== "string") return null;

  const cleaned = raw.trim();
  if (!cleaned) return null;

  // $1,289.00 or $128
  const dollarMatch = cleaned.match(/\$\s*([\d,]+(?:\.\d{1,2})?)/);
  if (dollarMatch) {
    const dollars = Number(dollarMatch[1].replace(/,/g, ""));
    if (!Number.isFinite(dollars)) return null;
    return Math.round(dollars * 100);
  }

  // 128 USD / 128.00 USD
  const usdMatch = cleaned.match(/\b([\d,]+(?:\.\d{1,2})?)\s*USD\b/i);
  if (usdMatch) {
    const dollars = Number(usdMatch[1].replace(/,/g, ""));
    if (!Number.isFinite(dollars)) return null;
    return Math.round(dollars * 100);
  }

  // Bare number string
  const bare = cleaned.match(/^([\d,]+(?:\.\d{1,2})?)$/);
  if (bare) {
    const dollars = Number(bare[1].replace(/,/g, ""));
    if (!Number.isFinite(dollars)) return null;
    return Math.round(dollars * 100);
  }

  return null;
}

function extractBrand(text: string): string | undefined {
  const lower = text.toLowerCase();
  for (const brand of KNOWN_BRANDS) {
    if (lower.includes(brand.toLowerCase())) {
      return brand;
    }
  }
  return undefined;
}

function extractColor(text: string): string | undefined {
  const lower = text.toLowerCase();
  for (const color of COLOR_TOKENS) {
    if (lower.includes(color)) {
      // Prefer catalog-style casing for common multi-word colors
      if (color === "heather grey" || color === "heather gray") return "Heather Grey";
      return color
        .split(" ")
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(" ");
    }
  }
  return undefined;
}

function extractSize(text: string): string | undefined {
  const waist = text.match(SIZE_WAIST);
  if (waist) return `${waist[1]}x${waist[2]}`;

  // Prefer sizes next to separators / size cues so possessives like "Levi's" never win.
  const cuedLetter = text.match(
    /(?:^|[\s/—–\-|,])\s*(?:size|sz)?\s*(XXS|XS|S|M|L|XL|XXL|XXXL)\b/i,
  );
  // Require the match not to be the trailing "s" of a possessive brand (e.g. Levi's)
  if (cuedLetter) {
    const idx = cuedLetter.index ?? 0;
    const matched = cuedLetter[1];
    const before = text.slice(Math.max(0, idx - 2), idx + cuedLetter[0].indexOf(matched));
    const possessive = /[A-Za-z]'\s*$/.test(before) && matched.length === 1;
    if (!possessive) {
      // If multiple letter sizes appear, prefer the last cued one (usually "... Grey / M")
      const all = [
        ...text.matchAll(
          /(?:^|[\s/—–\-|,])\s*(?:size|sz)?\s*(XXS|XS|S|M|L|XL|XXL|XXXL)\b/gi,
        ),
      ].filter((m) => {
        const mIdx = m.index ?? 0;
        const tok = m[1];
        const prev = text.slice(Math.max(0, mIdx - 2), mIdx + m[0].indexOf(tok));
        return !(/[A-Za-z]'\s*$/.test(prev) && tok.length === 1);
      });
      const pick = all[all.length - 1];
      if (pick) return pick[1].toUpperCase();
    }
  }

  // Standalone letter size with word boundaries, still skipping possessives
  const letterMatches = [...text.matchAll(new RegExp(SIZE_LETTER.source, "gi"))].filter((m) => {
    const mIdx = m.index ?? 0;
    const prev = text.slice(Math.max(0, mIdx - 2), mIdx);
    return !(/[A-Za-z]'\s*$/.test(prev) && m[1].length === 1);
  });
  if (letterMatches.length > 0) {
    return letterMatches[letterMatches.length - 1][1].toUpperCase();
  }

  // Shoe / belt numeric sizes — only when preceded by size/cue words or slash separators
  const sizeCue = text.match(
    /(?:size|sz|\/)\s*(\d{1,2}(?:\.\d{1,2})?)\b|(?:\b(?:US|EU)\s*)(\d{1,2}(?:\.\d{1,2})?)\b/i,
  );
  if (sizeCue) return sizeCue[1] ?? sizeCue[2];

  // Trailing " — 10" style after em-dash / slash apparel patterns
  const trail = text.match(/[—–\-/]\s*(\d{1,2}(?:\.\d{1,2})?)\s*(?:at\b|$)/i);
  if (trail) return trail[1];

  // Explicit "size 10" already covered; last resort for "Black / 10"
  const slashNum = text.match(/\/\s*(\d{1,2}(?:\.\d{1,2})?)\b/);
  if (slashNum) return slashNum[1];

  void SIZE_NUMERIC;
  return undefined;
}

function extractRetailer(text: string): string | undefined {
  const atMatch = text.match(/\bat\s+([A-Z][A-Za-z0-9&.''\-\s]{1,40})(?:\s*$|\s*[.|])/);
  if (atMatch) return atMatch[1].trim();
  return undefined;
}

function stripPriceAndMeta(text: string): string {
  return text
    .replace(/\$\s*[\d,]+(?:\.\d{1,2})?/g, " ")
    .replace(/\b[\d,]+\.?\d*\s*USD\b/gi, " ")
    .replace(/\bat\s+[A-Z][A-Za-z0-9&.''\-\s]{1,40}$/i, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function isStructuredClaim(raw: unknown): raw is PriceMatchClaim {
  return (
    typeof raw === "object" &&
    raw !== null &&
    "title" in raw &&
    typeof (raw as PriceMatchClaim).title === "string" &&
    "priceCents" in raw &&
    typeof (raw as PriceMatchClaim).priceCents === "number"
  );
}

/**
 * Accept a structured claim or free-text blob like:
 * "Everlane The Cashmere Crew — Heather Grey / M — $128 at Nordstrom"
 */
export function parsePriceMatchInput(raw: string | PriceMatchClaim): PriceMatchClaim {
  if (isStructuredClaim(raw)) {
    return {
      title: raw.title.trim(),
      priceCents: raw.priceCents,
      brand: raw.brand?.trim() || undefined,
      size: raw.size?.trim() || undefined,
      color: raw.color?.trim() || undefined,
      sku: raw.sku?.trim() || undefined,
      gtin: raw.gtin?.trim() || undefined,
      retailer: raw.retailer?.trim() || undefined,
    };
  }

  if (typeof raw !== "string") {
    throw new Error("Price match input must be a string or structured claim");
  }

  const text = raw.trim();
  if (!text) {
    throw new Error("Empty price match claim");
  }

  const priceCents = parsePriceToCents(text);
  if (priceCents === null) {
    throw new Error("Could not parse a price from the claim");
  }

  const brand = extractBrand(text);
  const color = extractColor(text);
  const size = extractSize(text);
  const sku = text.match(SKU_TOKEN)?.[1];
  const gtin = text.match(GTIN_TOKEN)?.[1];
  const retailer = extractRetailer(text);

  let title = stripPriceAndMeta(text);
  // Drop trailing size/color separators for a cleaner title
  title = title
    .replace(/\s*[—–]\s*/g, " ")
    .replace(/\s*\/\s*/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!title) {
    throw new Error("Could not parse a product title from the claim");
  }

  return {
    title,
    priceCents,
    brand,
    size,
    color,
    sku,
    gtin,
    retailer,
  };
}
