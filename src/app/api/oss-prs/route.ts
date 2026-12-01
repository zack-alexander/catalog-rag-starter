import { NextResponse } from "next/server";
import { GithubError } from "@/lib/oss-prs/github";
import { openSwrSite482Pr } from "@/lib/oss-prs/open-swr-482";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function GET() {
  return NextResponse.json({
    ghTokenConfigured: Boolean(process.env.GH_TOKEN),
  });
}

export async function POST(request: Request) {
  const token = process.env.GH_TOKEN;
  if (!token) {
    return NextResponse.json(
      { error: "GH_TOKEN is not configured" },
      { status: 503 },
    );
  }

  const json = (await request.json().catch(() => null)) as {
    target?: unknown;
  } | null;
  const target = json?.target;
  if (target !== "swr-site-482") {
    return NextResponse.json(
      { error: "Only target 'swr-site-482' is supported" },
      { status: 400 },
    );
  }

  try {
    const result = await openSwrSite482Pr(token);
    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof GithubError) {
      return NextResponse.json(
        { error: err.message, status: err.status, body: err.body.slice(0, 800) },
        { status: 502 },
      );
    }
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
