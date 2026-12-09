import type { JWT } from "next-auth/jwt";
import { loadOIDCConfig } from "@/lib/agent-config";

/**
 * OAuth refresh, kept out of `auth.ts` so it can be tested without pulling
 * next-auth's runtime (which needs the Next server environment). The only
 * next-auth reference here is a type import, erased at build time.
 */

/**
 * Resolve OIDC credentials from the JAS API.
 * Returns clientId, clientSecret, and the derived token endpoint.
 */
async function getOIDCConfig() {
  const { clientId, clientSecret, issuer } = await loadOIDCConfig();
  // Authentik token endpoint from OIDC discovery: <base>/application/o/token/
  const base = issuer.replace(/\/application\/o\/[^/]+\/?$/, "");
  return { clientId, clientSecret, tokenEndpoint: `${base}/application/o/token/` };
}

/**
 * Refreshes in flight, keyed by the refresh token being consumed.
 *
 * Next.js fires several parallel Server Component requests per navigation,
 * each independently hitting this on an expired access token. Authentik
 * rotates the refresh token on use, so unguarded concurrent callers race:
 * one wins, the rest get `invalid_grant` and force a re-login on an
 * otherwise healthy session. Keying by token (not a single global lock)
 * keeps unrelated sessions from deduping against each other.
 */
const inFlightRefreshes = new Map<string, Promise<JWT>>();

/**
 * Refresh the access token using the refresh token.
 * Every failure path returns a token carrying `RefreshAccessTokenError` rather
 * than throwing, so the session callback can surface it and force a re-login.
 */
export async function refreshAccessToken(token: JWT): Promise<JWT> {
  const refreshToken = token.refreshToken;

  if (!refreshToken) {
    console.error("Error refreshing access token:", "No refresh token available");
    return { ...token, error: "RefreshAccessTokenError" };
  }

  let inFlight = inFlightRefreshes.get(refreshToken);
  if (!inFlight) {
    inFlight = performRefresh(token, refreshToken).finally(() => {
      inFlightRefreshes.delete(refreshToken);
    });
    inFlightRefreshes.set(refreshToken, inFlight);
  }
  return inFlight;
}

async function performRefresh(token: JWT, refreshToken: string): Promise<JWT> {
  try {
    const { clientId, clientSecret, tokenEndpoint } = await getOIDCConfig();

    const response = await fetch(tokenEndpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Authorization: `Basic ${btoa(`${clientId}:${clientSecret}`)}`,
      },
      body: new URLSearchParams({
        grant_type: "refresh_token",
        refresh_token: refreshToken,
      }),
    });

    const refreshedTokens = await response.json();

    if (!response.ok) {
      throw new Error(refreshedTokens.error_description || refreshedTokens.error || "Failed to refresh token");
    }

    return {
      ...token,
      accessToken: refreshedTokens.access_token,
      idToken: refreshedTokens.id_token ?? token.idToken,
      expiresAt: Date.now() + refreshedTokens.expires_in * 1000,
      refreshToken: refreshedTokens.refresh_token ?? refreshToken,
    };
  } catch (error) {
    console.error("Error refreshing access token:", error instanceof Error ? error.message : error);
    return {
      ...token,
      error: "RefreshAccessTokenError",
    };
  }
}
