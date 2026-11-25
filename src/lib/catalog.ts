import type { CatalogItem } from "./types";

/**
 * Fictional sample catalog used for local demos and unit tests.
 * Demonstrates source precedence: live catalog fields are authoritative;
 * supplemental brochure chunks add context and surface discrepancies explicitly.
 */
export const SAMPLE_CATALOG: readonly CatalogItem[] = [
  {
    id: "harbor-corner-101",
    name: "Harborview Corner Retail",
    district: "Waterfront",
    status: "live",
    sqftMin: 2650,
    sqftMax: 2650,
    askingRate: "$68 / SF NNN",
    possession: "Immediate",
    ceilingHeight: "16 ft clear",
    summary:
      "Signalized corner suite with double-height glazing, existing black iron exhaust, and permitted sidewalk cafe seating.",
    features: [
      "Corner visibility with 90 ft wrap-around frontage",
      "Second-generation restaurant with Type I hood and grease trap",
      "Approved outdoor patio seating for 28 guests",
      "2 blocks from Waterfront Transit Station",
    ],
    brochureChunks: [
      {
        id: "hc-p2",
        sourceLabel: "Harborview Flyer (2025 Q4)",
        page: 2,
        text: "Existing black iron chase runs to roof; rear service entry connects directly to shared loading dock.",
        statedSqft: 2900,
      },
    ],
  },
  {
    id: "midtown-exchange-204",
    name: "Midtown Exchange Inline",
    district: "Midtown",
    status: "live",
    sqftMin: 1800,
    sqftMax: 4400,
    askingRate: "$54 / SF NNN",
    possession: "Q3 2026",
    ceilingHeight: "14 ft clear",
    summary:
      "Divisible ground-floor retail bay directly across from Midtown Metro entrance; suited for dry goods, medical, or fast-casual non-vented concepts.",
    features: [
      "Divisible down to 1,800 SF or combinable up to 4,400 SF",
      "Non-vented warm shell delivery with dedicated HVAC",
      "Direct pedestrian frontage along Midtown Metro plaza",
    ],
    brochureChunks: [
      {
        id: "me-p1",
        sourceLabel: "Midtown Exchange Spec Sheet",
        page: 1,
        text: "High daytime office density with 14 ft clear slab-to-slab heights and rear corridor access.",
      },
    ],
  },
  {
    id: "foundry-hall-310",
    name: "Foundry Hall Pavilion",
    district: "Arts District",
    status: "live",
    sqftMin: 4200,
    sqftMax: 6100,
    askingRate: "Negotiable",
    possession: "Q4 2026",
    ceilingHeight: "18 ft clear",
    summary:
      "Adaptive-reuse corner pavilion with divisible floorplate, heavy power, grease exhaust routing, and dedicated rear loading bay.",
    features: [
      "Corner location at main Arts District intersection",
      "Divisible into 4,200 SF or 6,100 SF configurations",
      "Dedicated loading bay and 18 ft clear ceilings",
      "Pre-stubbed for grease exhaust and outdoor patio",
    ],
    brochureChunks: [
      {
        id: "fh-p3",
        sourceLabel: "Foundry Hall Offering Deck",
        page: 3,
        text: "Turn-key courtyard patio envelope with 3-phase 600A service and direct truck court loading dock.",
      },
    ],
  },
  {
    id: "northgate-studio-112",
    name: "Northgate Wellness Inline",
    district: "Northgate",
    status: "live",
    sqftMin: 2100,
    sqftMax: 2100,
    askingRate: "$46 / SF NNN",
    possession: "Immediate",
    ceilingHeight: "12 ft clear",
    summary:
      "Turn-key fitness or wellness inline suite with acoustic flooring, reception desk, and surface parking.",
    features: [
      "Second-generation studio buildout in place",
      "Non-vented retail zone (no grease exhaust permitted)",
      "Adjacent structured and surface parking",
    ],
    brochureChunks: [
      {
        id: "ng-p1",
        sourceLabel: "Northgate Leasing Brochure",
        page: 1,
        text: "Immediate move-in condition with existing locker rooms and direct parking garage elevator access.",
      },
    ],
  },
  {
    id: "archived-annex-999",
    name: "Old Wharf Annex (Archived)",
    district: "Waterfront",
    status: "archived",
    sqftMin: 3000,
    sqftMax: 3000,
    askingRate: "$50 / SF NNN",
    possession: "Leased",
    summary: "Archived record that must stay excluded from live search results.",
    features: ["Corner", "Patio", "Vented"],
    brochureChunks: [],
  },
];
