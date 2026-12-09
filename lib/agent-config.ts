import { API_CONFIG } from "@/lib/constants/api";

/**
 * Single loader for the JAS API's service configuration.
 *
 * The API owns every credential the frontend needs; `SECRET_ENV` on the API side
 * decides which Infisical environment they come from. Nothing here is read from
 * `process.env` except the service key used to authenticate the call.
 *
 * Note: this is called from `proxy.ts` as well as Server Components. Both
 * run on the Node.js runtime here (Next 16's proxy convention defaults to
 * Node, not Edge — verified via functions-config-manifest.json), so no
 * Edge-runtime restrictions apply.
 */

export interface AgentConfig {
  auth_provider?: string;
  llm_base_url: string;
  llm_api_key: string;
  oidc_client_id: string;
  oidc_client_secret: string;
  oidc_issuer: string;
}

export interface OIDCConfig {
  clientId: string;
  clientSecret: string;
  issuer: string;
}

const REQUEST_TIMEOUT_MS = 10_000;
const WARM_MAX_ATTEMPTS = 10;
const WARM_BASE_DELAY_MS = 2000;

/**
 * The in-flight promise, not the resolved value: concurrent cold callers share one
 * request instead of each firing their own.
 */
let inFlight: Promise<AgentConfig> | null = null;

async function fetchAgentConfig(): Promise<AgentConfig> {
  const serviceKey = process.env.JAS_SERVICE_API_KEY;
  if (!serviceKey) {
    throw new Error("JAS_SERVICE_API_KEY not set — cannot load config from the JAS API");
  }

  const res = await fetch(`${API_CONFIG.BASE_URL}/api/v1/agent/config`, {
    headers: {
      Authorization: `Bearer ${serviceKey}`,
      Accept: "application/json",
      "X-Client-Type": "frontend",
    },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  if (!res.ok) {
    throw new Error(`Failed to load agent config from JAS API: HTTP ${res.status}`);
  }

  return (await res.json()) as AgentConfig;
}

/**
 * Load the service configuration, memoised for the lifetime of the process.
 *
 * A rotated secret therefore needs a restart, which matches the API itself — it
 * reads its own secrets once at boot. A failed load clears the memo so the next
 * caller retries rather than inheriting a rejected promise forever.
 */
export function loadAgentConfig(): Promise<AgentConfig> {
  if (!inFlight) {
    inFlight = fetchAgentConfig().catch((err) => {
      inFlight = null;
      throw err;
    });
  }
  return inFlight;
}

/**
 * The OIDC slice of the config, validated.
 *
 * Fails closed: a config missing any one of the three fields throws rather than
 * producing a half-configured provider, which would fail later and less legibly.
 */
export async function loadOIDCConfig(): Promise<OIDCConfig> {
  const config = await loadAgentConfig();

  const missing = (
    ["oidc_client_id", "oidc_client_secret", "oidc_issuer"] as const
  ).filter((field) => !config[field]);

  if (missing.length > 0) {
    throw new Error(
      `Incomplete OIDC config from JAS API — missing: ${missing.join(", ")}`
    );
  }

  return {
    clientId: config.oidc_client_id,
    clientSecret: config.oidc_client_secret,
    issuer: config.oidc_issuer,
  };
}

/**
 * Startup warm-up: retry until the API answers, then leave the result memoised so
 * no request pays for the first load.
 *
 * The retries live here rather than in `loadAgentConfig` on purpose — the API is
 * often still booting when the frontend starts, but a request-time call must fail
 * fast instead of holding a login for two minutes.
 */
export async function warmAgentConfig(): Promise<void> {
  let lastError: unknown;

  for (let attempt = 1; attempt <= WARM_MAX_ATTEMPTS; attempt++) {
    try {
      await loadOIDCConfig();
      return;
    } catch (e) {
      lastError = e;
      const reason = e instanceof Error ? e.message : String(e);
      console.warn(
        `[agent-config] Attempt ${attempt}/${WARM_MAX_ATTEMPTS} failed: ${reason}`
      );
      // A fetch failure clears the memo on its own, but a *validation* failure
      // leaves a resolved-yet-incomplete config cached. Without this, every
      // remaining attempt would re-read that same payload and the retry loop
      // could never recover — it would just sleep out the full backoff.
      resetAgentConfigCache();
      if (attempt < WARM_MAX_ATTEMPTS) {
        await new Promise((r) => setTimeout(r, WARM_BASE_DELAY_MS * attempt));
      }
    }
  }

  throw new Error(
    "[agent-config] Failed to load config from the JAS API after all retries",
    { cause: lastError }
  );
}

/** Test-only: drop the memoised config so each case starts cold. */
export function resetAgentConfigCache(): void {
  inFlight = null;
}
