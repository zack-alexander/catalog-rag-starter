import {
  GithubError,
  getTokenLogin,
  githubFetch,
  githubJson,
} from "./github";

const UPSTREAM_OWNER = "vercel";
const UPSTREAM_REPO = "swr-site";
const BRANCH = "fix/localstorage-cache-map-typing";
const PR_TITLE = "docs: type localStorage/Jest cache Maps as Map<string, any>";
const PR_BODY = `## Summary
- Type cache provider \`Map\` examples as \`Map<string, any>\` across all \`content/docs/advanced/cache*.mdx\` locales.
- Switch those example fences from \`jsx\` to \`tsx\` so the generics are valid.

Fixes #482
`;

export const CACHE_MDX_FILES = [
  "cache.mdx",
  "cache.cn.mdx",
  "cache.es.mdx",
  "cache.fr.mdx",
  "cache.ja.mdx",
  "cache.ko.mdx",
  "cache.pt.mdx",
  "cache.ru.mdx",
] as const;

export type OpenSwrSite482Result = {
  login: string;
  fork: string;
  branch: string;
  filesUpdated: string[];
  prUrl: string;
  prNumber: number;
};

/** Apply Map<string, any> typing + jsx→tsx on swr-site cache docs. */
export function transformCacheMdx(text: string): string {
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

function docsPath(file: string): string {
  return `content/docs/advanced/${file}`;
}

async function sleep(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

async function ensureFork(token: string, login: string): Promise<string> {
  await githubJson(
    token,
    `/repos/${UPSTREAM_OWNER}/${UPSTREAM_REPO}/forks`,
    { method: "POST" },
    "POST fork vercel/swr-site",
  );

  const forkFullName = `${login}/${UPSTREAM_REPO}`;
  for (let i = 0; i < 12; i++) {
    const res = await githubFetch(token, `/repos/${forkFullName}`);
    if (res.ok) {
      return forkFullName;
    }
    await sleep(2000);
  }
  throw new Error(`Timed out waiting for fork ${forkFullName}`);
}

async function findExistingPr(
  token: string,
  login: string,
): Promise<{ html_url: string; number: number } | null> {
  const head = `${login}:${BRANCH}`;
  const pulls = (await githubJson(
    token,
    `/repos/${UPSTREAM_OWNER}/${UPSTREAM_REPO}/pulls?state=open&head=${encodeURIComponent(head)}`,
    {},
    "GET open PRs for head",
  )) as unknown as Array<{ html_url: string; number: number }>;
  return pulls[0] ?? null;
}

async function getUpstreamMainSha(token: string): Promise<string> {
  const ref = await githubJson<{ object: { sha: string } }>(
    token,
    `/repos/${UPSTREAM_OWNER}/${UPSTREAM_REPO}/git/ref/heads/main`,
    {},
    "GET upstream main ref",
  );
  return ref.object.sha;
}

async function ensureBranch(
  token: string,
  fork: string,
  sha: string,
): Promise<void> {
  const existing = await githubFetch(
    token,
    `/repos/${fork}/git/ref/heads/${BRANCH}`,
  );
  if (existing.ok) {
    await githubJson(
      token,
      `/repos/${fork}/git/refs/heads/${BRANCH}`,
      {
        method: "PATCH",
        body: JSON.stringify({ sha, force: true }),
      },
      `PATCH branch ${BRANCH}`,
    );
    return;
  }

  await githubJson(
    token,
    `/repos/${fork}/git/refs`,
    {
      method: "POST",
      body: JSON.stringify({
        ref: `refs/heads/${BRANCH}`,
        sha,
      }),
    },
    `POST branch ${BRANCH}`,
  );
}

async function readFileText(
  token: string,
  repo: string,
  path: string,
  ref: string,
): Promise<{ sha: string; text: string }> {
  const res = await githubFetch(
    token,
    `/repos/${repo}/contents/${path}?ref=${encodeURIComponent(ref)}`,
  );
  const textBody = await res.text();
  if (!res.ok) {
    throw new GithubError(res.status, textBody, `GET contents ${path}`);
  }

  const parsed = JSON.parse(textBody) as { sha: string; content: string };
  const text = Buffer.from(parsed.content.replace(/\n/g, ""), "base64").toString(
    "utf8",
  );
  return { sha: parsed.sha, text };
}

async function writeFile(
  token: string,
  fork: string,
  path: string,
  content: string,
  sha: string,
): Promise<void> {
  await githubJson(
    token,
    `/repos/${fork}/contents/${path}`,
    {
      method: "PUT",
      body: JSON.stringify({
        message: `docs: type cache Maps as Map<string, any> in ${path}`,
        content: Buffer.from(content, "utf8").toString("base64"),
        branch: BRANCH,
        sha,
      }),
    },
    `PUT contents ${path}`,
  );
}

async function createPullRequest(
  token: string,
  login: string,
): Promise<{ html_url: string; number: number }> {
  return githubJson<{ html_url: string; number: number }>(
    token,
    `/repos/${UPSTREAM_OWNER}/${UPSTREAM_REPO}/pulls`,
    {
      method: "POST",
      body: JSON.stringify({
        title: PR_TITLE,
        head: `${login}:${BRANCH}`,
        base: "main",
        body: PR_BODY,
      }),
    },
    "POST pull request",
  );
}

export async function openSwrSite482Pr(
  token: string,
): Promise<OpenSwrSite482Result> {
  const login = await getTokenLogin(token);
  const fork = await ensureFork(token, login);

  const existing = await findExistingPr(token, login);
  if (existing) {
    return {
      login,
      fork,
      branch: BRANCH,
      filesUpdated: [],
      prUrl: existing.html_url,
      prNumber: existing.number,
    };
  }

  const mainSha = await getUpstreamMainSha(token);
  await ensureBranch(token, fork, mainSha);

  const filesUpdated: string[] = [];
  for (const file of CACHE_MDX_FILES) {
    const path = docsPath(file);
    const { sha, text } = await readFileText(
      token,
      `${UPSTREAM_OWNER}/${UPSTREAM_REPO}`,
      path,
      "main",
    );
    const transformed = transformCacheMdx(text);
    if (transformed === text) {
      continue;
    }
    await writeFile(token, fork, path, transformed, sha);
    filesUpdated.push(path);
  }

  const pr = await createPullRequest(token, login);
  return {
    login,
    fork,
    branch: BRANCH,
    filesUpdated,
    prUrl: pr.html_url,
    prNumber: pr.number,
  };
}
