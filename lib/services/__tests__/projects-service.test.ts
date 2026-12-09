import { describe, it, expect, vi } from "vitest";
import { ProjectService } from "../projects-service";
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

describe("ProjectService.getProjectConfig", () => {
  it("requests raw=true so the config editor receives file text", async () => {
    const client = mockClient({ file_path: "config/project_ja.yaml", content: "name: ja\n" });
    const svc = new ProjectService(client);

    await svc.getProjectConfig("ja");

    expect(client.get).toHaveBeenCalledWith("/api/v1/projects/ja/config", {
      params: { raw: "true" },
      revalidate: 60,
    });
  });

  it("url-encodes the project id in the path", async () => {
    const client = mockClient({ file_path: "f.yaml", content: "" });
    const svc = new ProjectService(client);

    await svc.getProjectConfig("group/ja");

    expect(client.get).toHaveBeenCalledWith("/api/v1/projects/group%2Fja/config", {
      params: { raw: "true" },
      revalidate: 60,
    });
  });
});
