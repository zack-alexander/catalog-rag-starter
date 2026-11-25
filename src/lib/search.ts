import { DOMAIN_ONTOLOGY, extractNegatedConcepts, extractQueryConcepts, textHasConcept } from "./ontology";
import type {
  CatalogItem,
  MatchEvidence,
  ParsedSqftConstraint,
  SearchResponse,
  SearchResult,
  SourceConflict,
} from "./types";

const SF_TOLERANCE = 0.15;

const STOP_WORDS = new Set([
  "a",
  "an",
  "and",
  "around",
  "about",
  "approx",
  "approximately",
  "at",
  "for",
  "in",
  "near",
  "of",
  "or",
  "sf",
  "sqft",
  "space",
  "spaces",
  "square",
  "feet",
  "the",
  "to",
  "with",
  "no",
  "not",
  "non",
  "without",
]);

function parseNumberToken(token: string): number {
  const cleaned = token.toLowerCase().replace(/,/g, "").trim();
  if (cleaned.endsWith("k")) {
    return Math.round(Number.parseFloat(cleaned.slice(0, -1)) * 1000);
  }
  return Math.round(Number.parseFloat(cleaned));
}

export function parseSqftConstraint(query: string): {
  constraint: ParsedSqftConstraint | null;
  strippedQuery: string;
} {
  const rangeRe =
    /(\d[\d,]*(?:\.\d+)?k?)\s*(?:-|–|to)\s*(\d[\d,]*(?:\.\d+)?k?)\s*(?:sf|sq\.?\s*ft\.?|square\s+feet)?/i;
  const rangeMatch = query.match(rangeRe);
  if (rangeMatch) {
    const a = parseNumberToken(rangeMatch[1]);
    const b = parseNumberToken(rangeMatch[2]);
    const min = Math.min(a, b);
    const max = Math.max(a, b);
    if (Number.isFinite(min) && Number.isFinite(max) && max >= 200) {
      return {
        constraint: {
          min,
          max,
          label: `${min.toLocaleString()}-${max.toLocaleString()} SF`,
        },
        strippedQuery: query.replace(rangeMatch[0], " "),
      };
    }
  }

  const singleRe =
    /(?:around|about|approx\.?|~)?\s*(\d[\d,]*(?:\.\d+)?k?)\s*(?:sf|sq\.?\s*ft\.?|square\s+feet)\b/i;
  const singleMatch = query.match(singleRe);
  if (singleMatch) {
    const target = parseNumberToken(singleMatch[1]);
    if (Number.isFinite(target) && target >= 200) {
      const min = Math.round(target * (1 - SF_TOLERANCE));
      const max = Math.round(target * (1 + SF_TOLERANCE));
      return {
        constraint: {
          min,
          max,
          label: `~${target.toLocaleString()} SF (±15%)`,
        },
        strippedQuery: query.replace(singleMatch[0], " "),
      };
    }
  }

  return { constraint: null, strippedQuery: query };
}

function extractKeywords(strippedQuery: string): string[] {
  let working = strippedQuery;
  for (const concept of DOMAIN_ONTOLOGY) {
    // Strip negated phrases whole ("no patio") before concept patterns so the
    // negation never leaves behind junk tokens like "no" or "non-".
    for (const guard of concept.excludedBy ?? []) {
      working = working.replace(new RegExp(guard.source, "gi"), " ");
    }
    for (const pattern of concept.patterns) {
      working = working.replace(new RegExp(pattern.source, "gi"), " ");
    }
  }

  return working
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .filter((token) => token.length >= 2 && !STOP_WORDS.has(token));
}

export function detectSourceConflicts(item: CatalogItem): SourceConflict[] {
  const conflicts: SourceConflict[] = [];
  for (const chunk of item.brochureChunks) {
    if (
      typeof chunk.statedSqft === "number" &&
      (chunk.statedSqft < item.sqftMin || chunk.statedSqft > item.sqftMax)
    ) {
      const catalogValue =
        item.sqftMin === item.sqftMax
          ? `${item.sqftMin.toLocaleString()} SF`
          : `${item.sqftMin.toLocaleString()}-${item.sqftMax.toLocaleString()} SF`;
      conflicts.push({
        field: "Square footage",
        catalogValue,
        brochureValue: `${chunk.statedSqft.toLocaleString()} SF`,
        sourceLabel: `${chunk.sourceLabel} (p. ${chunk.page})`,
      });
    }
  }
  return conflicts;
}

