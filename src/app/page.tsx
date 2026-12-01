"use client";

import { useEffect, useState } from "react";
import { CatalogSearchPanel } from "@/components/CatalogSearchPanel";
import { PriceMatchPanel } from "@/components/PriceMatchPanel";

type PlaygroundMode = "catalog" | "price-match";

function readModeFromUrl(): PlaygroundMode {
  if (typeof window === "undefined") return "price-match";
  const mode = new URLSearchParams(window.location.search).get("mode");
  if (mode === "catalog" || mode === "search") return "catalog";
  if (mode === "price-match" || mode === "price") return "price-match";
  // Default: price-match when claim present, else catalog for backward compat with ?q=
  const params = new URLSearchParams(window.location.search);
  if (params.get("claim") || params.get("title")) return "price-match";
  if (params.get("q")) return "catalog";
  return "price-match";
}

export default function HomePage() {
  const [mode, setMode] = useState<PlaygroundMode>("price-match");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setMode(readModeFromUrl());
    setReady(true);
  }, []);

  function switchMode(next: PlaygroundMode) {
    setMode(next);
    const params = new URLSearchParams(window.location.search);
    params.set("mode", next);
    if (next === "catalog") {
      params.delete("claim");
    } else {
      params.delete("q");
    }
    const qs = params.toString();
    window.history.replaceState(null, "", qs ? `?${qs}` : window.location.pathname);
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col gap-8 px-5 py-8 sm:py-12">
      <nav className="flex flex-wrap items-center justify-between gap-4">
        <div className="font-display text-sm font-bold tracking-tight text-[var(--paper)]">
          catalog-rag-starter
        </div>
        <div
          className="inline-flex rounded-full border border-[var(--border-strong)] bg-[var(--ink-elevated)] p-1"
          role="tablist"
          aria-label="Playground mode"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === "catalog"}
            onClick={() => switchMode("catalog")}
            className={`mode-toggle-btn rounded-full px-3.5 py-1.5 text-xs font-semibold tracking-wide ${
              mode === "catalog"
                ? "bg-[var(--paper)] text-[var(--ink)]"
                : "text-[var(--stone)] hover:text-[var(--paper)]"
            }`}
          >
            Catalog Search
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "price-match"}
            onClick={() => switchMode("price-match")}
            className={`mode-toggle-btn rounded-full px-3.5 py-1.5 text-xs font-semibold tracking-wide ${
              mode === "price-match"
                ? "bg-[var(--accent)] text-[var(--ink)]"
                : "text-[var(--stone)] hover:text-[var(--paper)]"
            }`}
          >
            Price Match
          </button>
        </div>
      </nav>

      {!ready ? (
        <div className="h-40 animate-pulse rounded-xl bg-[var(--ink-elevated)]" />
      ) : mode === "price-match" ? (
        <PriceMatchPanel />
      ) : (
        <CatalogSearchPanel />
      )}
    </main>
  );
}
