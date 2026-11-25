import { NextResponse } from "next/server";
import { z } from "zod";
import { generateGroundedReply } from "@/lib/assistant";
import { SAMPLE_CATALOG } from "@/lib/catalog";
import { searchCatalog } from "@/lib/search";

const chatRequestSchema = z.object({
  query: z.string().trim().min(1).max(400),
});

export async function POST(request: Request) {
  const json = await request.json().catch(() => null);
  const parsed = chatRequestSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Query must be a non-empty string up to 400 characters" },
      { status: 400 },
    );
  }

  const search = searchCatalog(parsed.data.query, SAMPLE_CATALOG);
  const reply = await generateGroundedReply(search);
  return NextResponse.json(reply);
}
