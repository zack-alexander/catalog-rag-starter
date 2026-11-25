import { NextResponse } from "next/server";
import { z } from "zod";
import { SAMPLE_CATALOG } from "@/lib/catalog";
import { searchCatalog } from "@/lib/search";

const searchRequestSchema = z.object({
  query: z.string().max(400).default(""),
});

export async function POST(request: Request) {
  const json = await request.json().catch(() => null);
  const parsed = searchRequestSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid search request", issues: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const result = searchCatalog(parsed.data.query, SAMPLE_CATALOG);
  return NextResponse.json(result);
}
