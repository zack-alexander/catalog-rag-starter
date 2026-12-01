import { describe, expect, it } from "vitest";

/** Inlined copy of transformCacheMdx from src/lib/oss-prs/open-swr-482.ts */
function transformCacheMdx(text: string): string {
  let out = text.replaceAll(
    "new Map(JSON.parse",
    "new Map<string, any>(JSON.parse",
  );
  out = out.replaceAll("new Map()", "new Map<string, any>()");
  out = out.replace(/```jsx(\n[\s\S]*?\n)```/g, (full, body: string) => {
    if (body.includes("new Map<string, any>")) {
      return "```tsx" + body + "```";
    }
    return full;
  });
  return out;
}

describe("transformCacheMdx", () => {
  it("types localStorage Map(JSON.parse) examples", () => {
    const input = [
      "```jsx",
      "const map = new Map(JSON.parse(localStorage.getItem('app-cache') || '[]'))",
      "```",
      "",
    ].join("\n");

    const out = transformCacheMdx(input);
    expect(out).toContain("new Map<string, any>(JSON.parse");
    expect(out).toContain("```tsx\n");
    expect(out).not.toContain("```jsx\n");
  });

  it("types empty provider Maps and flips jsx fences", () => {
    const input = [
      "```jsx",
      "<SWRConfig value={{ provider: () => new Map() }}>",
      "```",
      "",
    ].join("\n");

    const out = transformCacheMdx(input);
    expect(out).toContain("new Map<string, any>()");
    expect(out).toContain("```tsx\n");
  });

  it("leaves unrelated jsx fences alone", () => {
    const input = ["```jsx", "const x = 1", "```", ""].join("\n");
    expect(transformCacheMdx(input)).toBe(input);
  });

  it("is idempotent on already-typed docs", () => {
    const input = [
      "```tsx",
      "const map = new Map<string, any>(JSON.parse('[]'))",
      "<SWRConfig value={{ provider: () => new Map<string, any>() }}>",
      "```",
      "",
    ].join("\n");
    expect(transformCacheMdx(input)).toBe(input);
  });
});
