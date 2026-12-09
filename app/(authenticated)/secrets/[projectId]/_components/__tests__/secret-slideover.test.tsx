// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, act, cleanup } from "@testing-library/react";
import { SecretSlideover } from "../secret-slideover";
import type { SecretMeta } from "@/lib/types/secrets.types";

// Prevent next/cache and @/auth from being resolved — they pull in next-auth
// server internals that do not resolve in the jsdom test environment.
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/auth", () => ({ auth: vi.fn() }));
vi.mock("@/lib/services/factory", () => ({
  getSecretsService: vi.fn(),
}));

// Use vi.hoisted so the spy references are available inside the factory closure
// even after vi.mock is hoisted to the top of the file.
const { mockReveal, mockCreate, mockUpdate } = vi.hoisted(() => ({
  mockReveal: vi.fn(),
  mockCreate: vi.fn(),
  mockUpdate: vi.fn(),
}));

vi.mock("../../../actions", () => ({
  revealSecret: mockReveal,
  createSecretAction: mockCreate,
  updateSecretAction: mockUpdate,
}));

// Mock clipboard
const writeText = vi.fn().mockResolvedValue(undefined);
Object.defineProperty(navigator, "clipboard", {
  value: { writeText },
  writable: true,
});

const meta: SecretMeta = { key: "DB_PASS", path: "/", version: 1, created_at: "", updated_at: "" };

const minimalSchema: Record<string, unknown> = {
  $schema: "http://json-schema.org/draft-07/schema#",
  type: "object",
  required: ["name", "value"],
  properties: {
    project_id: { type: "string" },
    environment: { type: "string" },
    secret_path: { type: "string" },
    name: { type: "string", minLength: 1 },
    value: { type: "string", minLength: 1 },
  },
};

beforeEach(() => vi.clearAllMocks());
afterEach(() => cleanup());

describe("SecretSlideover (view)", () => {
  it("masks the value until Reveal is clicked, then fetches and shows it", async () => {
    mockReveal.mockResolvedValue({ ok: true, value: "s3cret", comment: "c" });
    render(
      <SecretSlideover mode="view" projectId="p" environment="dev" secretPath="/" secret={meta} canWrite={false} onClose={() => {}} onMutated={() => {}} />,
    );
    expect(screen.queryByText("s3cret")).toBeNull();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /reveal/i }));
    });
    await waitFor(() => expect(screen.getByText("s3cret")).toBeTruthy());
    expect(mockReveal).toHaveBeenCalledWith({ project_id: "p", environment: "dev", secret_path: "/", name: "DB_PASS" });
  });

  it("Copy fetches value and writes to clipboard WITHOUT revealing plaintext in DOM", async () => {
    mockReveal.mockResolvedValue({ ok: true, value: "clipboard-secret" });
    render(
      <SecretSlideover mode="view" projectId="p" environment="dev" secretPath="/" secret={meta} canWrite={false} onClose={() => {}} onMutated={() => {}} />,
    );
    // The value is masked before copy
    expect(screen.getByText("••••••••")).toBeTruthy();

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /copy/i }));
    });

    await waitFor(() => expect(writeText).toHaveBeenCalledWith("clipboard-secret"));

    // The plaintext must NOT be rendered in the DOM after copy
    expect(screen.queryByText("clipboard-secret")).toBeNull();
    // Still shows masked
    expect(screen.getByText("••••••••")).toBeTruthy();
    // revealSecret WAS called (to fetch the value for clipboard)
    expect(mockReveal).toHaveBeenCalledWith({
      project_id: "p",
      environment: "dev",
      secret_path: "/",
      name: "DB_PASS",
    });
  });

  it("hides Edit when canWrite is false and shows a read-only indicator", () => {
    render(
      <SecretSlideover mode="view" projectId="p" environment="dev" secretPath="/" secret={meta} canWrite={false} onClose={() => {}} onMutated={() => {}} />,
    );
    expect(screen.queryByRole("button", { name: /edit/i })).toBeNull();
    expect(screen.getByText(/read-only/i)).toBeTruthy();
  });

  it("shows Edit button when canWrite is true", () => {
    render(
      <SecretSlideover mode="view" projectId="p" environment="dev" secretPath="/" secret={meta} canWrite={true} onClose={() => {}} onMutated={() => {}} />,
    );
    expect(screen.getByRole("button", { name: /edit/i })).toBeTruthy();
    expect(screen.queryByText(/read-only/i)).toBeNull();
  });

  it("calls onEdit exactly once when Edit button is clicked with canWrite=true", () => {
    const onEdit = vi.fn();
    render(
      <SecretSlideover
        mode="view"
        projectId="p"
        environment="dev"
        secretPath="/"
        secret={meta}
        canWrite={true}
        onClose={() => {}}
        onEdit={onEdit}
        onMutated={() => {}}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /edit/i }));
    expect(onEdit).toHaveBeenCalledTimes(1);
  });
});

