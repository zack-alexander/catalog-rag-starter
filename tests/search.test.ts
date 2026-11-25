import { describe, expect, it, vi } from "vitest";
import { buildDeterministicSummary, generateGroundedReply } from "@/lib/assistant";
import { SAMPLE_CATALOG } from "@/lib/catalog";
import {
  DOMAIN_ONTOLOGY,
  extractNegatedConcepts,
  extractQueryConcepts,
  textHasConcept,
} from "@/lib/ontology";
import { detectSourceConflicts, parseSqftConstraint, searchCatalog } from "@/lib/search";

describe("ontology negation guards", () => {
  it("prevents non-vented listings from matching vented queries", () => {
    const vented = DOMAIN_ONTOLOGY.find((c) => c.id === "vented")!;
    expect(textHasConcept("Existing black iron grease exhaust", vented)).toBe(true);
    expect(textHasConcept("Non-vented warm shell retail bay", vented)).toBe(false);
    expect(textHasConcept("No venting permitted in this zone", vented)).toBe(false);
  });
});

describe("square footage parsing", () => {
  it("applies +/-15% tolerance to single target queries", () => {
    const { constraint } = parseSqftConstraint("Corner around 3,000 SF");
    expect(constraint).not.toBeNull();
    expect(constraint?.min).toBe(2550);
    expect(constraint?.max).toBe(3450);
  });

  it("parses explicit k-shorthand ranges", () => {
    const { constraint } = parseSqftConstraint("Divisible 4k-6k SF");
    expect(constraint?.min).toBe(4000);
    expect(constraint?.max).toBe(6000);
  });
});

describe("deterministic catalog search & source precedence", () => {
  it("excludes archived records from live search", () => {
    const res = searchCatalog("", SAMPLE_CATALOG);
    expect(res.results.every((r) => r.item.status === "live")).toBe(true);
    expect(res.results.find((r) => r.item.id === "archived-annex-999")).toBeUndefined();
  });

  it("matches concept + SF tolerance + discloses brochure SF conflict", () => {
    const res = searchCatalog("Corner around 2,500 SF with patio", SAMPLE_CATALOG);
    expect(res.results).toHaveLength(1);
    const top = res.results[0];
    expect(top.item.id).toBe("harbor-corner-101");
    expect(top.matchedConcepts).toEqual(
      expect.arrayContaining(["Corner visibility", "Outdoor patio"]),
    );
    expect(top.conflicts).toHaveLength(1);
    expect(top.conflicts[0].catalogValue).toBe("2,650 SF");
    expect(top.conflicts[0].brochureValue).toBe("2,900 SF");
  });

  it("uses brochure evidence when catalog lacks a secondary concept", () => {
    const res = searchCatalog("Vented loading dock", SAMPLE_CATALOG);
    const ids = res.results.map((r) => r.item.id);
    expect(ids).toContain("harbor-corner-101");
    expect(ids).toContain("foundry-hall-310");
    expect(ids).not.toContain("midtown-exchange-204");
    expect(ids).not.toContain("northgate-studio-112");
  });

  it("produces grounded fallback summaries without external API keys", () => {
    const search = searchCatalog("Midtown transit", SAMPLE_CATALOG);
    const summary = buildDeterministicSummary(search);
    expect(summary).toContain("Midtown Exchange Inline");
    expect(detectSourceConflicts(search.results[0].item)).toHaveLength(0);
  });
});

describe("negation handling", () => {
  it("does not extract a concept the query negates", () => {
    expect(extractQueryConcepts("no patio")).toHaveLength(0);
    expect(extractQueryConcepts("not divisible")).toHaveLength(0);
    expect(extractQueryConcepts("non-vented space")).toHaveLength(0);
    expect(extractNegatedConcepts("no patio").map((c) => c.id)).toEqual(["patio"]);
    expect(extractNegatedConcepts("not divisible").map((c) => c.id)).toEqual(["divisible"]);
  });

  it("leaves no junk keywords behind negated phrases", () => {
    expect(searchCatalog("no patio", SAMPLE_CATALOG).parsed.keywords).toEqual([]);
    expect(searchCatalog("non-vented space", SAMPLE_CATALOG).parsed.keywords).toEqual([]);
    expect(searchCatalog("without loading dock", SAMPLE_CATALOG).parsed.keywords).toEqual([]);
  });

  it("excludes listings that have a feature the query negates", () => {
    const res = searchCatalog("no patio", SAMPLE_CATALOG);
    expect(res.parsed.negatedConcepts).toContain("Outdoor patio");
    const ids = res.results.map((r) => r.item.id);
    expect(ids).toContain("midtown-exchange-204");
    expect(ids).toContain("northgate-studio-112");
    expect(ids).not.toContain("harbor-corner-101");
    expect(ids).not.toContain("foundry-hall-310");
  });

  it("keeps positive constraints working alongside negations", () => {
    const res = searchCatalog("not divisible corner around 2,500 SF", SAMPLE_CATALOG);
    expect(res.parsed.concepts).toEqual(["Corner visibility"]);
    expect(res.parsed.negatedConcepts).toEqual(["Divisible floorplate"]);
    const ids = res.results.map((r) => r.item.id);
    expect(ids).toContain("harbor-corner-101");
    expect(ids).not.toContain("foundry-hall-310");
  });

  it("falls back deterministically when the LLM endpoint is unreachable", async () => {
    process.env.LLM_API_KEY = "test-key";
    process.env.LLM_BASE_URL = "http://127.0.0.1:9/v1";
    vi.stubGlobal(
      "fetch",
      vi.fn().mockRejectedValue(new TypeError("fetch failed")),
    );
    try {
      const search = searchCatalog("Midtown transit", SAMPLE_CATALOG);
      const reply = await generateGroundedReply(search);
      expect(reply.mode).toBe("deterministic-fallback");
      expect(reply.answer).toContain("Midtown Exchange Inline");
    } finally {
      delete process.env.LLM_API_KEY;
      delete process.env.LLM_BASE_URL;
      vi.unstubAllGlobals();
    }
  });
});
