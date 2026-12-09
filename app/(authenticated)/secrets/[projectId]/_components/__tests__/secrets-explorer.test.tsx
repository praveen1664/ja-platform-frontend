// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { SecretsExplorer } from "../secrets-explorer";
import type { SecretMeta } from "@/lib/types/secrets.types";

// Prevent server-only modules from being resolved in jsdom environment.
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/auth", () => ({ auth: vi.fn() }));
vi.mock("@/lib/services/factory", () => ({
  getSecretsService: vi.fn(),
  getHttpClient: vi.fn(),
  getSchemaService: vi.fn(),
}));

const { mockDelete, mockCreateFolder, mockPush, mockRefresh } = vi.hoisted(() => ({
  mockDelete: vi.fn(),
  mockCreateFolder: vi.fn(),
  mockPush: vi.fn(),
  mockRefresh: vi.fn(),
}));

vi.mock("../../actions", () => ({
  deleteSecretAction: mockDelete,
  createFolderAction: mockCreateFolder,
  deleteFolderAction: vi.fn(),
  revealSecret: vi.fn().mockResolvedValue({ value: "mock" }),
  createSecretAction: vi.fn(),
  updateSecretAction: vi.fn(),
  fetchSecretsProjects: vi.fn().mockResolvedValue({ projects: [], total: 0 }),
  fetchFolderSiblings: vi.fn().mockResolvedValue([]),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, refresh: mockRefresh }),
  usePathname: () => "/secrets/my-project",
}));

const secretA: SecretMeta = {
  key: "API_KEY",
  path: "/",
  version: 1,
  created_at: "",
  updated_at: "",
};
const secretB: SecretMeta = {
  key: "DB_PASS",
  path: "/",
  version: 2,
  created_at: "",
  updated_at: "",
};

const baseProps = {
  projectId: "my-project",
  envColumns: ["dev", "staging", "prod"],
  folderRows: [{ name: "infra", presentIn: ["dev"] }],
  secretRows: [
    {
      key: "API_KEY",
      presentIn: ["dev", "staging"],
      metaByEnv: { dev: secretA, staging: secretA } as Record<string, SecretMeta>,
    },
    {
      key: "DB_PASS",
      presentIn: ["prod"],
      metaByEnv: { prod: secretB } as Record<string, SecretMeta>,
    },
  ],
  writeByEnv: { dev: true, staging: true, prod: false },
  selectedPath: "/",
  createSchema: undefined,
};

beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

describe("SecretsExplorer — RBAC gating", () => {
  it("shows read-only banner and hides write buttons when no env is writable", () => {
    render(
      <SecretsExplorer
        {...baseProps}
        writeByEnv={{ dev: false, staging: false, prod: false }}
      />,
    );
    // Read-only banner must be present
    expect(screen.getByRole("status")).toBeTruthy();
    expect(screen.getByText(/read-only access/i)).toBeTruthy();
    // Write buttons must NOT be present
    expect(screen.queryByRole("button", { name: /new secret/i })).toBeNull();
    expect(screen.queryByRole("button", { name: /new folder/i })).toBeNull();
    expect(screen.queryByRole("button", { name: /paste .env/i })).toBeNull();
  });

  it("shows write buttons and no banner when at least one env is writable", () => {
    render(<SecretsExplorer {...baseProps} />);
    // No read-only banner
    expect(screen.queryByRole("status")).toBeNull();
    // Write buttons present
    expect(screen.getByRole("button", { name: /new secret/i })).toBeTruthy();
    expect(screen.getByRole("button", { name: /new folder/i })).toBeTruthy();
    expect(screen.getByRole("button", { name: /paste .env/i })).toBeTruthy();
  });
});

describe("SecretsExplorer — matrix renders", () => {
  it("renders the matrix with env columns", () => {
    render(<SecretsExplorer {...baseProps} />);
    // Use getAllByText because env names can also appear in the write-env dropdown
    expect(screen.getAllByText("dev").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("staging").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("prod").length).toBeGreaterThanOrEqual(1);
  });

  it("renders secret keys in the matrix", () => {
    render(<SecretsExplorer {...baseProps} />);
    expect(screen.getByRole("button", { name: /open api_key/i })).toBeTruthy();
    expect(screen.getByRole("button", { name: /open db_pass/i })).toBeTruthy();
  });

  it("renders folder names in the matrix", () => {
    render(<SecretsExplorer {...baseProps} />);
    expect(screen.getByText("infra")).toBeTruthy();
  });
});

describe("SecretsExplorer — modal interactions", () => {
  it("clicking New secret opens the new secret dialog", () => {
    render(<SecretsExplorer {...baseProps} />);
    fireEvent.click(screen.getByRole("button", { name: /new secret/i }));
    expect(screen.getByRole("dialog", { name: "New secret" })).toBeTruthy();
  });

  it("clicking a secret key opens the detail modal", () => {
    render(<SecretsExplorer {...baseProps} />);
    fireEvent.click(screen.getByRole("button", { name: /open api_key/i }));
    // The modal should show the secret key in its header
    expect(screen.getByRole("dialog", { name: /api_key/i })).toBeTruthy();
  });

  it("clicking a populated cell also opens the detail modal", () => {
    render(<SecretsExplorer {...baseProps} />);
    fireEvent.click(screen.getByRole("button", { name: /view api_key in dev/i }));
    expect(screen.getByRole("dialog", { name: /api_key/i })).toBeTruthy();
  });
});

describe("SecretsExplorer — breadcrumb navigation", () => {
  it("shows the project id in the breadcrumb at root", () => {
    render(<SecretsExplorer {...baseProps} selectedPath="/" />);
    expect(screen.getByText("my-project")).toBeTruthy();
  });

  it("shows path segments in breadcrumb when inside a subfolder", () => {
    render(<SecretsExplorer {...baseProps} selectedPath="/apps/backend" />);
    expect(screen.getByText("apps")).toBeTruthy();
    expect(screen.getByText("backend")).toBeTruthy();
  });
});
