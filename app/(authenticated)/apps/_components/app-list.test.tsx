// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { AppList } from "./app-list";
import type { App } from "@/lib/types/app.types";

// Mock server action
vi.mock("../actions", () => ({
  refreshApps: vi.fn().mockResolvedValue([]),
}));

// Mock next/link
vi.mock("next/link", () => ({
  default: ({
    children,
    href,
  }: {
    children: React.ReactNode;
    href: string;
  }) => <a href={href}>{children}</a>,
}));

const makeApp = (overrides: Partial<App> = {}): App => ({
  name: "test-app",
  cluster: "dev-1",
  provider: "aws",
  project_id: "group-proj",
  group: "mygroup",
  ...overrides,
});

const sampleApps: App[] = [
  makeApp({
    name: "app-a",
    group: "alpha",
    provider: "aws",
    cluster: "dev-1",
    project_id: "alpha-proj",
  }),
  makeApp({
    name: "app-b",
    group: "alpha",
    provider: "ovh",
    cluster: "dev-2",
    project_id: "alpha-proj",
  }),
  makeApp({
    name: "app-c",
    group: "beta",
    provider: "aws",
    cluster: "dev-1",
    project_id: "beta-proj",
  }),
];

describe("AppList", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it("renders group cards with correct stats", () => {
    render(<AppList apps={sampleApps} />);

    // Two groups: alpha (2 apps) and beta (1 app)
    expect(screen.getByText("alpha")).toBeInTheDocument();
    expect(screen.getByText("beta")).toBeInTheDocument();
    expect(screen.getByText(/2 apps/)).toBeInTheDocument();
    expect(screen.getByText("3 apps in 2 groups")).toBeInTheDocument();
  });

  it("expands group on click and shows apps", () => {
    render(<AppList apps={sampleApps} />);

    // Use getAllByText since "alpha" may appear in summary too; closest button is the group header
    const alphaHeaders = screen.getAllByText("alpha");
    const alphaButton = alphaHeaders[0].closest("button")!;
    fireEvent.click(alphaButton);

    // Should show alpha's apps
    expect(screen.getByText("app-a")).toBeInTheDocument();
    expect(screen.getByText("app-b")).toBeInTheDocument();
  });

  it("collapses group on second click", () => {
    const { container } = render(<AppList apps={sampleApps} />);

    // Find the first group header button via DOM traversal
    const groupButtons = container.querySelectorAll("button");
    const alphaButton = Array.from(groupButtons).find((btn) =>
      btn.textContent?.includes("alpha")
    )!;

    fireEvent.click(alphaButton); // expand
    expect(screen.queryAllByText("app-a").length).toBeGreaterThan(0);

    fireEvent.click(alphaButton); // collapse
    expect(screen.queryAllByText("app-a")).toHaveLength(0);
  });

  it("filters apps by search and hides group cards", () => {
    const { container } = render(<AppList apps={sampleApps} />);

    const searchInput = container.querySelector("input")!;
    fireEvent.change(searchInput, { target: { value: "app-c" } });

    // Should show filtered result
    expect(screen.queryAllByText("app-c").length).toBeGreaterThan(0);
    // Group cards summary should be replaced by search results count
    expect(screen.getByText(/1 result/i)).toBeInTheDocument();
    // Group header "3 apps in 2 groups" should be gone
    expect(screen.queryAllByText(/in 2 groups/)).toHaveLength(0);
  });

  it("shows empty state when no apps", () => {
    render(<AppList apps={[]} />);
    expect(screen.getByText("No apps yet")).toBeInTheDocument();
  });

  it("does not render Create App button (lives in parent page.tsx)", () => {
    render(<AppList apps={sampleApps} />);
    // The "Create App" button is in page.tsx, not AppList
    expect(screen.queryByText("Create App")).not.toBeInTheDocument();
  });
});
