import { describe, it, expect, vi, beforeEach } from "vitest";

// vi.hoisted is required here: with two separate vi.mock() calls in one file,
// Vitest's hoisting of a subsequent static import of a real module (which
// itself imports both "next/headers" and "next/cache") can run before plain
// top-level consts are initialized ("Cannot access '...' before
// initialization"). vi.hoisted guarantees these are defined first.
const { setMock, deleteMock, revalidateMock } = vi.hoisted(() => ({
  setMock: vi.fn(),
  deleteMock: vi.fn(),
  revalidateMock: vi.fn(),
}));
vi.mock("next/headers", () => ({
  cookies: async () => ({ set: setMock, delete: deleteMock }),
}));
vi.mock("next/cache", () => ({ revalidatePath: revalidateMock }));

import { enableAdminMode, disableAdminMode } from "../admin-mode";
import { ADMIN_MODE_COOKIE } from "@/lib/admin-mode";

describe("admin-mode server actions", () => {
  beforeEach(() => {
    setMock.mockReset();
    deleteMock.mockReset();
    revalidateMock.mockReset();
  });

  it("enableAdminMode sets an httpOnly cookie and revalidates", async () => {
    await enableAdminMode();
    expect(setMock).toHaveBeenCalledWith(
      ADMIN_MODE_COOKIE,
      "true",
      expect.objectContaining({ httpOnly: true, sameSite: "lax", path: "/" })
    );
    expect(revalidateMock).toHaveBeenCalledWith("/", "layout");
  });

  it("disableAdminMode deletes the cookie and revalidates", async () => {
    await disableAdminMode();
    expect(deleteMock).toHaveBeenCalledWith(ADMIN_MODE_COOKIE);
    expect(revalidateMock).toHaveBeenCalledWith("/", "layout");
  });
});