export function searchCatalog(query: string, catalog: readonly CatalogItem[]): SearchResponse {
  const trimmed = query.trim();
  const { constraint: sqft, strippedQuery } = parseSqftConstraint(trimmed);
  const queryConcepts = extractQueryConcepts(trimmed);
  const negatedConcepts = extractNegatedConcepts(trimmed);
  const keywords = extractKeywords(strippedQuery);

  const liveItems = catalog.filter((item) => item.status === "live");
  const results: SearchResult[] = [];

  for (const item of liveItems) {
    const catalogCorpus = [
      item.name,
      item.district,
      item.summary,
      item.ceilingHeight ?? "",
      ...item.features,
    ].join("\n");

    // A query that explicitly negates a feature ("no patio", "non-vented")
    // must never return listings that have it.
    const violatesNegation = negatedConcepts.some(
      (concept) =>
        textHasConcept(catalogCorpus, concept) ||
        item.brochureChunks.some((chunk) => textHasConcept(chunk.text, concept)),
    );
    if (violatesNegation) {
      continue;
    }

    const evidence: MatchEvidence[] = [];
    let score = 0;

    if (sqft) {
      const overlaps = item.sqftMax >= sqft.min && item.sqftMin <= sqft.max;
      if (!overlaps) {
        continue;
      }
      const midpoint = (sqft.min + sqft.max) / 2;
      const itemMid = (item.sqftMin + item.sqftMax) / 2;
      const closeness = Math.max(0, 1 - Math.abs(itemMid - midpoint) / Math.max(midpoint, 1));
      score += 30 + Math.round(closeness * 20);
      const sizeLabel =
        item.sqftMin === item.sqftMax
          ? `${item.sqftMin.toLocaleString()} SF`
          : `${item.sqftMin.toLocaleString()}-${item.sqftMax.toLocaleString()} SF`;
      evidence.push({
        source: "catalog",
        label: "Size match",
        detail: `Live catalog lists ${sizeLabel} (matches ${sqft.label})`,
      });
    }

    let allConceptsMatched = true;
    const matchedConcepts: string[] = [];

    for (const concept of queryConcepts) {
      const inCatalog = textHasConcept(catalogCorpus, concept);
      const explicitlyExcludedInCatalog =
        concept.excludedBy?.some((rx) => rx.test(catalogCorpus)) ?? false;

      if (inCatalog) {
        matchedConcepts.push(concept.label);
        score += 25;
        evidence.push({
          source: "catalog",
          label: concept.label,
          detail: "Confirmed in live catalog record",
        });
        continue;
      }

      if (explicitlyExcludedInCatalog) {
        allConceptsMatched = false;
        break;
      }

      const matchingChunk = item.brochureChunks.find((chunk) =>
        textHasConcept(chunk.text, concept),
      );
      if (matchingChunk) {
        matchedConcepts.push(concept.label);
        score += 18;
        evidence.push({
          source: "brochure",
          label: concept.label,
          detail: `${matchingChunk.sourceLabel}, p. ${matchingChunk.page}: "${matchingChunk.text}"`,
        });
        continue;
      }

      allConceptsMatched = false;
      break;
    }

    if (!allConceptsMatched) {
      continue;
    }

    const catalogLower = catalogCorpus.toLowerCase();
    let allKeywordsMatched = true;
    for (const keyword of keywords) {
      if (catalogLower.includes(keyword)) {
        score += 12;
        evidence.push({
          source: "catalog",
          label: `Keyword "${keyword}"`,
          detail: "Matched in live catalog fields",
        });
        continue;
      }

      const chunkHit = item.brochureChunks.find((chunk) =>
        chunk.text.toLowerCase().includes(keyword),
      );
      if (chunkHit) {
        score += 8;
        evidence.push({
          source: "brochure",
          label: `Keyword "${keyword}"`,
          detail: `${chunkHit.sourceLabel}, p. ${chunkHit.page}`,
        });
        continue;
      }

      allKeywordsMatched = false;
      break;
    }

    if (!allKeywordsMatched) {
      continue;
    }

    const conflicts = detectSourceConflicts(item);
    results.push({
      item,
      score: trimmed ? score : 10,
      matchedConcepts,
      evidence,
      conflicts,
    });
  }

  results.sort((a, b) => b.score - a.score || a.item.name.localeCompare(b.item.name));

  return {
    query: trimmed,
    parsed: {
      sqft,
      concepts: queryConcepts.map((c) => c.label),
      negatedConcepts: negatedConcepts.map((c) => c.label),
      keywords,
    },
    results,
  };
}
