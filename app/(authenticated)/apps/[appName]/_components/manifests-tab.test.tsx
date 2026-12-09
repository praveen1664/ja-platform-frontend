// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { ManifestsTab } from "./manifests-tab";

const fetchManifests = vi.fn();

vi.mock("../actions", () => ({
  fetchManifests: (...a: unknown[]) => fetchManifests(...a),
}));

// CodeMirror pulls in browser-only APIs that jsdom lacks; stub it out since
// these tests only assert the empty-state branches, not the YAML viewer.
vi.mock("@uiw/react-codemirror", () => ({
  default: () => null,
}));

const props = {
  provider: "aws",
  cluster: "tools-prod-1",
  project_id: "ja-platform",
  app_name: "actions-runner-controller",
};

beforeEach(() => vi.clearAllMocks());
afterEach(() => cleanup());

describe("ManifestsTab", () => {
  it("renders the 'no active ArgoCD-managed release' notice when inspect is notFound", async () => {
    fetchManifests.mockResolvedValue({ notFound: true });

    render(<ManifestsTab {...props} />);

    expect(
      await screen.findByText(/no active ArgoCD-managed release/i)
    ).toBeInTheDocument();
  });

  it("renders manifests when returned", async () => {
    fetchManifests.mockResolvedValue({
      data: { manifests: [{ kind: "Deployment", name: "echo", namespace: "ns", values: [{}] }] },
    });

    render(<ManifestsTab {...props} />);

    // Label appears in both the sidebar list and the selected-manifest header.
    const labels = await screen.findAllByText("Deployment/echo");
    expect(labels.length).toBeGreaterThan(0);
  });
});
