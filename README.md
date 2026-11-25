# catalog-rag-starter

A reference Next.js + TypeScript starter for **grounded catalog search**: pairing a conservative domain-ontology retrieval engine with optional LLM synthesis, explicit source precedence, and verifiable match rationales.

![catalog-rag-starter UI showing parsed ontology constraints, deterministic grounded summary, live catalog match rationale, and explicit brochure conflict disclosure](docs/preview.png)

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

## Key patterns

- **Authoritative source precedence** — structured live catalog fields control size, status, rate, and availability; supplemental brochure chunks enrich context without overriding live values.
- **Explicit conflict disclosure** — if a linked brochure cites a different square footage than the live catalog, the discrepancy is returned verbatim in `conflicts` rather than silently merged.
- **Negation-guarded ontology** — domain concepts (`corner`, `vented`, `patio`, `divisible`, `second-gen`, `transit`, `loading`, `high-ceiling`) carry explicit exclusion patterns so negative statements never produce false positives; explicitly negated features (e.g. `no patio`, `non-vented`) actively exclude listings that have them.
- **Zero-credential fallback** — `POST /api/chat` runs with any OpenAI-compatible API when `LLM_API_KEY` is set, and degrades cleanly to a deterministic grounded summary when running locally without keys.

## Quickstart

```bash
npm install
cp .env.example .env.local   # optional: add LLM_API_KEY for LLM synthesis
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## API

- `POST /api/search` — `{ "query": "Corner around 2,500 SF with patio" }` → parsed constraints, ranked matches, source evidence, and source conflicts.
- `POST /api/chat` — `{ "query": "Vented space with loading dock" }` → grounded assistant response backed by `searchCatalog`.

## Quality checks

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

## License

MIT