describe("SecretSlideover (create)", () => {
  it("shows inline validation errors and does NOT call createSecretAction when submitted empty", async () => {
    mockCreate.mockResolvedValue({ ok: true });
    const onMutated = vi.fn();
    render(
      <SecretSlideover
        mode="create"
        projectId="proj1"
        environment="dev"
        secretPath="/mypath"
        createSchema={minimalSchema}
        canWrite={true}
        onClose={() => {}}
        onMutated={onMutated}
      />,
    );
    // Submit without filling in anything
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /create|save/i }));
    });
    // Validation errors appear (there may be multiple — check for at least one)
    await waitFor(() => {
      const errors = screen.getAllByRole("listitem");
      expect(errors.length).toBeGreaterThan(0);
      expect(
        errors.some((el) =>
          /missing required property|required|invalid|must NOT have fewer|minLength/i.test(el.textContent ?? ""),
        ),
      ).toBe(true);
    });
    expect(mockCreate).not.toHaveBeenCalled();
    expect(onMutated).not.toHaveBeenCalled();
  });

  it("calls createSecretAction with bound context fields + user inputs and fires onMutated on success", async () => {
    mockCreate.mockResolvedValue({ ok: true });
    const onMutated = vi.fn();
    render(
      <SecretSlideover
        mode="create"
        projectId="proj1"
        environment="dev"
        secretPath="/mypath"
        createSchema={minimalSchema}
        canWrite={true}
        onClose={() => {}}
        onMutated={onMutated}
      />,
    );
    // Fill in name
    const nameInput = screen.getByPlaceholderText(/name/i);
    fireEvent.change(nameInput, { target: { value: "MY_KEY" } });
    // Fill in value
    const valueInput = screen.getByPlaceholderText(/value/i);
    fireEvent.change(valueInput, { target: { value: "my-secret-value" } });
    // Submit
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /create|save/i }));
    });
    await waitFor(() => expect(mockCreate).toHaveBeenCalledTimes(1));
    expect(mockCreate).toHaveBeenCalledWith({
      project_id: "proj1",
      environment: "dev",
      secret_path: "/mypath",
      name: "MY_KEY",
      value: "my-secret-value",
    });
    await waitFor(() => expect(onMutated).toHaveBeenCalledTimes(1));
  });
});

describe("SecretSlideover (edit)", () => {
  it("shows the key read-only and calls updateSecretAction on save", async () => {
    mockUpdate.mockResolvedValue({ ok: true });
    const onMutated = vi.fn();
    render(
      <SecretSlideover
        mode="edit"
        projectId="proj1"
        environment="dev"
        secretPath="/"
        secret={meta}
        createSchema={minimalSchema}
        canWrite={true}
        onClose={() => {}}
        onMutated={onMutated}
      />,
    );
    // Key should be shown as disabled/read-only
    const keyInput = screen.getByDisplayValue("DB_PASS");
    expect((keyInput as HTMLInputElement).disabled).toBe(true);
    // Fill in a new value
    const valueInput = screen.getByPlaceholderText(/value/i);
    fireEvent.change(valueInput, { target: { value: "new-value" } });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /save/i }));
    });
    await waitFor(() => expect(mockUpdate).toHaveBeenCalledTimes(1));
    expect(mockUpdate).toHaveBeenCalledWith({
      project_id: "proj1",
      environment: "dev",
      secret_path: "/",
      name: "DB_PASS",
      value: "new-value",
    });
    await waitFor(() => expect(onMutated).toHaveBeenCalledTimes(1));
  });
});
