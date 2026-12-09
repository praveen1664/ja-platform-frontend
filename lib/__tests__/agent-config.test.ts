import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type FetchFn = (url: string, init?: RequestInit) => Promise<Response>;
import {
  loadAgentConfig,
  loadOIDCConfig,
  resetAgentConfigCache,
  warmAgentConfig,
} from "@/lib/agent-config";

const FULL_CONFIG = {
  auth_provider: "authentik",
  llm_base_url: "https://litellm.example.com/v1",
  llm_api_key: "llm-key",
  oidc_client_id: "client-id",
  oidc_client_secret: "client-secret",
  oidc_issuer: "https://authentik.example.com/application/o/app/",
};

function okFetch(body: unknown = FULL_CONFIG) {
  return vi.fn<FetchFn>(
    async () =>
      new Response(JSON.stringify(body), { status: 200 })
  );
}

beforeEach(() => {
  resetAgentConfigCache();
  vi.stubEnv("JAS_SERVICE_API_KEY", "service-key");
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

describe("loadAgentConfig", () => {
  it("calls the JAS API with the service key and frontend client type", async () => {
    const fetchMock = okFetch();
    vi.stubGlobal("fetch", fetchMock);

    await loadAgentConfig();

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("http://localhost:8080/api/v1/agent/config");
    const headers = new Headers(init?.headers);
    expect(headers.get("authorization")).toBe("Bearer service-key");
    expect(headers.get("x-client-type")).toBe("frontend");
    expect(headers.get("accept")).toBe("application/json");
  });

  it("fetches once for many sequential calls", async () => {
    const fetchMock = okFetch();
    vi.stubGlobal("fetch", fetchMock);

    await loadAgentConfig();
    await loadAgentConfig();
    await loadAgentConfig();

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("fetches once for concurrent cold callers", async () => {
    const fetchMock = okFetch();
    vi.stubGlobal("fetch", fetchMock);

    await Promise.all([loadAgentConfig(), loadAgentConfig(), loadAgentConfig()]);

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("throws when JAS_SERVICE_API_KEY is unset", async () => {
    vi.stubEnv("JAS_SERVICE_API_KEY", "");
    const fetchMock = okFetch();
    vi.stubGlobal("fetch", fetchMock);

    await expect(loadAgentConfig()).rejects.toThrow(/JAS_SERVICE_API_KEY not set/);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("throws on a non-2xx response", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn<FetchFn>(async () => new Response("forbidden", { status: 403 }))
    );

    await expect(loadAgentConfig()).rejects.toThrow(/HTTP 403/);
  });

  it("does not poison the cache after a failure", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response("boom", { status: 500 }))
      .mockResolvedValueOnce(new Response(JSON.stringify(FULL_CONFIG), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(loadAgentConfig()).rejects.toThrow(/HTTP 500/);
    await expect(loadAgentConfig()).resolves.toMatchObject({ llm_api_key: "llm-key" });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

describe("loadOIDCConfig", () => {
  it("returns the three OIDC fields", async () => {
    vi.stubGlobal("fetch", okFetch());

    await expect(loadOIDCConfig()).resolves.toEqual({
      clientId: "client-id",
      clientSecret: "client-secret",
      issuer: "https://authentik.example.com/application/o/app/",
    });
  });

  // A partial config must never reach the provider: a half-configured OIDC client
  // fails later, further from the cause.
  it.each([
    ["oidc_client_id"],
    ["oidc_client_secret"],
    ["oidc_issuer"],
  ])("throws when %s is empty", async (field) => {
    vi.stubGlobal("fetch", okFetch({ ...FULL_CONFIG, [field]: "" }));

    await expect(loadOIDCConfig()).rejects.toThrow(
      new RegExp(`Incomplete OIDC config.*${field}`)
    );
  });

  it("names every missing field at once", async () => {
    vi.stubGlobal(
      "fetch",
      okFetch({ ...FULL_CONFIG, oidc_client_secret: "", oidc_issuer: "" })
    );

    await expect(loadOIDCConfig()).rejects.toThrow(
      /missing: oidc_client_secret, oidc_issuer/
    );
  });
});

describe("warmAgentConfig", () => {
  it("retries until the API answers", async () => {
    vi.useFakeTimers();
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new Error("ECONNREFUSED"))
      .mockResolvedValueOnce(new Response(JSON.stringify(FULL_CONFIG), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const warmed = warmAgentConfig();
    await vi.runAllTimersAsync();

    await expect(warmed).resolves.toBeUndefined();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  // Regression: a resolved-but-incomplete config used to stay memoised, so every
  // later attempt re-read the same payload and the loop could never recover.
  it("refetches after an incomplete config, not just after a network failure", async () => {
    vi.useFakeTimers();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ ...FULL_CONFIG, oidc_client_secret: "" }), {
          status: 200,
        })
      )
      .mockResolvedValueOnce(new Response(JSON.stringify(FULL_CONFIG), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const warmed = warmAgentConfig();
    await vi.runAllTimersAsync();

    await expect(warmed).resolves.toBeUndefined();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("throws after exhausting its attempts", async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn().mockRejectedValue(new Error("ECONNREFUSED"));
    vi.stubGlobal("fetch", fetchMock);

    const warmed = warmAgentConfig();
    const assertion = expect(warmed).rejects.toThrow(/after all retries/);
    await vi.runAllTimersAsync();
    await assertion;

    expect(fetchMock).toHaveBeenCalledTimes(10);
  });
});
