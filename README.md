# catalog-rag-starter

Next.js + TypeScript starter with two playgrounds:

1. **Grounded catalog search** for commercial real estate: ontology parsing, live listings ranked over brochure text, deterministic grounded summary.
2. **Price Match** for retail claims: match the product first, then compare the claimed price to the live shelf and surface ad conflicts.

![catalog-rag-starter UI showing parsed ontology constraints, deterministic grounded summary, live catalog match rationale, and explicit brochure conflict disclosure](docs/preview.png)

## Modes

Toggle on the home page:

- **Catalog Search** — CRE search with ontology constraints and brochure precedence.
- **Price Match** — competitor claim → identity / near-match → `$delta` + conflict disclosure. Share with `?mode=price-match&claim=...`.

## Why parse before synthesis?

Vector search alone can match `non-vented` when you asked for `vented`, invent square-footage bounds, or mix stale brochure numbers into live inventory. This repo keeps those steps separate:

```mermaid
flowchart LR
  Q[Natural-language query] --> P[Query Parser<br/>SF range + Ontology + Keywords]
  P --> E[Deterministic Engine<br/>Live Catalog > Brochure Chunks]
  E --> C[Conflict Detector<br/>Flags brochure vs. live drift]
  E --> A[POST /api/chat<br/>deterministic grounded summary]
  C --> A
```

## Price Match Engine

The sample catalog is mostly clothing, with earbuds and a cast-iron skillet included so you can try non-apparel. No auth, no database, no LLM in the matcher — identity matching is deterministic.

```mermaid
flowchart LR
  Claim[Competitor claim<br/>title + price + optional attrs] --> Parse[parsePriceMatchInput<br/>$ / brand / size / color]
  Parse --> Match[matchPrice<br/>live-only identity scoring]
  Match --> Delta["$delta = live − claim"]
  Match --> Conflict[competitorAds ≠ live shelf]
  Delta --> API[POST /api/price-match]
  Conflict --> API
```

### Rules

- **Live shelf wins.** `livePriceCents` drives `$delta` and the decision: `match_or_beat`, `equivalent_price`, or `higher_than_ad`.
- **Product before price.** Prefer GTIN, then SKU, then brand + title overlap + size/color. A close price alone never produces a match.
- **Archived stays out.** `status !== "live"` is excluded.
- **Show ad conflicts.** When `competitorAds` disagree with the shelf, return them the same way CRE search returns brochure conflicts.

## Quickstart

```bash
npm install
cp .env.example .env.local   # no LLM secrets; chat never calls a paid LLM
npm run dev -- -p 3457
```

Open [http://127.0.0.1:3457](http://127.0.0.1:3457) for Price Match, or [http://127.0.0.1:3457?mode=catalog](http://127.0.0.1:3457?mode=catalog) for CRE search.

## API

### Catalog search

- `POST /api/search` — `{ "query": "Corner around 2,500 SF with patio" }` → parsed constraints, ranked matches, evidence, conflicts.
- `POST /api/chat` — `{ "query": "Vented space with loading dock" }` → grounded reply backed by `searchCatalog`.

### Price match

- `POST /api/price-match` — structured fields or free-text `query`.

Structured:

```bash
curl -s http://127.0.0.1:3457/api/price-match \
  -H 'content-type: application/json' \
  -d '{"title":"The Cashmere Crew","price":"$148","brand":"Everlane","size":"M","color":"Heather Grey"}'
```

Free-text (Nordstrom ad vs live shelf):

```bash
curl -s http://127.0.0.1:3457/api/price-match \
  -H 'content-type: application/json' \
  -d '{"query":"Everlane The Cashmere Crew — Heather Grey / M — $148 at Nordstrom"}'
```

Undercut example (Macy’s ad cheaper than live denim jacket):

```bash
curl -s http://127.0.0.1:3457/api/price-match \
  -H 'content-type: application/json' \
  -d '{"query":"Levi'\''s Trucker Denim Jacket Indigo M — $78 at Macy'\''s"}'
```

Response: `{ claim, results, emptyReason? }`. Each result has `matchKind`, `confidence`, `deltaCents`, `decision`, `evidence`, and `conflicts`.

## Quality checks

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

## License

MIT
