# OSS contribution kit

Prepared fixes for upstream PRs that this environment cannot open directly (fork API returns 403 for the Cursor installation token and the connected GitHub MCP PAT).

## Targets

| Upstream | Issue | Branch | Status note |
| --- | --- | --- | --- |
| `vercel/swr-site` | [#482](https://github.com/vercel/swr-site/issues/482) | `fix/localstorage-cache-map-typing` | Type `Map` examples as `Map<string, any>` and mark those fences `tsx` |
| `cloudflare/mcp` | [#39](https://github.com/cloudflare/mcp/issues/39) | `docs/connection-guides-claude-code` | Prefer existing open [#315](https://github.com/cloudflare/mcp/pull/315); skip duplicate |

## Run via Actions

1. Create a **classic** GitHub PAT with `public_repo` (or a fine-grained PAT that can fork public repos and open PRs).
2. Add it as repository secret `GH_TOKEN` on `zack-alexander/catalog-rag-starter`.
3. Run workflow **Open OSS PRs** (`workflow_dispatch`).

## Run locally

```bash
export GH_TOKEN=ghp_...   # user PAT that can fork
./oss-contributions/scripts/open-oss-prs.sh
```

Patches live under `oss-contributions/patches/` if you prefer `git apply`.
