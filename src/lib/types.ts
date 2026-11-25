export interface BrochureChunk {
  readonly id: string;
  readonly sourceLabel: string;
  readonly page: number;
  readonly text: string;
  /** Optional numeric SF claimed inside an older brochure (used to surface source conflicts). */
  readonly statedSqft?: number;
}

export interface CatalogItem {
  readonly id: string;
  readonly name: string;
  readonly district: string;
  readonly status: "live" | "hidden" | "archived";
  /** Authoritative square footage range from the live catalog. */
  readonly sqftMin: number;
  readonly sqftMax: number;
  readonly askingRate: string;
  readonly possession: string;
  readonly ceilingHeight?: string;
  readonly summary: string;
  readonly features: readonly string[];
  readonly brochureChunks: readonly BrochureChunk[];
}

export interface ParsedSqftConstraint {
  readonly min: number;
  readonly max: number;
  readonly label: string;
}

export interface SourceConflict {
  readonly field: string;
  readonly catalogValue: string;
  readonly brochureValue: string;
  readonly sourceLabel: string;
}

export interface MatchEvidence {
  readonly source: "catalog" | "brochure";
  readonly label: string;
  readonly detail: string;
}

export interface SearchResult {
  readonly item: CatalogItem;
  readonly score: number;
  readonly matchedConcepts: readonly string[];
  readonly evidence: readonly MatchEvidence[];
  readonly conflicts: readonly SourceConflict[];
}

export interface SearchResponse {
  readonly query: string;
  readonly parsed: {
    readonly sqft: ParsedSqftConstraint | null;
    readonly concepts: readonly string[];
    readonly negatedConcepts: readonly string[];
    readonly keywords: readonly string[];
  };
  readonly results: readonly SearchResult[];
}
