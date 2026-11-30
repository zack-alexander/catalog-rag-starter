"use client";

import { useEffect, useState, type FormEvent } from "react";
import { AlertTriangle, CheckCircle2, FileText, Search } from "lucide-react";
import type { AssistantReply } from "@/lib/assistant";
import { SAMPLE_CATALOG } from "@/lib/catalog";
import { searchCatalog } from "@/lib/search";
import type { SearchResponse } from "@/lib/types";

const EXAMPLE_QUERIES = [
  "Corner around 2,500 SF with patio",
  "Vented space with loading dock",
  "Divisible 4,000-6,000 SF high ceilings",
  "Midtown transit 2,000 SF",
];

export function CatalogSearchPanel() {
  const [query, setQuery] = useState("");
  const [searchData, setSearchData] = useState<SearchResponse>(() =>
    searchCatalog("", SAMPLE_CATALOG),
  );
  const [assistant, setAssistant] = useState<AssistantReply | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const initial = new URLSearchParams(window.location.search).get("q");
    if (initial?.trim()) {
      void runQuery(initial);
    }
  }, []);

  async function runQuery(nextQuery: string) {
    setQuery(nextQuery);
    setError(null);
    setLoading(true);
    try {
      const trimmed = nextQuery.trim();
      if (!trimmed) {
        setSearchData(searchCatalog("", SAMPLE_CATALOG));
        setAssistant(null);
        return;
      }

      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: trimmed }),
      });
      if (!res.ok) {
        throw new Error(`Request failed (${res.status})`);
      }
      const payload = (await res.json()) as AssistantReply;
      setSearchData(payload.search);
      setAssistant(payload);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Search failed");
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    void runQuery(query);
  }

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-3 border-b border-[var(--border)] pb-6">
        <h1 className="font-display text-3xl font-semibold tracking-tight text-[var(--paper)] sm:text-4xl">
          Grounded Catalog Search
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-[var(--stone-bright)]">
          Deterministic ontology retrieval with optional LLM synthesis. Live catalog fields outrank
          brochures; negation guards and source conflicts stay explicit.
        </p>
      </header>

      <section className="flex flex-col gap-3">
        <form onSubmit={handleSubmit} className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[var(--stone)]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder='Try "Corner around 2,500 SF with patio"'
              className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--ink-elevated)] py-2.5 pl-10 pr-4 text-sm text-[var(--paper)] placeholder:text-[var(--stone)] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="rounded-lg bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-[var(--ink)] transition hover:brightness-110 disabled:opacity-50"
          >
            {loading ? "Searching..." : "Search"}
          </button>
        </form>

        <div className="flex flex-wrap gap-2">
          {EXAMPLE_QUERIES.map((sample) => (
            <button
              key={sample}
              type="button"
              onClick={() => void runQuery(sample)}
              className="claim-chip rounded-full border border-[var(--border-strong)] bg-[var(--ink-elevated)] px-3 py-1 text-xs text-[var(--stone-bright)]"
            >
              {sample}
            </button>
          ))}
        </div>

        {(searchData.parsed.sqft ||
          searchData.parsed.concepts.length > 0 ||
          searchData.parsed.negatedConcepts.length > 0 ||
          searchData.parsed.keywords.length > 0) && (
          <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--stone)]">
            <span>Parsed query:</span>
            {searchData.parsed.sqft && (
              <span className="rounded bg-[var(--ink-elevated)] px-2 py-0.5 text-[var(--accent)]">
                Size: {searchData.parsed.sqft.label}
              </span>
            )}
            {searchData.parsed.concepts.map((concept) => (
              <span
                key={concept}
                className="rounded bg-[var(--ink-elevated)] px-2 py-0.5 text-emerald-300"
              >
                Concept: {concept}
              </span>
            ))}
            {searchData.parsed.negatedConcepts.map((concept) => (
              <span
                key={concept}
                className="rounded bg-[var(--ink-elevated)] px-2 py-0.5 text-[var(--oxide)]"
              >
                Exclude: {concept}
              </span>
            ))}
            {searchData.parsed.keywords.map((kw) => (
              <span
                key={kw}
                className="rounded bg-[var(--ink-elevated)] px-2 py-0.5 text-[var(--paper)]"
              >
                Keyword: {kw}
              </span>
            ))}
          </div>
        )}
      </section>

      {error && (
        <div className="rounded-lg border border-[var(--oxide-dim)] bg-[rgba(224,90,60,0.12)] p-4 text-sm text-[var(--oxide)]">
          {error}
        </div>
      )}

      {assistant && (
        <section className="rounded-xl border border-[var(--border)] bg-[var(--ink-elevated)] p-5">
          <div className="mb-2 flex items-center justify-between text-xs text-[var(--stone)]">
            <span className="font-medium uppercase tracking-wider text-[var(--stone-bright)]">
              Grounded Summary
            </span>
            <span className="rounded border border-[var(--border)] bg-[var(--ink)] px-2 py-0.5">
              {assistant.mode === "llm" ? `LLM · ${assistant.model}` : "Deterministic fallback"}
            </span>
          </div>
          <div className="whitespace-pre-wrap text-sm leading-relaxed text-[var(--paper)]">
            {assistant.answer}
          </div>
        </section>
      )}

      <section className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-medium uppercase tracking-wider text-[var(--stone)]">
            Live Catalog Matches ({searchData.results.length})
          </h2>
          <span className="text-xs text-[var(--stone)]">Archived records excluded</span>
        </div>

        {searchData.results.length === 0 ? (
          <div className="rounded-xl border border-[var(--border)] bg-[var(--ink-elevated)] p-8 text-center text-sm text-[var(--stone)]">
            No live listings match every constraint in &ldquo;{searchData.query}&rdquo;.
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {searchData.results.map(({ item, evidence, conflicts }) => {
              const sizeText =
                item.sqftMin === item.sqftMax
                  ? `${item.sqftMin.toLocaleString()} SF`
                  : `${item.sqftMin.toLocaleString()}-${item.sqftMax.toLocaleString()} SF`;
              return (
                <article
                  key={item.id}
                  className="flex flex-col gap-3 rounded-xl border border-[var(--border)] bg-[var(--ink-elevated)] p-5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-base font-semibold text-[var(--paper)]">{item.name}</h3>
                      <p className="text-xs text-[var(--stone)]">
                        {item.district} · {sizeText} · {item.askingRate}
                      </p>
                    </div>
                    <span className="rounded border border-[var(--border)] bg-[var(--ink)] px-2 py-0.5 text-xs text-[var(--stone-bright)]">
                      {item.possession}
                    </span>
                  </div>

                  <p className="text-sm leading-relaxed text-[var(--stone-bright)]">{item.summary}</p>

                  {evidence.length > 0 && (
                    <div className="flex flex-col gap-1.5 border-t border-[var(--border)] pt-3">
                      <span className="text-xs font-medium text-[var(--stone)]">Match rationale</span>
                      {evidence.map((ev, idx) => (
                        <div key={`${ev.label}-${idx}`} className="flex items-start gap-2 text-xs">
                          {ev.source === "catalog" ? (
                            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                          ) : (
                            <FileText className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
                          )}
                          <span className="text-[var(--stone-bright)]">
                            <strong className="font-medium text-[var(--paper)]">{ev.label}:</strong>{" "}
                            {ev.detail}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  {conflicts.length > 0 && (
                    <div className="flex flex-col gap-1 rounded-lg border border-[rgba(230,184,77,0.35)] bg-[rgba(230,184,77,0.08)] p-3 text-xs text-[var(--warn)]">
                      {conflicts.map((conflict) => (
                        <div key={conflict.sourceLabel} className="flex items-start gap-2">
                          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--warn)]" />
                          <span>
                            Source conflict ({conflict.field}): live catalog is{" "}
                            <strong>{conflict.catalogValue}</strong>; {conflict.sourceLabel} cites{" "}
                            {conflict.brochureValue}. Live catalog takes precedence.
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
    </div>
  );
}
