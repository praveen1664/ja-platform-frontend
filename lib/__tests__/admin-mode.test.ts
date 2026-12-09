import { describe, it, expect, vi, beforeEach } from "vitest";

const getMock = vi.fn();
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: getMock }),
}));

import { ADMIN_MODE_COOKIE, isAdminModeActive } from "../admin-mode";

describe("isAdminModeActive", () => {
  beforeEach(() => getMock.mockReset());

  it("cookie name is jas_admin_mode", () => {
    expect(ADMIN_MODE_COOKIE).toBe("jas_admin_mode");
  });

  it("true when cookie value is 'true'", async () => {
    getMock.mockReturnValue({ value: "true" });
    expect(await isAdminModeActive()).toBe(true);
  });

  it("false when cookie absent", async () => {
    getMock.mockReturnValue(undefined);
    expect(await isAdminModeActive()).toBe(false);
  });
});
