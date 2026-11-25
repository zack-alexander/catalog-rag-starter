"use client";

import { useEffect, useState, type FormEvent } from "react";
import { AlertTriangle, CheckCircle2, FileText, Search, Sparkles } from "lucide-react";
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

export default function HomePage() {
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
    <main className="mx-auto flex max-w-5xl flex-col gap-8 px-5 py-10">
      <header className="flex flex-col gap-3 border-b border-zinc-800 pb-6">
        <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-zinc-400">
          <Sparkles className="h-3.5 w-3.5 text-sky-400" />
          <span>catalog-rag-starter</span>
        </div>
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-100 sm:text-3xl">
          Grounded Catalog Search &amp; Source-Precedence RAG
        </h1>
        <p className="max-w-3xl text-sm leading-relaxed text-zinc-400">
          Pairs deterministic ontology retrieval with optional LLM synthesis. Live catalog fields
          always outrank supplemental brochures, negation guards prevent false positives (e.g.{" "}
          <code className="rounded bg-zinc-900 px-1.5 py-0.5 text-zinc-200">non-vented</code>{" "}
          never matches{" "}
          <code className="rounded bg-zinc-900 px-1.5 py-0.5 text-zinc-200">vented</code>), and
          source discrepancies are surfaced explicitly.
        </p>
      </header>

      <section className="flex flex-col gap-3">
        <form onSubmit={handleSubmit} className="flex gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-zinc-500" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder='Try "Corner around 2,500 SF with patio" or "Vented loading dock"'
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 py-2.5 pl-10 pr-4 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-sky-500 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="rounded-lg bg-sky-500 px-4 py-2.5 text-sm font-medium text-zinc-950 transition hover:bg-sky-400 disabled:opacity-50"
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
              className="rounded-full border border-zinc-800 bg-zinc-900/70 px-3 py-1 text-xs text-zinc-300 transition hover:border-zinc-700 hover:text-zinc-100"
            >
              {sample}
            </button>
          ))}
        </div>

        {(searchData.parsed.sqft ||
          searchData.parsed.concepts.length > 0 ||
          searchData.parsed.negatedConcepts.length > 0 ||
          searchData.parsed.keywords.length > 0) && (
          <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
            <span>Parsed query:</span>
            {searchData.parsed.sqft && (
              <span className="rounded bg-zinc-900 px-2 py-0.5 text-sky-300">
                Size: {searchData.parsed.sqft.label}
              </span>
            )}
            {searchData.parsed.concepts.map((concept) => (
              <span key={concept} className="rounded bg-zinc-900 px-2 py-0.5 text-emerald-300">
                Concept: {concept}
              </span>
            ))}
            {searchData.parsed.negatedConcepts.map((concept) => (
              <span key={concept} className="rounded bg-zinc-900 px-2 py-0.5 text-red-300">
                Exclude: {concept}
              </span>
            ))}
            {searchData.parsed.keywords.map((kw) => (
              <span key={kw} className="rounded bg-zinc-900 px-2 py-0.5 text-zinc-200">
                Keyword: {kw}
              </span>
            ))}
          </div>
        )}
      </section>

      {error && (
        <div className="rounded-lg border border-red-900/60 bg-red-950/40 p-4 text-sm text-red-200">
          {error}
        </div>
      )}

      {assistant && (
        <section className="rounded-xl border border-zinc-800 bg-zinc-950 p-5">
          <div className="mb-2 flex items-center justify-between text-xs text-zinc-400">
            <span className="font-medium uppercase tracking-wider text-zinc-300">
              Grounded Summary
            </span>
            <span className="rounded border border-zinc-800 bg-zinc-900 px-2 py-0.5">
              {assistant.mode === "llm" ? `LLM · ${assistant.model}` : "Deterministic fallback"}
            </span>
          </div>
          <div className="whitespace-pre-wrap text-sm leading-relaxed text-zinc-200">
            {assistant.answer}
          </div>
        </section>
      )}

      <section className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-medium uppercase tracking-wider text-zinc-400">
            Live Catalog Matches ({searchData.results.length})
          </h2>
          <span className="text-xs text-zinc-500">Archived records excluded automatically</span>
        </div>

        {searchData.results.length === 0 ? (
          <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-8 text-center text-sm text-zinc-400">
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
                  className="flex flex-col gap-3 rounded-xl border border-zinc-800 bg-zinc-950 p-5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-base font-semibold text-zinc-100">{item.name}</h3>
                      <p className="text-xs text-zinc-400">
                        {item.district} · {sizeText} · {item.askingRate}
                      </p>
                    </div>
                    <span className="rounded border border-zinc-800 bg-zinc-900 px-2 py-0.5 text-xs text-zinc-300">
                      {item.possession}
                    </span>
                  </div>

                  <p className="text-sm leading-relaxed text-zinc-300">{item.summary}</p>

                  {evidence.length > 0 && (
                    <div className="flex flex-col gap-1.5 border-t border-zinc-800/80 pt-3">
                      <span className="text-xs font-medium text-zinc-400">Match rationale</span>
                      {evidence.map((ev, idx) => (
                        <div key={`${ev.label}-${idx}`} className="flex items-start gap-2 text-xs">
                          {ev.source === "catalog" ? (
                            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                          ) : (
                            <FileText className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-400" />
                          )}
                          <span className="text-zinc-300">
                            <strong className="font-medium text-zinc-100">{ev.label}:</strong>{" "}
                            {ev.detail}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  {conflicts.length > 0 && (
                    <div className="flex flex-col gap-1 rounded-lg border border-amber-900/60 bg-amber-950/30 p-3 text-xs text-amber-200">
                      {conflicts.map((conflict) => (
                        <div key={conflict.sourceLabel} className="flex items-start gap-2">
                          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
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
    </main>
  );
}
