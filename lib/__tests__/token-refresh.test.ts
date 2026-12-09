import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type FetchFn = (url: string, init?: RequestInit) => Promise<Response>;

const mockLoadOIDCConfig = vi.hoisted(() => vi.fn());

vi.mock("@/lib/agent-config", () => ({
  loadOIDCConfig: mockLoadOIDCConfig,
  loadAgentConfig: vi.fn(),
  warmAgentConfig: vi.fn(),
  resetAgentConfigCache: vi.fn(),
}));

import { refreshAccessToken } from "@/lib/token-refresh";

const OIDC = {
  clientId: "client-id",
  clientSecret: "client-secret",
  issuer: "https://authentik.example.com/application/o/just-advance-hosting-services-dev/",
};

beforeEach(() => {
  mockLoadOIDCConfig.mockReset();
  mockLoadOIDCConfig.mockResolvedValue(OIDC);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("refreshAccessToken", () => {
  it("authenticates with credentials fetched from the API, not process.env", async () => {
    // Set env to values that must NOT be used, so a regression to process.env fails here.
    vi.stubEnv("AUTHENTIK_CLIENT_ID", "env-id");
    vi.stubEnv("AUTHENTIK_CLIENT_SECRET", "env-secret");

    const fetchMock = vi.fn<FetchFn>(
      async () =>
        new Response(
          JSON.stringify({ access_token: "new-access", expires_in: 3600 }),
          { status: 200 }
        )
    );
    vi.stubGlobal("fetch", fetchMock);

    await refreshAccessToken({ refreshToken: "refresh-me" } as never);

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://authentik.example.com/application/o/token/");
    const headers = new Headers(init?.headers);
    expect(headers.get("authorization")).toBe(
      `Basic ${Buffer.from("client-id:client-secret").toString("base64")}`
    );

    vi.unstubAllEnvs();
  });

  it("derives the token endpoint from the fetched issuer", async () => {
    mockLoadOIDCConfig.mockResolvedValue({
      ...OIDC,
      issuer: "https://idp.example.org/application/o/another-app/",
    });
    const fetchMock = vi.fn<FetchFn>(
      async () =>
        new Response(JSON.stringify({ access_token: "a", expires_in: 60 }), {
          status: 200,
        })
    );
    vi.stubGlobal("fetch", fetchMock);

    await refreshAccessToken({ refreshToken: "refresh-me" } as never);

    expect(fetchMock.mock.calls[0][0]).toBe(
      "https://idp.example.org/application/o/token/"
    );
  });

  it("returns RefreshAccessTokenError when the config cannot be loaded", async () => {
    mockLoadOIDCConfig.mockRejectedValue(new Error("JAS API unreachable"));
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const result = await refreshAccessToken({ refreshToken: "refresh-me" } as never);

    expect(result.error).toBe("RefreshAccessTokenError");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns RefreshAccessTokenError when there is no refresh token", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const result = await refreshAccessToken({} as never);

    expect(result.error).toBe("RefreshAccessTokenError");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns RefreshAccessTokenError when the IdP rejects the refresh", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(JSON.stringify({ error: "invalid_grant" }), { status: 400 })
      )
    );

    const result = await refreshAccessToken({ refreshToken: "stale" } as never);

    expect(result.error).toBe("RefreshAccessTokenError");
  });

  it("deduplicates concurrent refreshes that share the same refresh token", async () => {
    const resolvers: Array<(response: Response) => void> = [];
    const fetchMock = vi.fn<FetchFn>(
      () => new Promise<Response>((resolve) => { resolvers.push(resolve); })
    );
    vi.stubGlobal("fetch", fetchMock);

    const token = { refreshToken: "shared-token" } as never;
    const p1 = refreshAccessToken(token);
    const p2 = refreshAccessToken(token);

    await new Promise((r) => setTimeout(r, 0));
    for (const resolve of resolvers) {
      resolve(
        new Response(JSON.stringify({ access_token: "new-access", expires_in: 3600 }), {
          status: 200,
        })
      );
    }
    const [r1, r2] = await Promise.all([p1, p2]);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(r1.accessToken).toBe("new-access");
    expect(r2.accessToken).toBe("new-access");
  });

  it("does not deduplicate refreshes for different refresh tokens", async () => {
    const fetchMock = vi.fn<FetchFn>(
      async () =>
        new Response(JSON.stringify({ access_token: "a", expires_in: 60 }), {
          status: 200,
        })
    );
    vi.stubGlobal("fetch", fetchMock);

    await Promise.all([
      refreshAccessToken({ refreshToken: "token-a" } as never),
      refreshAccessToken({ refreshToken: "token-b" } as never),
    ]);

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("issues a fresh request for the same token after the prior refresh has settled", async () => {
    const fetchMock = vi.fn<FetchFn>(
      async () =>
        new Response(JSON.stringify({ access_token: "a", expires_in: 60 }), {
          status: 200,
        })
    );
    vi.stubGlobal("fetch", fetchMock);

    const token = { refreshToken: "reused-token" } as never;
    await refreshAccessToken(token);
    await refreshAccessToken(token);

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
