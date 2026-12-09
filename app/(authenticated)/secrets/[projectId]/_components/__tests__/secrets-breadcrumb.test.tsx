// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup, waitFor } from "@testing-library/react";
import { SecretsBreadcrumb } from "../secrets-breadcrumb";

// Server-only module stubs
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/auth", () => ({ auth: vi.fn() }));
vi.mock("@/lib/services/factory", () => ({
  getSecretsService: vi.fn(),
  getHttpClient: vi.fn(),
  getSchemaService: vi.fn(),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  usePathname: () => "/secrets/my-project",
}));

const { mockFetchProjects, mockFetchSiblings } = vi.hoisted(() => ({
  mockFetchProjects: vi.fn(),
  mockFetchSiblings: vi.fn(),
}));

vi.mock("../../../actions", () => ({
  fetchSecretsProjects: mockFetchProjects,
  fetchFolderSiblings: mockFetchSiblings,
  deleteSecretAction: vi.fn(),
  createFolderAction: vi.fn(),
  deleteFolderAction: vi.fn(),
  revealSecret: vi.fn().mockResolvedValue({ value: "mock" }),
  createSecretAction: vi.fn(),
  updateSecretAction: vi.fn(),
  fetchSecrets: vi.fn(),
}));

const baseProps = {
  projectId: "my-project",
  projectName: "My Project",
  currentPath: "/apps/authentik/agent-maya",
  envColumns: ["dev", "staging"],
  onNavigateProject: vi.fn(),
  onNavigatePath: vi.fn(),
};

beforeEach(() => {
  vi.clearAllMocks();
  mockFetchProjects.mockResolvedValue({
    projects: [
      { id: "my-project", name: "My Project", slug: "my-project" },
      { id: "other-project", name: "Other Project", slug: "other-project" },
    ],
    total: 2,
  });
  mockFetchSiblings.mockResolvedValue(["authentik", "nginx", "redis"]);
});

afterEach(cleanup);

describe("SecretsBreadcrumb — project segment dropdown", () => {
  it("clicking the project segment opens a dropdown and lists projects", async () => {
    render(<SecretsBreadcrumb {...baseProps} />);
    const projectBtn = screen.getByRole("button", { name: /My Project/i });
    fireEvent.click(projectBtn);
    // Loading state first
    expect(await screen.findByText("Loading…")).toBeTruthy();
    // After resolve, shows project names
    await waitFor(() => expect(screen.queryByText("Loading…")).toBeNull());
    // "My Project" appears in the trigger button AND in the dropdown list
    expect(screen.getAllByText("My Project").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("Other Project")).toBeTruthy();
  });

  it("clicking a project in the dropdown calls onNavigateProject with its slug", async () => {
    const onNavigateProject = vi.fn();
    render(<SecretsBreadcrumb {...baseProps} onNavigateProject={onNavigateProject} />);
    fireEvent.click(screen.getByRole("button", { name: /My Project/i }));
    await waitFor(() => expect(screen.queryByText("Loading…")).toBeNull());
    fireEvent.click(screen.getByText("Other Project"));
    expect(onNavigateProject).toHaveBeenCalledWith("other-project");
  });

  it("highlights the current project", async () => {
    render(<SecretsBreadcrumb {...baseProps} />);
    fireEvent.click(screen.getByRole("button", { name: /My Project/i }));
    await waitFor(() => expect(screen.queryByText("Loading…")).toBeNull());
    // The current project button should have the highlighted class
    const listbox = screen.getByRole("listbox");
    const currentOpt = listbox.querySelector('[aria-selected="true"] button');
    expect(currentOpt).toBeTruthy();
    expect(currentOpt?.className).toContain("text-blue-600");
  });
});

