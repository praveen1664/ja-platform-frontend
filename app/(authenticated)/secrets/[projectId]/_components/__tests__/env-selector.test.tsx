// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { EnvSelector } from "../env-selector";

afterEach(cleanup);

describe("EnvSelector", () => {
  it("renders all options and marks the selected one", () => {
    render(
      <EnvSelector envList={["dev", "prod"]} selected="dev" onChange={() => {}} />
    );
    expect(screen.getByText("dev")).toBeTruthy();
    expect(screen.getByText("prod")).toBeTruthy();
    const select = screen.getByRole("combobox") as HTMLSelectElement;
    expect(select.value).toBe("dev");
  });

  it("calls onChange with the new value when the select changes", () => {
    const onChange = vi.fn();
    render(
      <EnvSelector envList={["dev", "prod"]} selected="dev" onChange={onChange} />
    );
    const select = screen.getByRole("combobox");
    fireEvent.change(select, { target: { value: "prod" } });
    expect(onChange).toHaveBeenCalledWith("prod");
  });
});
