#!/usr/bin/env bash
# Fork upstream OSS repos (when GH_TOKEN can), apply prepared fixes, open PRs.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
KIT="$ROOT/oss-contributions"
OWNER="${GITHUB_ACTOR:-$(gh api /user --jq .login)}"

if [[ -z "${GH_TOKEN:-${GITHUB_TOKEN:-}}" ]]; then
  echo "GH_TOKEN is required (classic PAT with public_repo, or fine-grained with Contents+Pull requests+Administration for forks)." >&2
  exit 1
fi
export GH_TOKEN="${GH_TOKEN:-$GITHUB_TOKEN}"

echo "Authenticated as: $(gh api /user --jq .login)"
echo "OAuth scopes header:"
gh api -I /user 2>/dev/null | grep -i '^x-oauth-scopes' || true

workdir="$(mktemp -d)"
trap 'rm -rf "$workdir"' EXIT

open_swr_pr() {
  echo "==> vercel/swr-site #482"
  gh api -X POST repos/vercel/swr-site/forks >/dev/null
  # forks are eventually consistent
  for i in 1 2 3 4 5 6 7 8; do
    if gh api "repos/$OWNER/swr-site" >/dev/null 2>&1; then
      break
    fi
    sleep 2
  done
  git clone --depth 1 "https://x-access-token:${GH_TOKEN}@github.com/$OWNER/swr-site.git" "$workdir/swr-site"
  cd "$workdir/swr-site"
  git checkout -b fix/localstorage-cache-map-typing
  python3 "$KIT/scripts/apply-swr-map-typing.py" .
  git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
  git config user.name "github-actions[bot]"
  git add content/docs/advanced/cache*.mdx
  git commit -m "$(cat <<'EOF'
docs: type localStorage/Jest cache Maps as Map<string, any>

Fixes #482
EOF
)"
  git push -u origin HEAD
  gh pr create \
    --repo vercel/swr-site \
    --head "$OWNER:fix/localstorage-cache-map-typing" \
    --base main \
    --title "docs: type localStorage/Jest cache Maps as Map<string, any>" \
    --body "$(cat <<'EOF'
## Summary
- Type cache provider `Map` examples as `Map<string, any>` across all `content/docs/advanced/cache*.mdx` locales.
- Switch those example fences from `jsx` to `tsx` so the generics are valid.

Fixes #482
EOF
)"
}

open_cloudflare_pr() {
  echo "==> cloudflare/mcp #39"
  # Prefer existing open PR that already fixes #39
  existing="$(gh pr list --repo cloudflare/mcp --state open --search 'Fixes #39' --json number,url,title --jq '.[0].url // empty')"
  if [[ -n "$existing" ]]; then
    echo "Skipping duplicate; open PR already targets #39: $existing"
    echo "CLOUDFLARE_PR_URL=$existing"
    return 0
  fi

  gh api -X POST repos/cloudflare/mcp/forks >/dev/null
  for i in 1 2 3 4 5 6 7 8; do
    if gh api "repos/$OWNER/mcp" >/dev/null 2>&1; then
      break
    fi
    sleep 2
  done
  git clone --depth 1 "https://x-access-token:${GH_TOKEN}@github.com/$OWNER/mcp.git" "$workdir/mcp"
  cd "$workdir/mcp"
  git checkout -b docs/connection-guides-claude-code
  mkdir -p docs/connection-guides
  cp "$KIT/templates/cloudflare-mcp/docs/connection-guides/"*.md docs/connection-guides/
  if ! grep -q 'docs/connection-guides/claude-code.md' README.md; then
    python3 - <<'PY'
from pathlib import Path
readme = Path("README.md")
text = readme.read_text()
needle = "MCP URL: `https://mcp.cloudflare.com/mcp`\n"
insert = needle + "\nPer-client setup (including the required `\"type\": \"http\"` field): [Claude Code](docs/connection-guides/claude-code.md), [Cursor](docs/connection-guides/cursor.md), [Windsurf](docs/connection-guides/windsurf.md).\n"
if needle not in text:
    raise SystemExit("README needle missing")
readme.write_text(text.replace(needle, insert, 1))
PY
  fi
  git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
  git config user.name "github-actions[bot]"
  git add docs/connection-guides README.md
  git commit -m "$(cat <<'EOF'
docs: add Claude Code, Cursor, and Windsurf connection guides

Fixes #39
Related #315
EOF
)"
  git push -u origin HEAD
  pr_url="$(gh pr create \
    --repo cloudflare/mcp \
    --head "$OWNER:docs/connection-guides-claude-code" \
    --base main \
    --title "docs: add Claude Code and other client connection guides" \
    --body "$(cat <<'EOF'
## Summary
- Add `docs/connection-guides/{claude-code,cursor,windsurf}.md` with the required `"type": "http"` field.
- Link the guides from the README Get Started section.

Fixes #39
Related #315
EOF
)")"
  echo "CLOUDFLARE_PR_URL=$pr_url"
}

TARGETS="${TARGETS:-both}"
case "$TARGETS" in
  both)
    open_swr_pr
    open_cloudflare_pr
    ;;
  swr-site-482)
    open_swr_pr
    ;;
  cloudflare-mcp-39)
    open_cloudflare_pr
    ;;
  *)
    echo "Unknown TARGETS=$TARGETS" >&2
    exit 1
    ;;
esac
echo "Done."
