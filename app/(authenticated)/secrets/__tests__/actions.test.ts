import { describe, it, expect, vi, beforeEach } from "vitest";

const svc = {
  getSecret: vi.fn(),
  createSecret: vi.fn(),
  updateSecret: vi.fn(),
  deleteSecret: vi.fn(),
  createFolder: vi.fn(),
  deleteFolder: vi.fn(),
  listSecrets: vi.fn(),
};

const { AuthenticationError, getSecretsService } = vi.hoisted(() => {
  class AuthenticationError extends Error {
    constructor(message = "Authentication required") {
      super(message);
      this.name = "AuthenticationError";
    }
  }
  return { AuthenticationError, getSecretsService: vi.fn() };
});

vi.mock("@/lib/services/factory", () => ({
  getSecretsService,
  AuthenticationError,
}));
const revalidatePath = vi.fn();
vi.mock("next/cache", () => ({ revalidatePath: (...a: unknown[]) => revalidatePath(...a) }));

import {
  revealSecret,
  createSecretAction,
  updateSecretAction,
  deleteSecretAction,
  createFolderAction,
  deleteFolderAction,
  createFolderInEnvsAction,
  bulkCreateSecretsAction,
  createSecretInEnvsAction,
  fetchSecretsAtPath,
  fetchFolderSiblings,
} from "../actions";

const SESSION_EXPIRED = "Your session has expired. Please sign in again.";

beforeEach(() => {
  vi.clearAllMocks();
  getSecretsService.mockImplementation(async () => svc);
});

describe("secrets actions", () => {
  it("revealSecret returns value + comment from the detail call", async () => {
    svc.getSecret.mockResolvedValue({ secret: { key: "K", value: "v", comment: "c", path: "/", version: 1, created_at: "", updated_at: "" } });
    const out = await revealSecret({ project_id: "p", environment: "dev", secret_path: "/", name: "K" });
    expect(out).toEqual({ ok: true, value: "v", comment: "c" });
  });

  it("revealSecret returns a friendly failure instead of throwing when the session has expired", async () => {
    getSecretsService.mockRejectedValueOnce(new AuthenticationError("No valid session"));
    const out = await revealSecret({ project_id: "p", environment: "dev", secret_path: "/", name: "K" });
    expect(out).toEqual({ ok: false, error: SESSION_EXPIRED });
  });

  it("createSecretAction revalidates the explorer path", async () => {
    svc.createSecret.mockResolvedValue({ secret: { key: "K", version: 1, path: "/" } });
    const res = await createSecretAction({ project_id: "p", environment: "dev", secret_path: "/", name: "K", value: "v" });
    expect(res).toEqual({ ok: true });
    expect(svc.createSecret).toHaveBeenCalled();
    expect(revalidatePath).toHaveBeenCalledWith("/secrets/p");
  });

  it("createSecretAction returns a friendly failure instead of throwing when the session has expired", async () => {
    getSecretsService.mockRejectedValueOnce(new AuthenticationError("No valid session"));
    const res = await createSecretAction({ project_id: "p", environment: "dev", secret_path: "/", name: "K", value: "v" });
    expect(res).toEqual({ ok: false, error: SESSION_EXPIRED });
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("updateSecretAction returns a friendly failure instead of throwing when the session has expired", async () => {
    getSecretsService.mockRejectedValueOnce(new AuthenticationError("No valid session"));
    const res = await updateSecretAction({ project_id: "p", environment: "dev", secret_path: "/", name: "K", value: "v" });
    expect(res).toEqual({ ok: false, error: SESSION_EXPIRED });
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("deleteSecretAction returns a friendly failure instead of throwing when the session has expired", async () => {
    getSecretsService.mockRejectedValueOnce(new AuthenticationError("No valid session"));
    const res = await deleteSecretAction({ project_id: "p", environment: "dev", secret_path: "/", name: "K" });
    expect(res).toEqual({ ok: false, error: SESSION_EXPIRED });
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("createFolderAction returns a friendly failure instead of throwing when the session has expired", async () => {
    getSecretsService.mockRejectedValueOnce(new AuthenticationError("No valid session"));
    const res = await createFolderAction({ project_id: "p", environment: "dev", secret_path: "/", name: "F" });
    expect(res).toEqual({ ok: false, error: SESSION_EXPIRED });
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("deleteFolderAction returns a friendly failure instead of throwing when the session has expired", async () => {
    getSecretsService.mockRejectedValueOnce(new AuthenticationError("No valid session"));
    const res = await deleteFolderAction({ project_id: "p", environment: "dev", secret_path: "/", name: "F" });
    expect(res).toEqual({ ok: false, error: SESSION_EXPIRED });
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("createFolderInEnvsAction returns a friendly failure per env instead of throwing when the session has expired", async () => {
    getSecretsService.mockRejectedValueOnce(new AuthenticationError("No valid session"));
    const res = await createFolderInEnvsAction(
      { project_id: "p", secret_path: "/" },
      "F",
      ["dev", "staging"],
    );
    expect(res).toEqual([
      { env: "dev", status: "failed", error: SESSION_EXPIRED },
      { env: "staging", status: "failed", error: SESSION_EXPIRED },
    ]);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("bulkCreateSecretsAction returns per-key results with partial success", async () => {
    svc.createSecret
      .mockResolvedValueOnce({ secret: { key: "A", version: 1, path: "/" } })
      .mockRejectedValueOnce(new Error("boom"));
    const res = await bulkCreateSecretsAction(
      { project_id: "p", environment: "dev", secret_path: "/" },
      [{ key: "A", value: "1", lineNumber: 1 }, { key: "B", value: "2", lineNumber: 2 }],
    );
    expect(res).toEqual([
      { key: "A", status: "created" },
      { key: "B", status: "failed", error: "boom" },
    ]);
  });

  it("bulkCreateSecretsAction returns a friendly failure per row instead of throwing when the session has expired", async () => {
    getSecretsService.mockRejectedValueOnce(new AuthenticationError("No valid session"));
    const res = await bulkCreateSecretsAction(
      { project_id: "p", environment: "dev", secret_path: "/" },
      [{ key: "A", value: "1", lineNumber: 1 }, { key: "B", value: "2", lineNumber: 2 }],
    );
    expect(res).toEqual([
      { key: "A", status: "failed", error: SESSION_EXPIRED },
      { key: "B", status: "failed", error: SESSION_EXPIRED },
    ]);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("createSecretInEnvsAction returns a friendly failure per env instead of throwing when the session has expired", async () => {
    getSecretsService.mockRejectedValueOnce(new AuthenticationError("No valid session"));
    const res = await createSecretInEnvsAction(
      { project_id: "p", secret_path: "/" },
      "K",
      { dev: "v1", staging: "v2" },
    );
    expect(res).toEqual([
      { env: "dev", status: "failed", error: SESSION_EXPIRED },
      { env: "staging", status: "failed", error: SESSION_EXPIRED },
    ]);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("fetchSecretsAtPath fails soft to empty results instead of throwing when the session has expired", async () => {
    getSecretsService.mockRejectedValueOnce(new AuthenticationError("No valid session"));
    const res = await fetchSecretsAtPath("p", "dev", "/");
    expect(res).toEqual({ secrets: [], folders: [] });
  });

  it("fetchFolderSiblings fails soft to an empty list instead of throwing when the session has expired", async () => {
    getSecretsService.mockRejectedValueOnce(new AuthenticationError("No valid session"));
    const res = await fetchFolderSiblings("p", "/", ["dev"]);
    expect(res).toEqual([]);
  });
});
