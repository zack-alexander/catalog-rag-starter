#!/usr/bin/env python3
"""Apply Map<string, any> typing + jsx→tsx to swr-site cache docs."""

from __future__ import annotations

import re
import sys
from pathlib import Path


def transform(text: str) -> str:
    text = text.replace("new Map(JSON.parse", "new Map<string, any>(JSON.parse")
    text = re.sub(r"new Map\(\)", "new Map<string, any>()", text)

    def fence_repl(match: re.Match[str]) -> str:
        lang = match.group(1)
        body = match.group(2)
        if lang == "jsx" and "new Map<string, any>" in body:
            return "```tsx" + body + "```"
        return match.group(0)

    return re.sub(r"```(jsx)(\n[\s\S]*?\n)```", fence_repl, text)


def main() -> int:
    root = Path(sys.argv[1] if len(sys.argv) > 1 else ".")
    files = sorted((root / "content/docs/advanced").glob("cache*.mdx"))
    if not files:
        print("No cache*.mdx files found", file=sys.stderr)
        return 1
    changed = 0
    for path in files:
        original = path.read_text()
        fixed = transform(original)
        if fixed != original:
            path.write_text(fixed)
            changed += 1
            print(f"updated {path}")
        else:
            print(f"unchanged {path}")
    print(f"changed={changed}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
