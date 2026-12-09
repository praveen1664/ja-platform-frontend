// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, act, cleanup } from "@testing-library/react";
import { SecretDetailModal } from "../secret-detail-modal";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/auth", () => ({ auth: vi.fn() }));
vi.mock("@/lib/services/factory", () => ({
  getSecretsService: vi.fn(),
  getHttpClient: vi.fn(),
  getSchemaService: vi.fn(),
}));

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

const baseProps = {
  secretKey: "API_KEY",
  projectId: "my-proj",
  secretPath: "/",
  envColumns: ["dev", "staging", "prod"],
  writeByEnv: { dev: true, staging: true, prod: false },
  presentIn: ["dev", "staging"],
  createSchema: undefined,
  onClose: vi.fn(),
  onMutated: vi.fn(),
};

beforeEach(() => {
  vi.clearAllMocks();
});
afterEach(cleanup);

describe("SecretDetailModal — layout", () => {
  it("renders a row for each env column", () => {
    render(<SecretDetailModal {...baseProps} />);
    expect(screen.getByText("dev")).toBeTruthy();
    expect(screen.getByText("staging")).toBeTruthy();
    expect(screen.getByText("prod")).toBeTruthy();
  });

  it("shows the secret key in the header", () => {
    render(<SecretDetailModal {...baseProps} />);
    expect(screen.getByText("API_KEY")).toBeTruthy();
  });

  it("shows '— not set' for envs not in presentIn", () => {
    render(<SecretDetailModal {...baseProps} />);
    expect(screen.getByText("— not set")).toBeTruthy();
  });

  it("shows masked value for envs in presentIn", () => {
    render(<SecretDetailModal {...baseProps} />);
    const masked = screen.getAllByText("••••••••");
    expect(masked.length).toBe(2); // dev + staging
  });
});

describe("SecretDetailModal — Reveal", () => {
  it("shows value for the revealed env only, not others", async () => {
    mockReveal.mockResolvedValue({ ok: true, value: "s3cret" });
    render(<SecretDetailModal {...baseProps} />);

    const revealBtns = screen.getAllByRole("button", { name: /^reveal/i });
    // There should be 2 (dev + staging)
    expect(revealBtns.length).toBe(2);

    await act(async () => {
      fireEvent.click(revealBtns[0]); // click Reveal for dev
    });
    await waitFor(() => expect(screen.getByText("s3cret")).toBeTruthy());

    // staging is still masked
    expect(screen.getAllByText("••••••••").length).toBe(1);
  });

  it("calls revealSecret with the correct env", async () => {
    mockReveal.mockResolvedValue({ ok: true, value: "devval" });
    render(<SecretDetailModal {...baseProps} />);

    const revealBtns = screen.getAllByRole("button", { name: /^reveal/i });
    await act(async () => {
      fireEvent.click(revealBtns[0]); // dev is first
    });
    await waitFor(() => {
      expect(mockReveal).toHaveBeenCalledWith({
        project_id: "my-proj",
        environment: "dev",
        secret_path: "/",
        name: "API_KEY",
      });
    });
  });

  it("renders revealed value in the contained overflow box (Bug 1)", async () => {
    const longValue = "a".repeat(200);
    mockReveal.mockResolvedValue({ ok: true, value: longValue });
    render(<SecretDetailModal {...baseProps} />);

    const revealBtns = screen.getAllByRole("button", { name: /^reveal/i });
    await act(async () => {
      fireEvent.click(revealBtns[0]);
    });
    await waitFor(() => expect(screen.getByText(longValue)).toBeTruthy());

    // The value should be inside a container with overflow-y-auto and break-all
    const valueEl = screen.getByText(longValue);
    expect(valueEl.className).toMatch(/overflow-y-auto/);
    expect(valueEl.className).toMatch(/break-all/);
  });

  it("hide toggle removes revealed value and reverts button to reveal (Bug 2)", async () => {
    mockReveal.mockResolvedValue({ ok: true, value: "revealed-val" });
    render(<SecretDetailModal {...baseProps} />);

    // Reveal dev
    const revealBtns = screen.getAllByRole("button", { name: /^reveal/i });
    await act(async () => {
      fireEvent.click(revealBtns[0]);
    });
    await waitFor(() => expect(screen.getByText("revealed-val")).toBeTruthy());

    // Now the button should say "hide dev"
    const hideBtn = screen.getByRole("button", { name: /^hide dev$/i });
    expect(hideBtn).toBeTruthy();

    // Click hide
    fireEvent.click(hideBtn);

    // Value should be gone from the DOM
    expect(screen.queryByText("revealed-val")).toBeNull();

    // Button reverts to reveal
    expect(screen.getAllByRole("button", { name: /^reveal/i }).length).toBe(2);
  });
});

