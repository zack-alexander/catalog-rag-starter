import { describe, expect, it } from "vitest";
import {
  PRICE_MATCH_CATALOG,
  matchPrice,
  parsePriceMatchInput,
  parsePriceToCents,
} from "@/lib/price-match";

describe("price parsing", () => {
  it("parses $128 and formatted dollar strings", () => {
    expect(parsePriceToCents("$128")).toBe(12800);
    expect(parsePriceToCents("$1,289.00")).toBe(128900);
    expect(parsePriceToCents("128 USD")).toBe(12800);
    expect(parsePriceToCents(128)).toBe(12800);
    expect(parsePriceToCents("79.80")).toBe(7980);
  });

  it("parses free-text clothing claims", () => {
    const claim = parsePriceMatchInput(
      "Everlane The Cashmere Crew — Heather Grey / M — $128 at Nordstrom",
    );
    expect(claim.priceCents).toBe(12800);
    expect(claim.brand).toBe("Everlane");
    expect(claim.color).toBe("Heather Grey");
    expect(claim.size).toBe("M");
    expect(claim.retailer).toBe("Nordstrom");
    expect(claim.title.toLowerCase()).toContain("cashmere");
  });

  it("does not treat possessive brand endings as size S", () => {
    const claim = parsePriceMatchInput(
      "Levi's Trucker Denim Jacket Indigo M — $78 at Macy's",
    );
    expect(claim.brand).toBe("Levi's");
    expect(claim.size).toBe("M");
    expect(claim.color).toBe("Indigo");
  });
});

describe("identity matching", () => {
  it("exact GTIN identity wins", () => {
    const claim = parsePriceMatchInput({
      title: "anything",
      priceCents: 99900,
      gtin: "00850001234567",
    });
    const res = matchPrice(claim, PRICE_MATCH_CATALOG);
    expect(res.results[0]?.product.id).toBe("everlane-cashmere-crew-heather");
    expect(res.results[0]?.matchKind).toBe("exact_identity");
    expect(res.results[0]?.confidence).toBe(1);
  });

  it("exact SKU identity wins", () => {
    const claim = parsePriceMatchInput({
      title: "noise",
      priceCents: 5000,
      sku: "LV-TRUCKER-IND-M",
    });
    const res = matchPrice(claim, PRICE_MATCH_CATALOG);
    expect(res.results[0]?.product.id).toBe("levi-trucker-denim-jacket");
    expect(res.results[0]?.matchKind).toBe("same_sku");
  });

  it("near-equivalent same brand+size beats unrelated cheaper item", () => {
    const claim = parsePriceMatchInput({
      title: "Ludlow Slim-Fit Chino Pants",
      priceCents: 5000,
      brand: "J.Crew",
      size: "32x30",
      color: "Khaki",
    });
    const res = matchPrice(claim, PRICE_MATCH_CATALOG);
    expect(res.results.length).toBeGreaterThan(0);
    expect(res.results[0]?.product.id).toBe("jcrew-ludlow-chino-32x30");
    // Uniqlo HEATTECH is cheaper live ($19.90) but unrelated — must not win
    expect(res.results[0]?.product.id).not.toBe("uniqlo-heattech-crew-black-l");
    expect(res.results[0]?.matchKind).toBe("near_equivalent");
  });

  it("excludes archived products", () => {
    const claim = parsePriceMatchInput(
      "Everlane The Cashmere Crew Heather Grey M — $98",
    );
    const res = matchPrice(claim, PRICE_MATCH_CATALOG);
    expect(res.results.every((r) => r.product.status === "live")).toBe(true);
    expect(res.results.find((r) => r.product.id === "archived-old-cashmere-crew")).toBeUndefined();
  });

  it("does not return unrelated items on price alone", () => {
    const claim = parsePriceMatchInput({
      title: "Completely unrelated widget",
      priceCents: 12800,
    });
    const res = matchPrice(claim, PRICE_MATCH_CATALOG);
    expect(res.results).toHaveLength(0);
    expect(res.emptyReason).toBeTruthy();
  });
});

describe("price decisions and conflicts", () => {
  it("match_or_beat when live is cheaper than claim", () => {
    const claim = parsePriceMatchInput({
      title: "The Cashmere Crew",
      priceCents: 14800,
      brand: "Everlane",
      size: "M",
      color: "Heather Grey",
    });
    const res = matchPrice(claim, PRICE_MATCH_CATALOG);
    const top = res.results[0];
    expect(top?.product.id).toBe("everlane-cashmere-crew-heather");
    expect(top?.decision).toBe("match_or_beat");
    expect(top?.deltaCents).toBe(12800 - 14800);
  });

  it("higher_than_ad when live is costlier than claim", () => {
    const claim = parsePriceMatchInput({
      title: "Trucker Denim Jacket",
      priceCents: 7800,
      brand: "Levi's",
      size: "M",
      color: "Indigo",
    });
    const res = matchPrice(claim, PRICE_MATCH_CATALOG);
    const top = res.results[0];
    expect(top?.product.id).toBe("levi-trucker-denim-jacket");
    expect(top?.decision).toBe("higher_than_ad");
    expect(top?.deltaCents).toBe(9800 - 7800);
  });

  it("discloses competitorAds that diverge from live shelf", () => {
    const claim = parsePriceMatchInput({
      title: "Trucker Denim Jacket Indigo",
      priceCents: 9800,
      brand: "Levi's",
      size: "M",
    });
    const res = matchPrice(claim, PRICE_MATCH_CATALOG);
    const top = res.results[0];
    expect(top?.conflicts.length).toBeGreaterThan(0);
    expect(top?.conflicts[0]?.field).toBe("price");
    expect(top?.conflicts[0]?.liveValue).toBe("$98.00");
    expect(top?.conflicts[0]?.adValue).toBe("$78.00");
    expect(top?.conflicts[0]?.sourceLabel).toMatch(/Macy/i);
  });

  it("equivalent_price when live equals claim", () => {
    const claim = parsePriceMatchInput({
      title: "The Cashmere Crew",
      priceCents: 12800,
      brand: "Everlane",
      size: "M",
    });
    const res = matchPrice(claim, PRICE_MATCH_CATALOG);
    expect(res.results[0]?.decision).toBe("equivalent_price");
    expect(res.results[0]?.deltaCents).toBe(0);
  });
});

describe("non-apparel generality", () => {
  it("matches wireless earbuds claim to the electronics sample", () => {
    const claim = parsePriceMatchInput(
      "Sony WF-1000XM5 Wireless Noise Cancelling Earbuds Black — $248 at Best Buy",
    );
    const res = matchPrice(claim, PRICE_MATCH_CATALOG);
    expect(res.results[0]?.product.id).toBe("sony-wf1000xm5-earbuds");
    expect(res.results[0]?.product.category).toBe("electronics");
    expect(res.results[0]?.decision).toBe("higher_than_ad");
    expect(res.results[0]?.conflicts.length).toBeGreaterThan(0);
  });

  it("matches cast-iron skillet claim", () => {
    const claim = parsePriceMatchInput({
      title: "Seasoned Cast Iron Skillet 10.25 Inch",
      priceCents: 3495,
      brand: "Lodge",
    });
    const res = matchPrice(claim, PRICE_MATCH_CATALOG);
    expect(res.results[0]?.product.id).toBe("lodge-cast-iron-skillet-10");
    expect(res.results[0]?.decision).toBe("match_or_beat");
  });
});
