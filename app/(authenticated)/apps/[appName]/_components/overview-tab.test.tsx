// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { OverviewTab } from "./overview-tab";

const fetchAppStatus = vi.fn();
const fetchReleases = vi.fn();
const syncApplication = vi.fn();

vi.mock("../actions", () => ({
  fetchAppStatus: (...a: unknown[]) => fetchAppStatus(...a),
  fetchReleases: (...a: unknown[]) => fetchReleases(...a),
  syncApplication: (...a: unknown[]) => syncApplication(...a),
}));

const props = {
  provider: "aws",
  cluster: "tools-prod-1",
  project_id: "ja-platform",
  app_name: "actions-runner-controller",
  canWrite: false,
};

beforeEach(() => {
  vi.clearAllMocks();
  fetchReleases.mockResolvedValue({ data: { releases: [] } });
});

afterEach(() => cleanup());

describe("OverviewTab status section", () => {
  it("renders the 'no active ArgoCD-managed release' notice when status is notFound", async () => {
    fetchAppStatus.mockResolvedValue({ notFound: true });

    render(<OverviewTab {...props} />);

    expect(
      await screen.findByText(/no active ArgoCD-managed release/i)
    ).toBeInTheDocument();
    // The real status table must not render in this state.
    expect(screen.queryByText(/Sync status/i)).not.toBeInTheDocument();
  });

  it("renders the status table when a real status is returned", async () => {
    fetchAppStatus.mockResolvedValue({
      data: { sync_status: "Synced", health_status: "Healthy", revision: "abcdef123456" },
    });

    render(<OverviewTab {...props} />);

    expect(await screen.findByText(/Sync status/i)).toBeInTheDocument();
    expect(screen.queryByText(/no active ArgoCD-managed release/i)).not.toBeInTheDocument();
  });

  it("shows an error alert for a non-404 failure", async () => {
    fetchAppStatus.mockRejectedValue(new Error("argocd unreachable"));

    render(<OverviewTab {...props} />);

    expect(await screen.findByText(/Failed to load status/i)).toBeInTheDocument();
  });
});
