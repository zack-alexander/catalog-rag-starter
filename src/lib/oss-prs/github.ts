const GITHUB_API = "https://api.github.com";

export type GithubJson = Record<string, unknown>;

export class GithubError extends Error {
  status: number;
  body: string;

  constructor(status: number, body: string, action: string) {
    super(`GitHub ${action} failed (${status}): ${body.slice(0, 400)}`);
    this.status = status;
    this.body = body;
  }
}

export async function githubFetch(
  token: string,
  path: string,
  init: RequestInit = {},
): Promise<Response> {
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${token}`);
  headers.set("Accept", "application/vnd.github+json");
  headers.set("X-GitHub-Api-Version", "2022-11-28");
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  return fetch(`${GITHUB_API}${path}`, { ...init, headers });
}

export async function githubJson<T extends GithubJson>(
  token: string,
  path: string,
  init: RequestInit = {},
  action = path,
): Promise<T> {
  const res = await githubFetch(token, path, init);
  const text = await res.text();
  if (!res.ok) {
    throw new GithubError(res.status, text, action);
  }
  return text ? (JSON.parse(text) as T) : ({} as T);
}

export async function getTokenLogin(token: string): Promise<string> {
  const user = await githubJson<{ login: string }>(token, "/user", {}, "GET /user");
  if (!user.login) {
    throw new Error("GH_TOKEN could not resolve a user login");
  }
  return user.login;
}
