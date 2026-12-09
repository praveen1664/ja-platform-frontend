// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";

const disable = vi.fn();
vi.mock("@/app/actions/admin-mode", () => ({
  enableAdminMode: vi.fn(),
  disableAdminMode: (...a: unknown[]) => disable(...a),
}));

import { AdminModeBanner } from "../admin-mode-banner";

afterEach(() => {
  cleanup();
  disable.mockReset();
});

describe("AdminModeBanner", () => {
  it("shows elevated-access text and an exit control that clears admin mode", () => {
    render(<AdminModeBanner />);
    expect(screen.getByText(/admin mode active/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /exit/i }));
    expect(disable).toHaveBeenCalledTimes(1);
  });
});
