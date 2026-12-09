import { describe, it, expect, vi } from "vitest";
import { AppService } from "../app-service";
import type { HttpClient } from "@/lib/http";

// The JAS API wraps every payload in a { data: ... } envelope.
function mockClient(data: unknown) {
  return {
    get: vi.fn().mockResolvedValue({ data }),
    post: vi.fn().mockResolvedValue({ data }),
    put: vi.fn().mockResolvedValue({ data }),
  } as unknown as HttpClient & {
    get: ReturnType<typeof vi.fn>;
    post: ReturnType<typeof vi.fn>;
    put: ReturnType<typeof vi.fn>;
  };
}

const params = {
  provider: "aws" as const,
  cluster: "apps-dev-1",
  project_id: "ja-ai-platform",
  app_name: "maya-suri",
};

describe("AppService.getFiles", () => {
  it("requests raw file text so structured files render in the editor", async () => {
    const client = mockClient({ files: [] });
    const svc = new AppService(client);
    await svc.getFiles(params);
    expect(client.get).toHaveBeenCalledWith("/api/v1/deploy/apps/files", {
      params: {
        provider: "aws",
        cluster: "apps-dev-1",
        project_id: "ja-ai-platform",
        app_name: "maya-suri",
        all: "true",
        raw: "true",
      },
      revalidate: 30,
    });
  });

  it("keeps raw=true when fetching a specific file subset", async () => {
    const client = mockClient({ files: [] });
    const svc = new AppService(client);
    await svc.getFiles(params, ["values.yaml"]);
    expect(client.get).toHaveBeenCalledWith("/api/v1/deploy/apps/files", {
      params: {
        provider: "aws",
        cluster: "apps-dev-1",
        project_id: "ja-ai-platform",
        app_name: "maya-suri",
        file: "values.yaml",
        raw: "true",
      },
      revalidate: 30,
    });
  });
});

describe("AppService.listPullRequests", () => {
  it("hits the k8s app pull-requests endpoint with the 'app' query param", async () => {
    // The k8s route keys on `app`, not `app_name`; there is no
    // /api/v1/deploy/apps/pull-requests endpoint on the API.
    const client = mockClient({ pull_requests: [], total: 0 });
    const svc = new AppService(client);
    await svc.listPullRequests(params);
    expect(client.get).toHaveBeenCalledWith("/api/v1/k8s/apps/pull-requests", {
      params: {
        provider: "aws",
        cluster: "apps-dev-1",
        project_id: "ja-ai-platform",
        app: "maya-suri",
      },
      revalidate: 30,
    });
  });
});
