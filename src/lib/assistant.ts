import type { SearchResponse } from "./types";

export interface AssistantReply {
  readonly mode: "deterministic";
  readonly model: string;
  readonly answer: string;
  readonly search: SearchResponse;
}

export function buildDeterministicSummary(search: SearchResponse): string {
  if (search.results.length === 0) {
    return `No live listings matched "${search.query}". Try relaxing a square-footage range or removing one feature constraint.`;
  }

  const lines = [
    `Found ${search.results.length} matching listing${search.results.length === 1 ? "" : "s"} grounded in the live catalog:`,
    "",
  ];

  for (const match of search.results) {
    const { item, evidence, conflicts } = match;
    const size =
      item.sqftMin === item.sqftMax
        ? `${item.sqftMin.toLocaleString()} SF`
        : `${item.sqftMin.toLocaleString()}-${item.sqftMax.toLocaleString()} SF`;
    const rationale = evidence.map((e) => e.label).join(", ");
    lines.push(
      `- ${item.name} (${item.district}) — ${size}, ${item.askingRate}, possession ${item.possession}. Rationale: ${rationale || "Live catalog listing"}.`,
    );
    for (const conflict of conflicts) {
      lines.push(
        `  Note: ${conflict.sourceLabel} cites ${conflict.brochureValue}; authoritative live catalog is ${conflict.catalogValue}.`,
      );
    }
  }

  return lines.join("\n");
}

export async function generateGroundedReply(search: SearchResponse): Promise<AssistantReply> {
  return {
    mode: "deterministic",
    model: "deterministic-engine",
    answer: buildDeterministicSummary(search),
    search,
  };
}
