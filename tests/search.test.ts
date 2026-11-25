import { describe, expect, it } from "vitest";
import { buildDeterministicSummary } from "@/lib/assistant";
import { SAMPLE_CATALOG } from "@/lib/catalog";
import { DOMAIN_ONTOLOGY, textHasConcept } from "@/lib/ontology";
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
