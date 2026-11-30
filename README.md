# catalog-rag-starter

A reference Next.js + TypeScript starter for **grounded catalog search** and a deterministic **Price Match** playground: pairing conservative domain-ontology retrieval with optional LLM synthesis, plus clothing-first retail identity matching with live-vs-ad conflict disclosure.

![catalog-rag-starter UI showing parsed ontology constraints, deterministic grounded summary, live catalog match rationale, and explicit brochure conflict disclosure](docs/preview.png)

## Modes

The home playground toggles between:

- **Catalog Search** — existing CRE grounded search (ontology + brochure precedence).
- **Price Match** — competitor claim → identity/near-match → `$delta` + conflict disclosure. Shareable via `?mode=price-match&claim=...`.

## Why deterministic retrieval before the LLM?

Pure vector search frequently conflates negated terms (matching `non-vented` when a user asks for `vented`), hallucinates numeric constraints, or blends stale brochure figures into current inventory. This starter separates concerns:

```mermaid
flowchart LR
  Q[Natural-language query] --> P[Query Parser<br/>SF range + Ontology + Keywords]
  P --> E[Deterministic Engine<br/>Live Catalog > Brochure Chunks]
  E --> C[Conflict Detector<br/>Flags brochure vs. live drift]
  E --> A[POST /api/chat<br/>LLM synthesis or deterministic fallback]
  C --> A
```

## Price Match Engine

Clothing-first sample catalog (majority apparel) with 1–2 non-apparel SKUs (earbuds, cast-iron skillet) so generality is obvious. No auth, no database, no LLM — identity matching is fully deterministic.

```mermaid
flowchart LR
  Claim[Competitor claim<br/>title + price + optional attrs] --> Parse[parsePriceMatchInput<br/>$ / brand / size / color]
  Parse --> Match[matchPrice<br/>live-only identity scoring]
  Match --> Delta["$delta = live − claim"]
  Match --> Conflict[competitorAds ≠ live shelf]
  Delta --> API[POST /api/price-match]
  Conflict --> API
```

### Key rules

- **Live shelf is authoritative** — `livePriceCents` drives `$delta` and decisions (`match_or_beat` | `equivalent_price` | `higher_than_ad`).
- **Identity before price** — GTIN > SKU > brand + title overlap + size/color. Unrelated items are never returned just because the price is close.
- **Archived excluded** — `status !== "live"` never matches.
- **Conflict disclosure** — when `competitorAds` diverge from live shelf, results include explicit conflicts (same philosophy as CRE brochure conflicts).

## Quickstart

```bash
npm install
cp .env.example .env.local   # optional: add LLM_API_KEY for LLM synthesis
npm run dev -- -p 3457
```

Open [http://127.0.0.1:3457](http://127.0.0.1:3457) (Price Match) or [http://127.0.0.1:3457?mode=catalog](http://127.0.0.1:3457?mode=catalog) (CRE search).

## API

### Catalog search (existing)

- `POST /api/search` — `{ "query": "Corner around 2,500 SF with patio" }` → parsed constraints, ranked matches, source evidence, and source conflicts.
- `POST /api/chat` — `{ "query": "Vented space with loading dock" }` → grounded assistant response backed by `searchCatalog`.

### Price match

- `POST /api/price-match` — structured fields **or** free-text `query`.

Structured:

```bash
curl -s http://127.0.0.1:3457/api/price-match \
  -H 'content-type: application/json' \
  -d '{"title":"The Cashmere Crew","price":"$148","brand":"Everlane","size":"M","color":"Heather Grey"}'
```

Free-text claim (conflict demo — Nordstrom ad vs live shelf):

```bash
curl -s http://127.0.0.1:3457/api/price-match \
  -H 'content-type: application/json' \
  -d '{"query":"Everlane The Cashmere Crew — Heather Grey / M — $148 at Nordstrom"}'
```

Undercut conflict (Macy’s ad cheaper than live denim jacket):

```bash
curl -s http://127.0.0.1:3457/api/price-match \
  -H 'content-type: application/json' \
  -d '{"query":"Levi'\''s Trucker Denim Jacket Indigo M — $78 at Macy'\''s"}'
```

Response shape: `{ claim, results, emptyReason? }` where each result includes `matchKind`, `confidence`, `deltaCents`, `decision`, `evidence`, and `conflicts`.

## Quality checks

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

## License

MIT
