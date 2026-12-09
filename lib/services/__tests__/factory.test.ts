import { describe, it, expect, vi, afterEach } from "vitest";

const isAdminModeActiveMock = vi.fn();
vi.mock("@/lib/admin-mode", () => ({
  ADMIN_MODE_COOKIE: "jas_admin_mode",
  isAdminModeActive: () => isAdminModeActiveMock(),
}));

vi.mock("@/auth", () => ({
  auth: vi.fn().mockResolvedValue({
    accessToken: "access-tok",
    idToken: "id-tok",
  }),
}));

import { getHttpClient } from "../factory";

afterEach(() => {
  vi.unstubAllGlobals();
  isAdminModeActiveMock.mockReset();
});

describe("getHttpClient tier gate (lockout prevention)", () => {
  it("omits X-Admin-Mode when the cookie is set but tier is 'none' (demoted admin, not locked out)", async () => {
    isAdminModeActiveMock.mockResolvedValue(true);

    let capturedHeaders: Headers | undefined;
    const fetchMock = vi.fn();
    // 1st call: getMeService().getIdentity() resolving the tier
    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ email: "u@justadvancetechnology.io", groups: [], adminTier: "none" }),
    });
    // 2nd call: the actual request under test
    fetchMock.mockImplementationOnce((_url: string, init?: RequestInit) => {
      capturedHeaders = new Headers(init?.headers);
      return Promise.resolve({ ok: true, json: async () => ({}) });
    });
    vi.stubGlobal("fetch", fetchMock);

    const client = await getHttpClient();
    await client.get("/x");

    expect(capturedHeaders?.get("x-admin-mode")).toBeNull();
  });

  it("sends X-Admin-Mode: 'true' when the cookie is set and tier is 'full'", async () => {
    isAdminModeActiveMock.mockResolvedValue(true);

    let capturedHeaders: Headers | undefined;
    const fetchMock = vi.fn();
    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ email: "u@justadvancetechnology.io", groups: [], adminTier: "full" }),
    });
    fetchMock.mockImplementationOnce((_url: string, init?: RequestInit) => {
      capturedHeaders = new Headers(init?.headers);
      return Promise.resolve({ ok: true, json: async () => ({}) });
    });
    vi.stubGlobal("fetch", fetchMock);

    const client = await getHttpClient();
    await client.get("/x");

    expect(capturedHeaders?.get("x-admin-mode")).toBe("true");
  });

  it("omits X-Admin-Mode when the /me fetch throws (fail-safe)", async () => {
    isAdminModeActiveMock.mockResolvedValue(true);

    let capturedHeaders: Headers | undefined;
    const fetchMock = vi.fn();
    fetchMock.mockRejectedValueOnce(new Error("network down"));
    fetchMock.mockImplementationOnce((_url: string, init?: RequestInit) => {
      capturedHeaders = new Headers(init?.headers);
      return Promise.resolve({ ok: true, json: async () => ({}) });
    });
    vi.stubGlobal("fetch", fetchMock);

    const client = await getHttpClient();
    await client.get("/x");

    expect(capturedHeaders?.get("x-admin-mode")).toBeNull();
  });
});
