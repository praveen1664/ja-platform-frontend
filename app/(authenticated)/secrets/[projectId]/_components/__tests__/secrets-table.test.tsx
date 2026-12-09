// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import type { SecretMeta } from "@/lib/types/secrets.types";
import { SecretsTable } from "../secrets-table";

afterEach(cleanup);

const rows: SecretMeta[] = [
  { key: "DB_HOST", path: "/", version: 3, created_at: "", updated_at: "" },
];

describe("SecretsTable", () => {
  it("renders keys and never renders a value column", () => {
    render(<SecretsTable secrets={rows} onSelect={() => {}} canWrite={false} onDelete={() => {}} />);
    expect(screen.getByText("DB_HOST")).toBeTruthy();
    expect(screen.queryByText(/value/i)).toBeNull();
  });
  it("hides delete control when canWrite is false", () => {
    render(<SecretsTable secrets={rows} onSelect={() => {}} canWrite={false} onDelete={() => {}} />);
    expect(screen.queryByRole("button", { name: /delete/i })).toBeNull();
  });
  it("calls onSelect when a row is clicked", () => {
    const onSelect = vi.fn();
    render(<SecretsTable secrets={rows} onSelect={onSelect} canWrite={true} onDelete={() => {}} />);
    fireEvent.click(screen.getByText("DB_HOST"));
    expect(onSelect).toHaveBeenCalledWith(rows[0]);
  });
  it("calls onDelete (not onSelect) when the delete control is clicked", () => {
    const onSelect = vi.fn();
    const onDelete = vi.fn();
    render(<SecretsTable secrets={rows} onSelect={onSelect} canWrite={true} onDelete={onDelete} />);
    fireEvent.click(screen.getByRole("button", { name: /delete/i }));
    expect(onDelete).toHaveBeenCalledWith(rows[0]);
    expect(onSelect).not.toHaveBeenCalled();
  });
});
