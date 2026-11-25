import type { SearchResponse } from "./types";

export interface AssistantReply {
  readonly mode: "llm" | "deterministic-fallback";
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
      `- **${item.name}** (${item.district}) — ${size}, ${item.askingRate}, possession ${item.possession}. Rationale: ${rationale || "Live catalog listing"}.`,
    );
    for (const conflict of conflicts) {
      lines.push(
        `  *Note:* ${conflict.sourceLabel} cites ${conflict.brochureValue}; authoritative live catalog is ${conflict.catalogValue}.`,
      );
    }
  }

  return lines.join("\n");
}

export async function generateGroundedReply(search: SearchResponse): Promise<AssistantReply> {
  const apiKey = process.env.LLM_API_KEY?.trim();
  const baseUrl = (process.env.LLM_BASE_URL?.trim() || "https://api.openai.com/v1").replace(
    /\/+$/,
    "",
  );
  const model = process.env.LLM_MODEL?.trim() || "gpt-4o-mini";

  if (!apiKey) {
    return {
      mode: "deterministic-fallback",
      model: "deterministic-engine",
      answer: buildDeterministicSummary(search),
      search,
    };
  }

  const context = JSON.stringify(
    search.results.map((r) => ({
      id: r.item.id,
      name: r.item.name,
      district: r.item.district,
      sqft: [r.item.sqftMin, r.item.sqftMax],
      askingRate: r.item.askingRate,
      possession: r.item.possession,
      evidence: r.evidence,
      conflicts: r.conflicts,
    })),
    null,
    2,
  );

  let response: Response;
  try {
    response = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      // Degrade to the deterministic summary instead of hanging the request
      // when the configured endpoint is slow or unreachable.
      signal: AbortSignal.timeout(15_000),
      body: JSON.stringify({
        model,
        temperature: 0.2,
        messages: [
          {
            role: "system",
            content:
              "You are a grounded catalog assistant. Cite only facts present in the provided tool results. Live catalog values always take precedence over brochure excerpts; disclose any listed source conflicts verbatim.",
          },
          {
            role: "user",
            content: `Query: ${search.query}\n\nTool results (search_catalog):\n${context}`,
          },
        ],
      }),
    });
  } catch {
    return {
      mode: "deterministic-fallback",
      model: "deterministic-engine",
      answer: buildDeterministicSummary(search),
      search,
    };
  }

  if (!response.ok) {
    return {
      mode: "deterministic-fallback",
      model: "deterministic-engine",
      answer: buildDeterministicSummary(search),
      search,
    };
  }

  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const answer = data.choices?.[0]?.message?.content?.trim() || buildDeterministicSummary(search);

  return {
    mode: "llm",
    model,
    answer,
    search,
  };
}
