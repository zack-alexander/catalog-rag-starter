export type ProductCategory =
  | "tops"
  | "bottoms"
  | "outerwear"
  | "footwear"
  | "accessories"
  | "electronics"
  | "home"
  | "other";

export interface CompetitorAd {
  readonly retailer: string;
  readonly statedPriceCents: number;
  readonly note?: string;
}

export interface RetailProduct {
  readonly id: string;
  readonly title: string;
  readonly brand: string;
  readonly category: ProductCategory;
  readonly status: "live" | "hidden" | "archived";
  /** Authoritative shelf price in cents. */
  readonly livePriceCents: number;
  readonly currency: "USD";
  readonly sku?: string;
  readonly gtin?: string;
  readonly size?: string;
  readonly color?: string;
  readonly material?: string;
  readonly attributes: readonly string[];
  readonly summary: string;
  /** Optional competitor ads used to demo live-vs-ad price conflicts. */
  readonly competitorAds?: readonly CompetitorAd[];
}

export interface PriceMatchClaim {
  readonly title: string;
  readonly priceCents: number;
  readonly brand?: string;
  readonly size?: string;
  readonly color?: string;
  readonly sku?: string;
  readonly gtin?: string;
  readonly retailer?: string;
}

export type MatchKind = "exact_identity" | "same_sku" | "near_equivalent" | "similar";

export type PriceDecision = "match_or_beat" | "higher_than_ad" | "equivalent_price";

export interface PriceMatchEvidence {
  readonly label: string;
  readonly detail: string;
}

export interface PriceMatchConflict {
  readonly field: string;
  readonly liveValue: string;
  readonly adValue: string;
  readonly sourceLabel: string;
}

export interface PriceMatchResult {
  readonly product: RetailProduct;
  readonly matchKind: MatchKind;
  readonly confidence: number;
  /** livePriceCents - claim.priceCents (negative = we are cheaper / beat the ad). */
  readonly deltaCents: number;
  readonly decision: PriceDecision;
  readonly evidence: readonly PriceMatchEvidence[];
  readonly conflicts: readonly PriceMatchConflict[];
}

export interface PriceMatchResponse {
  readonly claim: PriceMatchClaim;
  readonly results: readonly PriceMatchResult[];
  readonly emptyReason?: string;
}
