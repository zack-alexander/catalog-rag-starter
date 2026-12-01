# OSS contributions

## swr-site #482

Open the upstream PR with the **Open OSS PRs** Actions workflow:

1. Set repository secret `GH_TOKEN` (user PAT that can fork + open PRs).
2. Create an issue titled with `[open-oss-prs]`, or push a change to `oss-contributions/TRIGGER`, or run **workflow_dispatch**.

The default `GITHUB_TOKEN` cannot fork upstream; `GH_TOKEN` is required.

Local / API path: `./oss-contributions/scripts/open-oss-prs.sh` or `POST /api/oss-prs` with `{ "target": "swr-site-482" }` when `GH_TOKEN` is set in the environment.

## cloudflare/mcp #39

Covered by existing upstream PR: https://github.com/cloudflare/mcp/pull/315  
Do not open a duplicate.