describe("SecretsBreadcrumb — path segment dropdown", () => {
  it("clicking a path segment calls fetchFolderSiblings with the correct parent path", async () => {
    render(<SecretsBreadcrumb {...baseProps} currentPath="/apps/authentik" />);
    // "authentik" is the second segment (index 1 in pathSegments, dropdown index 2)
    // Its parent path is "/apps"
    const buttons = screen.getAllByRole("button");
    const authentikBtn = buttons.find((b) => b.textContent?.includes("authentik"));
    expect(authentikBtn).toBeTruthy();
    fireEvent.click(authentikBtn!);
    await waitFor(() => expect(mockFetchSiblings).toHaveBeenCalled());
    expect(mockFetchSiblings).toHaveBeenCalledWith("my-project", "/apps", ["dev", "staging"]);
  });

  it("clicking a path segment lists sibling folders", async () => {
    mockFetchSiblings.mockResolvedValue(["authentik", "nginx", "redis"]);
    render(<SecretsBreadcrumb {...baseProps} currentPath="/apps/authentik" />);
    const buttons = screen.getAllByRole("button");
    const authentikBtn = buttons.find((b) => b.textContent?.includes("authentik"));
    fireEvent.click(authentikBtn!);
    await waitFor(() => expect(screen.getByText("nginx")).toBeTruthy());
    // "authentik" appears in the nav button AND the dropdown; just check nginx and redis are in the list
    expect(screen.getAllByText("authentik").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("redis")).toBeTruthy();
  });

  it("clicking a folder in the dropdown calls onNavigatePath with the joined path", async () => {
    const onNavigatePath = vi.fn();
    mockFetchSiblings.mockResolvedValue(["authentik", "nginx"]);
    render(
      <SecretsBreadcrumb
        {...baseProps}
        currentPath="/apps/authentik"
        onNavigatePath={onNavigatePath}
      />,
    );
    const buttons = screen.getAllByRole("button");
    const authentikBtn = buttons.find((b) => b.textContent?.includes("authentik"));
    fireEvent.click(authentikBtn!);
    await waitFor(() => expect(screen.getByText("nginx")).toBeTruthy());
    fireEvent.click(screen.getByText("nginx"));
    expect(onNavigatePath).toHaveBeenCalledWith("/apps/nginx");
  });

  it("clicking the first path segment uses / as parent path", async () => {
    mockFetchSiblings.mockResolvedValue(["apps", "infra"]);
    render(<SecretsBreadcrumb {...baseProps} currentPath="/apps" />);
    const buttons = screen.getAllByRole("button");
    const appsBtn = buttons.find((b) => b.textContent?.includes("apps"));
    fireEvent.click(appsBtn!);
    await waitFor(() => expect(mockFetchSiblings).toHaveBeenCalled());
    expect(mockFetchSiblings).toHaveBeenCalledWith("my-project", "/", ["dev", "staging"]);
  });

  it("clicking a folder at root level produces correct path (no double slash)", async () => {
    const onNavigatePath = vi.fn();
    mockFetchSiblings.mockResolvedValue(["apps", "infra"]);
    render(
      <SecretsBreadcrumb
        {...baseProps}
        currentPath="/apps"
        onNavigatePath={onNavigatePath}
      />,
    );
    const buttons = screen.getAllByRole("button");
    const appsBtn = buttons.find((b) => b.textContent?.includes("apps"));
    fireEvent.click(appsBtn!);
    await waitFor(() => expect(screen.getByText("infra")).toBeTruthy());
    fireEvent.click(screen.getByText("infra"));
    expect(onNavigatePath).toHaveBeenCalledWith("/infra");
  });
});

describe("SecretsBreadcrumb — close behavior", () => {
  it("pressing Escape closes the dropdown", async () => {
    render(<SecretsBreadcrumb {...baseProps} />);
    fireEvent.click(screen.getByRole("button", { name: /My Project/i }));
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeTruthy());
    fireEvent.keyDown(document, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
  });

  it("clicking outside closes the dropdown", async () => {
    render(
      <div>
        <SecretsBreadcrumb {...baseProps} />
        <button type="button" data-testid="outside">Outside</button>
      </div>,
    );
    fireEvent.click(screen.getByRole("button", { name: /My Project/i }));
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeTruthy());
    fireEvent.mouseDown(screen.getByTestId("outside"));
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
  });

  it("clicking the same segment button again closes the dropdown", async () => {
    render(<SecretsBreadcrumb {...baseProps} />);
    const projectBtn = screen.getByRole("button", { name: /My Project/i });
    fireEvent.click(projectBtn);
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeTruthy());
    fireEvent.click(projectBtn);
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
  });

  it("only one dropdown is open at a time", async () => {
    mockFetchSiblings.mockResolvedValue(["apps"]);
    render(<SecretsBreadcrumb {...baseProps} currentPath="/apps" />);
    // Open project dropdown
    fireEvent.click(screen.getByRole("button", { name: /My Project/i }));
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeTruthy());
    // Open path dropdown — project one should close
    const buttons = screen.getAllByRole("button");
    const appsBtn = buttons.find((b) => b.textContent?.includes("apps"));
    fireEvent.click(appsBtn!);
    await waitFor(() => expect(mockFetchSiblings).toHaveBeenCalled());
    // Only one listbox
    expect(screen.getAllByRole("listbox").length).toBe(1);
  });
});

describe("SecretsBreadcrumb — caching", () => {
  it("does not refetch if dropdown is reopened for the same segment", async () => {
    render(<SecretsBreadcrumb {...baseProps} />);
    const projectBtn = screen.getByRole("button", { name: /My Project/i });
    // Open
    fireEvent.click(projectBtn);
    await waitFor(() => expect(screen.queryByText("Loading…")).toBeNull());
    // Close
    fireEvent.keyDown(document, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
    // Reopen
    fireEvent.click(projectBtn);
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeTruthy());
    // fetchSecretsProjects should only have been called once
    expect(mockFetchProjects).toHaveBeenCalledTimes(1);
  });
});