describe("SecretDetailModal — Copy", () => {
  it("calls clipboard.writeText but does NOT show the plaintext value", async () => {
    mockReveal.mockResolvedValue({ ok: true, value: "copied-secret" });
    render(<SecretDetailModal {...baseProps} />);

    const copyBtns = screen.getAllByRole("button", { name: /^copy dev$/i });
    expect(copyBtns.length).toBe(1);

    await act(async () => {
      fireEvent.click(copyBtns[0]);
    });
    await waitFor(() => expect(writeText).toHaveBeenCalledWith("copied-secret"));

    // The plaintext must NOT appear in the DOM
    expect(screen.queryByText("copied-secret")).toBeNull();
    // Display still shows masked
    expect(screen.getAllByText("••••••••").length).toBe(2);
  });

  it("calls revealSecret for the copy (fetches value)", async () => {
    mockReveal.mockResolvedValue({ ok: true, value: "v" });
    render(<SecretDetailModal {...baseProps} />);

    const copyBtns = screen.getAllByRole("button", { name: /^copy dev$/i });
    await act(async () => {
      fireEvent.click(copyBtns[0]);
    });
    await waitFor(() =>
      expect(mockReveal).toHaveBeenCalledWith({
        project_id: "my-proj",
        environment: "dev",
        secret_path: "/",
        name: "API_KEY",
      }),
    );
  });

  it("shows a 'Copied' badge after copy and plaintext stays hidden", async () => {
    mockReveal.mockResolvedValue({ ok: true, value: "secret-value" });
    render(<SecretDetailModal {...baseProps} />);

    const copyBtns = screen.getAllByRole("button", { name: /^copy dev$/i });
    await act(async () => {
      fireEvent.click(copyBtns[0]);
    });

    await waitFor(() => expect(screen.getByText("Copied")).toBeTruthy());
    // Plaintext must NOT be in the DOM
    expect(screen.queryByText("secret-value")).toBeNull();
  });
});

describe("SecretDetailModal — absent env with write access", () => {
  it("shows Create button for env not in presentIn when writable", () => {
    // prod is not in presentIn but writeByEnv.prod is false
    // Let's override to make prod writable
    render(
      <SecretDetailModal
        {...baseProps}
        writeByEnv={{ dev: true, staging: true, prod: true }}
      />,
    );
    expect(screen.getByRole("button", { name: /create prod/i })).toBeTruthy();
  });

  it("does NOT show Create button for read-only absent env", () => {
    render(<SecretDetailModal {...baseProps} />);
    // prod is not in presentIn and not writable
    expect(screen.queryByRole("button", { name: /create prod/i })).toBeNull();
  });
});

describe("SecretDetailModal — close behaviors", () => {
  it("calls onClose when close button is clicked", () => {
    const onClose = vi.fn();
    render(<SecretDetailModal {...baseProps} onClose={onClose} />);
    fireEvent.click(screen.getByRole("button", { name: /close/i }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("calls onClose when overlay (backdrop) is clicked", () => {
    const onClose = vi.fn();
    render(<SecretDetailModal {...baseProps} onClose={onClose} />);
    const overlay = screen.getByRole("presentation");
    fireEvent.click(overlay);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("calls onClose on Escape key", () => {
    const onClose = vi.fn();
    render(<SecretDetailModal {...baseProps} onClose={onClose} />);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe("SecretDetailModal — Saved indicator", () => {
  it("shows 'Saved' badge after a successful edit save and keeps modal open", async () => {
    mockUpdate.mockResolvedValue({ ok: true });
    const onMutated = vi.fn();
    render(<SecretDetailModal {...baseProps} onMutated={onMutated} />);

    // Enter edit mode for dev
    const editBtn = screen.getByRole("button", { name: /edit dev/i });
    fireEvent.click(editBtn);

    // Type a new value
    const input = screen.getByRole("textbox", { name: /new value for dev/i });
    fireEvent.change(input, { target: { value: "new-secret" } });

    // Save
    const saveBtn = screen.getByRole("button", { name: /^save$/i });
    await act(async () => {
      fireEvent.click(saveBtn);
    });

    // "Saved" badge should appear
    await waitFor(() => expect(screen.getByText("Saved")).toBeTruthy());

    // Modal is still open (dialog is still in DOM)
    expect(screen.getByRole("dialog")).toBeTruthy();

    // onMutated was called
    expect(onMutated).toHaveBeenCalledTimes(1);

    // Edit mode exited — input should be gone
    expect(screen.queryByRole("textbox", { name: /new value for dev/i })).toBeNull();
  });

  it("shows 'Saved' badge after a successful create save and keeps modal open", async () => {
    mockCreate.mockResolvedValue({ ok: true });
    const onMutated = vi.fn();
    render(
      <SecretDetailModal
        {...baseProps}
        writeByEnv={{ dev: true, staging: true, prod: true }}
        onMutated={onMutated}
      />,
    );

    // Enter create mode for prod (not in presentIn)
    const createBtn = screen.getByRole("button", { name: /create prod/i });
    fireEvent.click(createBtn);

    // Type a value
    const input = screen.getByRole("textbox", { name: /value for prod/i });
    fireEvent.change(input, { target: { value: "brand-new" } });

    // Save (the "Create" button in the form)
    const saveBtn = screen.getByRole("button", { name: /^create$/i });
    await act(async () => {
      fireEvent.click(saveBtn);
    });

    // "Saved" badge should appear
    await waitFor(() => expect(screen.getByText("Saved")).toBeTruthy());

    // Modal is still open
    expect(screen.getByRole("dialog")).toBeTruthy();

    // onMutated was called
    expect(onMutated).toHaveBeenCalledTimes(1);
  });
});
