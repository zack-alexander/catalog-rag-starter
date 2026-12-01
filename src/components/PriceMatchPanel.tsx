"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
  Equal,
  Tag,
} from "lucide-react";
import type { PriceMatchResponse, PriceMatchResult } from "@/lib/price-match";

const EXAMPLE_CLAIMS = [
  {
    label: "Cashmere crew @ Nordstrom",
    claim: "Everlane The Cashmere Crew — Heather Grey / M — $148 at Nordstrom",
  },
  {
    label: "Denim jacket undercut",
    claim: "Levi's Trucker Denim Jacket Indigo M — $78 at Macy's",
  },
  {
    label: "Sony earbuds conflict",
    claim: "Sony WF-1000XM5 Wireless Earbuds Black — $248 at Best Buy",
  },
  {
    label: "Running shoe SKU",
    claim: "On Cloudrunner Black size 10 — $160",
  },
];

function formatMoney(cents: number): string {
  const sign = cents < 0 ? "-" : "";
  return `${sign}$${(Math.abs(cents) / 100).toFixed(2)}`;
}

function formatDelta(cents: number): string {
  if (cents === 0) return "$0.00";
  const sign = cents > 0 ? "+" : "-";
  return `${sign}$${(Math.abs(cents) / 100).toFixed(2)}`;
}

function matchKindLabel(kind: PriceMatchResult["matchKind"]): string {
  switch (kind) {
    case "exact_identity":
      return "Exact identity";
    case "same_sku":
      return "Same SKU";
    case "near_equivalent":
      return "Near equivalent";
    default:
      return "Similar";
  }
}

function decisionMeta(decision: PriceMatchResult["decision"]) {
  switch (decision) {
    case "match_or_beat":
      return {
        label: "Match or beat",
        icon: ArrowDownRight,
        className: "text-[var(--accent)] border-[rgba(30,200,193,0.35)] bg-[rgba(30,200,193,0.1)]",
      };
    case "higher_than_ad":
      return {
        label: "Higher than ad",
        icon: ArrowUpRight,
        className: "text-[var(--oxide)] border-[rgba(224,90,60,0.35)] bg-[rgba(224,90,60,0.1)]",
      };
    default:
      return {
        label: "Equivalent price",
        icon: Equal,
        className: "text-[var(--stone-bright)] border-[var(--border-strong)] bg-[var(--ink)]",
      };
  }
}

function syncUrl(claimText: string) {
  const params = new URLSearchParams(window.location.search);
  params.set("mode", "price-match");
  if (claimText.trim()) {
    params.set("claim", claimText.trim());
  } else {
    params.delete("claim");
  }
  const next = `${window.location.pathname}?${params.toString()}`;
  window.history.replaceState(null, "", next);
}

