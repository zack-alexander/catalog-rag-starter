import { NextResponse } from "next/server";
import { z } from "zod";
import {
  PRICE_MATCH_CATALOG,
  matchPrice,
  parsePriceMatchInput,
  parsePriceToCents,
} from "@/lib/price-match";
import type { PriceMatchClaim } from "@/lib/price-match";

const priceMatchRequestSchema = z
  .object({
    query: z.string().max(500).optional(),
    title: z.string().max(300).optional(),
    price: z.union([z.number(), z.string()]).optional(),
    brand: z.string().max(100).optional(),
    size: z.string().max(40).optional(),
    color: z.string().max(60).optional(),
    sku: z.string().max(80).optional(),
    gtin: z.string().max(20).optional(),
    retailer: z.string().max(100).optional(),
  })
  .refine(
    (data) => {
      if (data.query?.trim()) return true;
      return Boolean(data.title?.trim()) && data.price !== undefined && data.price !== "";
    },
    { message: "Provide either a free-text query, or title + price" },
  );

export async function POST(request: Request) {
  const json = await request.json().catch(() => null);
  const parsed = priceMatchRequestSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid price-match request — need title + price, or a free-text query",
        issues: parsed.error.flatten(),
        claim: null,
        results: [],
      },
      { status: 400 },
    );
  }

  const body = parsed.data;

  try {
    let claim: PriceMatchClaim;

    if (body.query?.trim() && !body.title?.trim()) {
      claim = parsePriceMatchInput(body.query.trim());
    } else if (body.title?.trim()) {
      const priceCents = parsePriceToCents(body.price);
      if (priceCents === null) {
        return NextResponse.json(
          {
            error: "Could not parse price — use dollars (128), \"$128\", or \"128 USD\"",
            claim: null,
            results: [],
          },
          { status: 400 },
        );
      }
      claim = parsePriceMatchInput({
        title: body.title.trim(),
        priceCents,
        brand: body.brand,
        size: body.size,
        color: body.color,
        sku: body.sku,
        gtin: body.gtin,
        retailer: body.retailer,
      });
    } else {
      // query + structured fields: prefer structured title if both present
      claim = parsePriceMatchInput(body.query!.trim());
    }

    const response = matchPrice(claim, PRICE_MATCH_CATALOG);
    return NextResponse.json(response);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to parse claim";
    return NextResponse.json(
      {
        error: message,
        claim: null,
        results: [],
        emptyReason: message,
      },
      { status: 400 },
    );
  }
}
