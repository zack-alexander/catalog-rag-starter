export interface OntologyConcept {
  readonly id: string;
  readonly label: string;
  readonly patterns: readonly RegExp[];
  /** Explicit negation guards so e.g. "non-vented" never matches "vented". */
  readonly excludedBy?: readonly RegExp[];
}

export const DOMAIN_ONTOLOGY: readonly OntologyConcept[] = [
  {
    id: "corner",
    label: "Corner visibility",
    patterns: [/\bcorner\b/i, /\bsignalized intersection\b/i, /\bwrap-?around frontage\b/i],
    excludedBy: [/\bno\s+corner\b/i, /\bwithout\s+corner\b/i],
  },
  {
    id: "vented",
    label: "Vented / grease exhaust",
    patterns: [
      /\bvented\b/i,
      /\bventing\b/i,
      /\bgrease\s*(?:exhaust|duct|trap)\b/i,
      /\bblack\s*iron\b/i,
      /\btype\s*i\s*hood\b/i,
    ],
    excludedBy: [/\bnon-?vented\b/i, /\bno\s+venting\b/i, /\bwithout\s+venting\b/i],
  },
  {
    id: "patio",
    label: "Outdoor patio",
    patterns: [/\bpatio\b/i, /\boutdoor\s+seating\b/i, /\bsidewalk\s+cafe\b/i],
    excludedBy: [
      /\bno\s+(?:patio|outdoor\s+seating|sidewalk\s+cafe)\b/i,
      /\bwithout\s+(?:patio|outdoor\s+seating)\b/i,
      /\bindoor[- ]only\b/i,
    ],
  },
  {
    id: "divisible",
    label: "Divisible floorplate",
    patterns: [/\bdivisible\b/i, /\bsubdivisible\b/i, /\bsplit\s+suite\b/i],
    excludedBy: [/\bnot\s+divisible\b/i, /\bnon-?divisible\b/i, /\bindivisible\b/i],
  },
  {
    id: "second_gen",
    label: "Second-generation",
    patterns: [/\bsecond[- ]?gen(?:eration)?\b/i, /\b2nd[- ]?gen\b/i, /\bturn-?key\b/i],
    excludedBy: [
      /\bfirst[- ]?gen(?:eration)?\b/i,
      /\b1st[- ]?gen\b/i,
      /\bnot\s+(?:second|2nd)[- ]?gen(?:eration)?\b/i,
      /\b(?:vanilla|warm)\s+shell\b/i,
    ],
  },
  {
    id: "transit",
    label: "Transit access",
    patterns: [/\bmetro\b/i, /\bsubway\b/i, /\btransit\b/i, /\bcommuter\s+rail\b/i],
    excludedBy: [/\bno\s+(?:metro|subway|transit)\b/i, /\bwithout\s+transit\b/i],
  },
  {
    id: "loading",
    label: "Dedicated loading",
    patterns: [/\bloading\s*(?:dock|bay|zone)\b/i, /\brear\s+service\s+entry\b/i],
    excludedBy: [
      /\bno\s+loading(?:\s+(?:dock|bay|zone))?\b/i,
      /\bwithout\s+loading(?:\s+(?:dock|bay|zone))?\b/i,
    ],
  },
  {
    id: "high_ceiling",
    label: "High ceilings",
    patterns: [/\bhigh\s+ceilings?\b/i, /\b(?:1[4-9]|2\d)\s*(?:ft|')\s*ceilings?\b/i],
    excludedBy: [/\blow\s+ceilings?\b/i, /\bstandard[- ]height\s+ceilings?\b/i],
  },
];

export function textHasConcept(text: string, concept: OntologyConcept): boolean {
  if (concept.excludedBy?.some((rx) => rx.test(text))) {
    return false;
  }
  return concept.patterns.some((rx) => rx.test(text));
}

export function extractQueryConcepts(query: string): OntologyConcept[] {
  return DOMAIN_ONTOLOGY.filter((concept) => textHasConcept(query, concept));
}

/** Concepts the query explicitly negates ("no patio", "non-vented", "not divisible"). */
export function extractNegatedConcepts(query: string): OntologyConcept[] {
  return DOMAIN_ONTOLOGY.filter((concept) =>
    concept.excludedBy?.some((rx) => rx.test(query)),
  );
}