export function PriceMatchPanel() {
  const [claimText, setClaimText] = useState("");
  const [title, setTitle] = useState("");
  const [price, setPrice] = useState("");
  const [brand, setBrand] = useState("");
  const [size, setSize] = useState("");
  const [color, setColor] = useState("");
  const [showStructured, setShowStructured] = useState(false);
  const [usedFreeText, setUsedFreeText] = useState(false);
  const [data, setData] = useState<PriceMatchResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const resultsRef = useRef<HTMLElement | null>(null);

  const runClaim = useCallback(async (opts: {
    query?: string;
    title?: string;
    price?: string;
    brand?: string;
    size?: string;
    color?: string;
    fromFreeText: boolean;
  }) => {
    setLoading(true);
    setError(null);
    setHasSubmitted(true);
    setUsedFreeText(opts.fromFreeText);
    try {
      const body =
        opts.query?.trim()
          ? { query: opts.query.trim() }
          : {
              title: opts.title?.trim() ?? "",
              price: opts.price?.trim() ?? "",
              brand: opts.brand?.trim() || undefined,
              size: opts.size?.trim() || undefined,
              color: opts.color?.trim() || undefined,
            };

      const res = await fetch("/api/price-match", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const payload = (await res.json()) as PriceMatchResponse & { error?: string };
      if (!res.ok) {
        throw new Error(payload.error ?? `Request failed (${res.status})`);
      }
      setData(payload);
      if (opts.query) {
        setClaimText(opts.query);
        syncUrl(opts.query);
      } else {
        const composed = [opts.brand, opts.title, opts.color, opts.size, opts.price]
          .filter(Boolean)
          .join(" ");
        syncUrl(composed);
      }
      requestAnimationFrame(() => {
        resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Price match failed");
      setData(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const claim = params.get("claim");
    const titleParam = params.get("title");
    const priceParam = params.get("price");
    if (claim?.trim()) {
      setClaimText(claim);
      void runClaim({ query: claim, fromFreeText: true });
    } else if (titleParam?.trim() && priceParam?.trim()) {
      setTitle(titleParam);
      setPrice(priceParam);
      setShowStructured(true);
      void runClaim({ title: titleParam, price: priceParam, fromFreeText: false });
    }
  }, [runClaim]);

  function handleFreeTextSubmit(event: FormEvent) {
    event.preventDefault();
    if (!claimText.trim()) return;
    void runClaim({ query: claimText, fromFreeText: true });
  }

  function handleStructuredSubmit(event: FormEvent) {
    event.preventDefault();
    void runClaim({ title, price, brand, size, color, fromFreeText: false });
  }

  function applyExample(claim: string) {
    setClaimText(claim);
    void runClaim({ query: claim, fromFreeText: true });
  }

  return (
    <div className="flex flex-col gap-10">
      <header className="flex flex-col gap-4 pt-2">
        <p className="font-display text-sm font-semibold uppercase tracking-[0.2em] text-[var(--accent)]">
          catalog-rag-starter
        </p>
        <h1 className="font-display max-w-xl text-4xl font-bold leading-[1.05] tracking-tight text-[var(--paper)] sm:text-5xl">
          Price Match Engine
        </h1>
        <p className="max-w-lg text-base leading-relaxed text-[var(--stone-bright)]">
          Paste a competitor claim — clothing-first, any retail SKU. We identity-match the live
          catalog, compute <span className="text-[var(--accent)]">$delta</span>, and surface
          live-vs-ad conflicts.
        </p>
      </header>

      <section className="flex flex-col gap-4">
        <form onSubmit={handleFreeTextSubmit} className="flex flex-col gap-3">
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-medium uppercase tracking-wider text-[var(--stone)]">
              Competitor claim
            </span>
            <textarea
              value={claimText}
              onChange={(e) => setClaimText(e.target.value)}
              placeholder="Everlane The Cashmere Crew — Heather Grey / M — $148 at Nordstrom"
              rows={3}
              className="resize-y rounded-lg border border-[var(--border-strong)] bg-[var(--ink-elevated)] px-3.5 py-2.5 text-sm text-[var(--paper)] placeholder:text-[var(--stone)] focus:border-[var(--accent)] focus:outline-none"
            />
          </label>
          <button
            type="submit"
            disabled={loading || !claimText.trim()}
            className="mt-1 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[var(--accent)] px-5 py-3 text-sm font-semibold text-[var(--ink)] transition hover:brightness-110 disabled:opacity-50 sm:w-auto"
          >
            <Tag className="h-4 w-4" />
            {loading ? "Matching…" : "Match price"}
          </button>
        </form>

        <div className="flex flex-col gap-2">
          <span className="text-xs font-medium uppercase tracking-wider text-[var(--stone)]">
            Example claims
          </span>
          <div className="flex flex-wrap gap-2">
            {EXAMPLE_CLAIMS.map((ex) => (
              <button
                key={ex.label}
                type="button"
                onClick={() => applyExample(ex.claim)}
                className="claim-chip rounded-full border border-[var(--border-strong)] bg-[var(--ink-elevated)] px-3 py-1.5 text-xs text-[var(--stone-bright)]"
              >
                {ex.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-3 border-t border-[var(--border)] pt-4">
          <button
            type="button"
            onClick={() => setShowStructured((open) => !open)}
            className="inline-flex items-center gap-1.5 self-start text-xs font-medium uppercase tracking-wider text-[var(--stone)] transition hover:text-[var(--stone-bright)]"
            aria-expanded={showStructured}
          >
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform ${showStructured ? "rotate-180" : ""}`}
            />
            Or enter structured fields
          </button>

          {showStructured && (
            <form onSubmit={handleStructuredSubmit} className="flex flex-col gap-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="flex flex-col gap-1.5 sm:col-span-2">
                  <span className="text-xs font-medium uppercase tracking-wider text-[var(--stone)]">
                    Product title
                  </span>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="The Cashmere Crew"
                    className="rounded-lg border border-[var(--border-strong)] bg-[var(--ink-elevated)] px-3.5 py-2.5 text-sm text-[var(--paper)] placeholder:text-[var(--stone)] focus:border-[var(--accent)] focus:outline-none"
                    required
                  />
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-medium uppercase tracking-wider text-[var(--stone)]">
                    Claimed price
                  </span>
                  <input
                    type="text"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    placeholder="$128 or 128"
                    className="rounded-lg border border-[var(--border-strong)] bg-[var(--ink-elevated)] px-3.5 py-2.5 text-sm text-[var(--paper)] placeholder:text-[var(--stone)] focus:border-[var(--accent)] focus:outline-none"
                    required
                  />
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-medium uppercase tracking-wider text-[var(--stone)]">
                    Brand (optional)
                  </span>
                  <input
                    type="text"
                    value={brand}
                    onChange={(e) => setBrand(e.target.value)}
                    placeholder="Everlane"
                    className="rounded-lg border border-[var(--border-strong)] bg-[var(--ink-elevated)] px-3.5 py-2.5 text-sm text-[var(--paper)] placeholder:text-[var(--stone)] focus:border-[var(--accent)] focus:outline-none"
                  />
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-medium uppercase tracking-wider text-[var(--stone)]">
                    Size (optional)
                  </span>
                  <input
                    type="text"
                    value={size}
                    onChange={(e) => setSize(e.target.value)}
                    placeholder="M / 32x30 / 10"
                    className="rounded-lg border border-[var(--border-strong)] bg-[var(--ink-elevated)] px-3.5 py-2.5 text-sm text-[var(--paper)] placeholder:text-[var(--stone)] focus:border-[var(--accent)] focus:outline-none"
                  />
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-medium uppercase tracking-wider text-[var(--stone)]">
                    Color (optional)
                  </span>
                  <input
                    type="text"
                    value={color}
                    onChange={(e) => setColor(e.target.value)}
                    placeholder="Heather Grey"
                    className="rounded-lg border border-[var(--border-strong)] bg-[var(--ink-elevated)] px-3.5 py-2.5 text-sm text-[var(--paper)] placeholder:text-[var(--stone)] focus:border-[var(--accent)] focus:outline-none"
                  />
                </label>
              </div>
              <button
                type="submit"
                disabled={loading}
                className="mt-1 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-[var(--border-strong)] bg-[var(--ink-elevated)] px-5 py-3 text-sm font-semibold text-[var(--paper)] transition hover:border-[var(--accent)] disabled:opacity-50 sm:w-auto"
              >
                <Tag className="h-4 w-4" />
                {loading ? "Matching…" : "Match structured claim"}
              </button>
            </form>
          )}
        </div>
      </section>

      {error && (
        <div className="pm-fade rounded-lg border border-[var(--oxide-dim)] bg-[rgba(224,90,60,0.12)] p-4 text-sm text-[var(--oxide)]">
          {error}
        </div>
      )}

      {loading && (
        <div className="pm-fade flex items-center gap-3 text-sm text-[var(--stone)]">
          <span className="pm-loading-dot inline-block h-2 w-2 rounded-full bg-[var(--accent)]" />
          Matching claim against live catalog…
        </div>
      )}

      {!loading && !hasSubmitted && !error && (
        <div className="pm-fade rounded-xl border border-dashed border-[var(--border-strong)] bg-[rgba(20,25,31,0.5)] p-8 text-center text-sm text-[var(--stone)]">
          Enter a competitor claim or pick an example. Apparel is the sample majority; earbuds and
          cookware prove the matcher is retail-general.
        </div>
      )}

      {!loading && data && (
        <section ref={resultsRef} className="flex flex-col gap-4">
          <div className="pm-enter flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="font-display text-lg font-semibold text-[var(--paper)]">
                Matches ({data.results.length})
              </h2>
              <p className="text-xs text-[var(--stone)]">
                Claim: {data.claim.brand ? `${data.claim.brand} · ` : ""}
                {data.claim.title}
                {data.claim.size ? ` · ${data.claim.size}` : ""}
                {data.claim.color ? ` · ${data.claim.color}` : ""} ·{" "}
                {formatMoney(data.claim.priceCents)}
                {usedFreeText ? (
                  <span className="block truncate opacity-70 sm:inline sm:before:content-['_|_']">
                    parsed from free text
                  </span>
                ) : null}
              </p>
            </div>
            <span className="text-xs text-[var(--stone)]">Sorted by confidence, then best $delta</span>
          </div>

          {data.results.length === 0 ? (
            <div className="pm-enter pm-enter-delay-1 rounded-xl border border-[var(--border)] bg-[var(--ink-elevated)] p-8 text-center text-sm text-[var(--stone)]">
              {data.emptyReason ?? "No live identity or near-matches for this claim."}
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {data.results.map((result, index) => {
                const meta = decisionMeta(result.decision);
                const Icon = meta.icon;
                const delayClass =
                  index === 0
                    ? "pm-enter-delay-1"
                    : index === 1
                      ? "pm-enter-delay-2"
                      : "pm-enter-delay-3";
                return (
                  <article
                    key={result.product.id}
                    className={`pm-enter ${delayClass} pm-result-card flex flex-col gap-3 rounded-xl border border-[var(--border)] bg-[var(--ink-elevated)] p-5`}
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="flex flex-col gap-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-display text-lg font-semibold text-[var(--paper)]">
                            {result.product.brand} {result.product.title}
                          </h3>
                          <span className="rounded border border-[var(--border)] bg-[var(--ink)] px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-[var(--accent)]">
                            {matchKindLabel(result.matchKind)}
                          </span>
                          <span className="rounded border border-[var(--border)] px-2 py-0.5 text-[10px] uppercase tracking-wider text-[var(--stone)]">
                            {result.product.category}
                          </span>
                        </div>
                        <p className="text-xs text-[var(--stone)]">
                          {[result.product.size, result.product.color, result.product.sku]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-semibold ${meta.className}`}
                        >
                          <Icon className="h-3.5 w-3.5" />
                          {meta.label}
                        </span>
                        <span
                          className={`font-display text-xl font-bold tabular-nums ${
                            result.deltaCents <= 0 ? "text-[var(--accent)]" : "text-[var(--oxide)]"
                          }`}
                        >
                          {formatDelta(result.deltaCents)}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
                      <div>
                        <div className="text-[10px] uppercase tracking-wider text-[var(--stone)]">
                          Live shelf
                        </div>
                        <div className="font-semibold tabular-nums text-[var(--paper)]">
                          {formatMoney(result.product.livePriceCents)}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] uppercase tracking-wider text-[var(--stone)]">
                          Claim price
                        </div>
                        <div className="font-semibold tabular-nums text-[var(--stone-bright)]">
                          {formatMoney(data.claim.priceCents)}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] uppercase tracking-wider text-[var(--stone)]">
                          Confidence
                        </div>
                        <div className="font-semibold tabular-nums text-[var(--paper)]">
                          {Math.round(result.confidence * 100)}%
                        </div>
                      </div>
                    </div>

                    <p className="text-sm text-[var(--stone-bright)]">{result.product.summary}</p>

                    {result.evidence.length > 0 && (
                      <div className="flex flex-col gap-1.5 border-t border-[var(--border)] pt-3">
                        <span className="text-xs font-medium text-[var(--stone)]">Evidence</span>
                        {result.evidence.map((ev, idx) => (
                          <div key={`${ev.label}-${idx}`} className="flex items-start gap-2 text-xs">
                            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
                            <span className="text-[var(--stone-bright)]">
                              <strong className="font-medium text-[var(--paper)]">{ev.label}:</strong>{" "}
                              {ev.detail}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    {result.conflicts.length > 0 && (
                      <div className="flex flex-col gap-1.5 rounded-lg border border-[rgba(230,184,77,0.35)] bg-[rgba(230,184,77,0.08)] p-3 text-xs text-[var(--warn)]">
                        {result.conflicts.map((conflict) => (
                          <div key={conflict.sourceLabel} className="flex items-start gap-2">
                            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                            <span>
                              Live vs ad conflict ({conflict.field}): shelf is{" "}
                              <strong>{conflict.liveValue}</strong>; {conflict.sourceLabel} states{" "}
                              {conflict.adValue}. Live shelf is authoritative.
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
