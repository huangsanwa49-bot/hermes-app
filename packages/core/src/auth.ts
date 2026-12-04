/**
 * AuthApi — remote (gated) dashboard sign-in.
 *
 * Hermes' dashboard, when bound to a non-loopback host, requires an auth
 * provider (e.g. the bundled `basic` username/password provider). The native
 * RFC 8252 flow is pure HTTP and yields a bearer access token, which the app
 * then sends as `?token=` on the gateway WebSocket:
 *
 *   GET  /auth/native/authorize?code_challenge=…&code_challenge_method=S256&redirect_uri=…&provider=…
 *        → 302 to the login form, sets the PKCE cookie (broker handle)
 *   POST /auth/password-login  {provider, username, password}  (with the PKCE cookie)
 *        → {"ok": true, "next": "http://127.0.0.1:…?code=<gw_code>&state=…"}
 *   POST /auth/native/token    {code, code_verifier}
 *        → {access_token, refresh_token, token_type, expires_at, provider, user_id}
 *
 * This class targets the Node/Electron-main environment (undici fetch, which
 * supports `redirect: "manual"` and `getSetCookie()`); the browser renderer
 * and React Native use their platform OAuth/WebView flow instead.
 */

export interface BearerToken {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_at: number;
  provider: string;
  user_id: string;
}

export interface PasswordLoginOptions {
  baseUrl: string; // e.g. https://host:9119 (no trailing slash)
  username: string;
  password: string;
  provider?: string; // default "basic"
  redirectUri?: string; // any canonical loopback URL (IP literal, not "localhost")
  fetchImpl?: typeof fetch;
}

function b64url(bytes: Uint8Array): string {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** Generate an RFC 7636 S256 PKCE pair. */
export async function generatePkce(): Promise<{ verifier: string; challenge: string }> {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  const verifier = b64url(bytes);
  const challenge = await generateChallenge(verifier);
  return { verifier, challenge };
}

export async function generateChallenge(verifier: string): Promise<string> {
  const data = new TextEncoder().encode(verifier);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return b64url(new Uint8Array(digest));
}

/** Extract a cookie value from a `set-cookie` header string. */
function extractCookie(setCookie: string, name: string): string {
  const pair = setCookie.split(";")[0].trim();
  const [k, ...v] = pair.split("=");
  return k === name ? v.join("=") : "";
}

export class AuthApi {
  /** Exchange the loopback gateway code for bearer tokens. */
  async nativeToken(baseUrl: string, code: string, codeVerifier: string): Promise<BearerToken> {
    const resp = await fetch(`${baseUrl}/auth/native/token`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code, code_verifier: codeVerifier }),
    });
    if (!resp.ok) throw new Error(`native/token failed: ${resp.status} ${await resp.text()}`);
    return (await resp.json()) as BearerToken;
  }

  /**
   * Full native password sign-in (authorize → password-login → token).
   * Node/Electron-main only: needs `redirect: "manual"` + `getSetCookie()`.
   */
  async passwordLogin(opts: PasswordLoginOptions): Promise<BearerToken> {
    const fetchImpl = opts.fetchImpl ?? fetch;
    const base = opts.baseUrl.replace(/\/+$/, "");
    const provider = opts.provider ?? "basic";
    const redirectUri = opts.redirectUri ?? "http://127.0.0.1:8080/callback";

    const { verifier, challenge } = await generatePkce();

    // 1. authorize → 302 + PKCE cookie (broker handle)
    const authUrl = `${base}/auth/native/authorize?code_challenge=${encodeURIComponent(challenge)}&code_challenge_method=S256&redirect_uri=${encodeURIComponent(redirectUri)}&provider=${encodeURIComponent(provider)}`;
    const authResp = await fetchImpl(authUrl, { redirect: "manual" });
    let pkceCookie = "";
    const setCookies: string[] = (authResp.headers as unknown as { getSetCookie?: () => string[] }).getSetCookie?.() ?? [];
    if (setCookies.length === 0) {
      const single = authResp.headers.get("set-cookie");
      if (single) setCookies.push(single);
    }
    for (const sc of setCookies) {
      const v = extractCookie(sc, "hermes_session_pkce");
      if (v) pkceCookie = v;
    }
    if (!pkceCookie) throw new Error("no PKCE cookie from /auth/native/authorize");

    // 2. password-login (with the PKCE cookie) → loopback redirect holding the code
    const loginResp = await fetchImpl(`${base}/auth/password-login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Cookie": `hermes_session_pkce=${pkceCookie}`,
      },
      body: JSON.stringify({ provider, username: opts.username, password: opts.password }),
    });
    if (!loginResp.ok) throw new Error(`password-login failed: ${loginResp.status} ${await loginResp.text()}`);
    const loginJson = (await loginResp.json()) as { ok?: boolean; next?: string };
    const next = loginJson.next ?? "";
    const code = new URLSearchParams(next.split("?")[1] ?? "").get("code");
    if (!code) throw new Error("no authorization code in password-login response");

    // 3. native token exchange
    return this.nativeToken(base, code, verifier);
  }

  /** Rotate a refresh token. */
  async refresh(baseUrl: string, refreshToken: string, provider = ""): Promise<BearerToken> {
    const resp = await fetch(`${baseUrl.replace(/\/+$/, "")}/auth/native/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_token: refreshToken, provider }),
    });
    if (!resp.ok) throw new Error(`native/refresh failed: ${resp.status} ${await resp.text()}`);
    return (await resp.json()) as BearerToken;
  }
}
