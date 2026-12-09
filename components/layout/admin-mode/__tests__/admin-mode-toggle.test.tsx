// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";

const enable = vi.fn();
vi.mock("@/app/actions/admin-mode", () => ({
  enableAdminMode: (...a: unknown[]) => enable(...a),
  disableAdminMode: vi.fn(),
}));

import { AdminModeToggle } from "../admin-mode-toggle";

afterEach(() => {
  cleanup();
  enable.mockReset();
});

describe("AdminModeToggle", () => {
  it("shows a confirm dialog before enabling, then calls the action", () => {
    render(<AdminModeToggle active={false} />);
    fireEvent.click(screen.getByRole("button", { name: /enable admin mode/i }));
    // confirm dialog appears
    expect(screen.getByText(/elevated cross-project access/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /^continue$/i }));
    expect(enable).toHaveBeenCalledTimes(1);
  });

  it("renders an active indicator when already in admin mode", () => {
    render(<AdminModeToggle active={true} />);
    expect(screen.getByText(/admin mode: on/i)).toBeInTheDocument();
  });
});
