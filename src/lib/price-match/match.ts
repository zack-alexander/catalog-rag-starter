import type {
  PriceMatchClaim,
  PriceMatchConflict,
  PriceMatchEvidence,
  PriceMatchResponse,
  PriceMatchResult,
  PriceDecision,
  MatchKind,
  RetailProduct,
} from "./types";

function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function tokenize(text: string): Set<string> {
  const stop = new Set([
    "the",
    "a",
    "an",
    "and",
    "or",
    "of",
    "for",
    "with",
    "in",
    "at",
    "to",
  ]);
  return new Set(
    normalize(text)
      .split(" ")
      .filter((t) => t.length > 1 && !stop.has(t)),
  );
}

function tokenOverlap(a: Set<string>, b: Set<string>): { overlap: number; ratio: number } {
  if (a.size === 0 || b.size === 0) return { overlap: 0, ratio: 0 };
  let overlap = 0;
  for (const t of a) {
    if (b.has(t)) overlap += 1;
  }
  const denom = Math.min(a.size, b.size);
  return { overlap, ratio: denom === 0 ? 0 : overlap / denom };
}

function formatCents(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}

function decide(livePriceCents: number, claimPriceCents: number): PriceDecision {
  if (livePriceCents < claimPriceCents) return "match_or_beat";
  if (livePriceCents > claimPriceCents) return "higher_than_ad";
  return "equivalent_price";
}

function collectConflicts(product: RetailProduct): PriceMatchConflict[] {
  const ads = product.competitorAds ?? [];
  const conflicts: PriceMatchConflict[] = [];
  for (const ad of ads) {
    if (ad.statedPriceCents !== product.livePriceCents) {
      conflicts.push({
        field: "price",
        liveValue: formatCents(product.livePriceCents),
        adValue: formatCents(ad.statedPriceCents),
        sourceLabel: `${ad.retailer} ad${ad.note ? ` — ${ad.note}` : ""}`,
      });
    }
  }
  return conflicts;
}

interface ScoredCandidate {
  product: RetailProduct;
  confidence: number;
  matchKind: MatchKind;
  evidence: PriceMatchEvidence[];
  identitySignal: boolean;
}

function scoreProduct(claim: PriceMatchClaim, product: RetailProduct): ScoredCandidate | null {
  const evidence: PriceMatchEvidence[] = [];
  let confidence = 0;
  let matchKind: MatchKind = "similar";
  let identitySignal = false;

  const claimGtin = claim.gtin?.trim();
  const claimSku = claim.sku?.trim().toUpperCase();
  const productSku = product.sku?.toUpperCase();

  if (claimGtin && product.gtin && claimGtin === product.gtin) {
    confidence = 1;
    matchKind = "exact_identity";
    identitySignal = true;
    evidence.push({ label: "GTIN exact", detail: `GTIN ${product.gtin} matches claim` });
  } else if (claimSku && productSku && claimSku === productSku) {
    confidence = 0.97;
    matchKind = "same_sku";
    identitySignal = true;
    evidence.push({ label: "SKU exact", detail: `SKU ${product.sku} matches claim` });
  } else {
    const brandMatch =
      !!claim.brand && normalize(claim.brand) === normalize(product.brand);
    const claimTokens = tokenize(claim.title);
    // Include brand + attributes for richer title overlap
    const productTokens = tokenize(
      `${product.brand} ${product.title} ${product.attributes.join(" ")} ${product.color ?? ""} ${product.material ?? ""}`,
    );
    const { overlap, ratio } = tokenOverlap(claimTokens, productTokens);
    const strongTitle = overlap >= 2 && ratio >= 0.5;

    if (brandMatch) {
      confidence += 0.35;
      identitySignal = true;
      evidence.push({ label: "Brand", detail: `Brand ${product.brand} matches claim` });
    }

    if (strongTitle) {
      confidence += 0.35 + ratio * 0.15;
      identitySignal = true;
      evidence.push({
        label: "Title overlap",
        detail: `${overlap} shared token(s) (${Math.round(ratio * 100)}% of smaller set)`,
      });
    } else if (overlap >= 1 && ratio >= 0.35) {
      confidence += 0.2 + ratio * 0.1;
      evidence.push({
        label: "Partial title",
        detail: `${overlap} shared token(s)`,
      });
    }

    if (claim.size && product.size && normalize(claim.size) === normalize(product.size)) {
      confidence += 0.12;
      evidence.push({ label: "Size", detail: `Size ${product.size} matches` });
    }

    if (claim.color && product.color && normalize(claim.color) === normalize(product.color)) {
      confidence += 0.1;
      evidence.push({ label: "Color", detail: `Color ${product.color} matches` });
    }

    // Near-equivalent: brand + strong title + optional size/color
    if (brandMatch && strongTitle) {
      matchKind =
        (claim.size && product.size && normalize(claim.size) === normalize(product.size)) ||
        (claim.color && product.color && normalize(claim.color) === normalize(product.color))
          ? "near_equivalent"
          : "near_equivalent";
      confidence = Math.max(confidence, 0.72);
    } else if (identitySignal && confidence >= 0.55) {
      matchKind = "near_equivalent";
    } else {
      matchKind = "similar";
    }
  }

  // Require minimum identity signal — do not return unrelated items on price alone
  if (!identitySignal) {
    return null;
  }

  // Soft floor: weak similar matches need a bit more signal
  if (confidence < 0.35) {
    return null;
  }

  confidence = Math.min(1, Math.round(confidence * 1000) / 1000);

  evidence.push({
    label: "Live shelf",
    detail: `${product.brand} ${product.title} at ${formatCents(product.livePriceCents)}`,
  });

  return { product, confidence, matchKind, evidence, identitySignal };
}

/**
 * Match a competitor price claim against the live retail catalog.
 * Filters to status === "live", requires identity signal, sorts by confidence then best delta.
 */
export function matchPrice(
  claim: PriceMatchClaim,
  catalog: readonly RetailProduct[],
): PriceMatchResponse {
  const live = catalog.filter((p) => p.status === "live");
  const scored: PriceMatchResult[] = [];

  for (const product of live) {
    const candidate = scoreProduct(claim, product);
    if (!candidate) continue;

    const deltaCents = product.livePriceCents - claim.priceCents;
    scored.push({
      product,
      matchKind: candidate.matchKind,
      confidence: candidate.confidence,
      deltaCents,
      decision: decide(product.livePriceCents, claim.priceCents),
      evidence: candidate.evidence,
      conflicts: collectConflicts(product),
    });
  }

  scored.sort((a, b) => {
    if (b.confidence !== a.confidence) return b.confidence - a.confidence;
    // Best (most negative) delta first
    return a.deltaCents - b.deltaCents;
  });

  if (scored.length === 0) {
    return {
      claim,
      results: [],
      emptyReason:
        "No live catalog identity or near-matches found. Claims need a brand, strong title overlap, SKU, or GTIN — price alone is not enough.",
    };
  }

  return { claim, results: scored };
}
