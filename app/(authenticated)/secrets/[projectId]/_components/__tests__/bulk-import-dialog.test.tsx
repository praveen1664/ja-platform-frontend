// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, cleanup } from "@testing-library/react";

const bulkCreateSecretsAction = vi.fn();
vi.mock("../../../actions", () => ({
  bulkCreateSecretsAction: (...a: unknown[]) => bulkCreateSecretsAction(...a),
}));

// Prevent next/cache and @/auth from being resolved — they pull in next-auth
// server internals that do not resolve in the jsdom test environment.
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/auth", () => ({ auth: vi.fn() }));
vi.mock("@/lib/services/factory", () => ({
  getSecretsService: vi.fn(),
}));

import { BulkImportDialog } from "../bulk-import-dialog";

beforeEach(() => vi.clearAllMocks());
afterEach(() => cleanup());

describe("BulkImportDialog", () => {
  it("parses pasted .env, submits rows, and shows per-key results", async () => {
    bulkCreateSecretsAction.mockResolvedValue([
      { key: "A", status: "created" },
      { key: "B", status: "failed", error: "boom" },
    ]);
    render(<BulkImportDialog projectId="p" environment="dev" secretPath="/" onClose={() => {}} onImported={() => {}} />);
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "A=1\nB=2" } });
    fireEvent.click(screen.getByRole("button", { name: /import/i }));
    await waitFor(() => expect(screen.getByText(/boom/)).toBeTruthy());
    expect(bulkCreateSecretsAction).toHaveBeenCalledWith(
      { project_id: "p", environment: "dev", secret_path: "/" },
      [{ key: "A", value: "1", lineNumber: 1 }, { key: "B", value: "2", lineNumber: 2 }],
    );
    expect(screen.getByText(/1 created/i)).toBeTruthy();
    expect(screen.getByText(/1 failed/i)).toBeTruthy();
  });
});
