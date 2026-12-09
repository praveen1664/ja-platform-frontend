// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { DeleteConfirm } from "../delete-confirm";

afterEach(() => cleanup());

describe("DeleteConfirm", () => {
  it("renders with Confirm/Delete button disabled initially", () => {
    render(<DeleteConfirm name="my-secret" onConfirm={() => {}} onCancel={() => {}} />);
    const btn = screen.getByRole("button", { name: /delete|confirm/i });
    expect((btn as HTMLButtonElement).disabled).toBe(true);
  });

  it("keeps button disabled when the wrong value is typed", () => {
    render(<DeleteConfirm name="my-secret" onConfirm={() => {}} onCancel={() => {}} />);
    const input = screen.getByRole("textbox");
    fireEvent.change(input, { target: { value: "wrong" } });
    const btn = screen.getByRole("button", { name: /delete|confirm/i });
    expect((btn as HTMLButtonElement).disabled).toBe(true);
  });

  it("enables button when exact name is typed and calls onConfirm once when clicked", () => {
    const onConfirm = vi.fn();
    render(<DeleteConfirm name="my-secret" onConfirm={onConfirm} onCancel={() => {}} />);
    const input = screen.getByRole("textbox");
    fireEvent.change(input, { target: { value: "my-secret" } });
    const btn = screen.getByRole("button", { name: /delete|confirm/i });
    expect((btn as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(btn);
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it("calls onCancel when Cancel is clicked", () => {
    const onCancel = vi.fn();
    render(<DeleteConfirm name="my-secret" onConfirm={() => {}} onCancel={onCancel} />);
    fireEvent.click(screen.getByRole("button", { name: /cancel/i }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});
