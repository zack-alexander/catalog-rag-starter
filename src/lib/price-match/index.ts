export { PRICE_MATCH_CATALOG, KNOWN_BRANDS } from "./catalog";
export { parsePriceMatchInput, parsePriceToCents } from "./parse";
export { matchPrice } from "./match";
export type {
  ProductCategory,
  RetailProduct,
  PriceMatchClaim,
  PriceMatchResult,
  PriceMatchResponse,
  PriceMatchEvidence,
  PriceMatchConflict,
  MatchKind,
  PriceDecision,
  CompetitorAd,
} from "./types";
