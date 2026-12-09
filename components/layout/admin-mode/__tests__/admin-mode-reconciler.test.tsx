// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, cleanup, waitFor } from "@testing-library/react";

const disable = vi.fn().mockResolvedValue(undefined);
vi.mock("@/app/actions/admin-mode", () => ({
  enableAdminMode: vi.fn(),
  disableAdminMode: (...a: unknown[]) => disable(...a),
}));

import { AdminModeReconciler } from "../admin-mode-reconciler";

afterEach(() => {
  cleanup();
  disable.mockReset();
});

describe("AdminModeReconciler", () => {
  it("clears admin mode once on mount", async () => {
    render(<AdminModeReconciler />);
    await waitFor(() => expect(disable).toHaveBeenCalledTimes(1));
  });
});
