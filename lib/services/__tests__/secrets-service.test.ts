import { describe, it, expect, vi } from "vitest";
import { SecretsService } from "../secrets-service";
import type { HttpClient } from "@/lib/http";

// The JAS API wraps every payload in a { data: ... } envelope, so the mock
// mirrors that real shape. The service is responsible for unwrapping it.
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

describe("SecretsService", () => {
  it("listProjects unwraps the data envelope", async () => {
    const client = mockClient({ projects: [{ id: "1", name: "P", slug: "p" }], total: 1 });
    const svc = new SecretsService(client);
    const res = await svc.listProjects();
    expect(client.get).toHaveBeenCalledWith("/api/v1/secrets/projects", { revalidate: 60 });
    expect(res).toEqual({ projects: [{ id: "1", name: "P", slug: "p" }], total: 1 });
  });

  it("listProjects defaults a null projects array to [] (backend nil slice)", async () => {
    const client = mockClient({ projects: null, total: 0 });
    const svc = new SecretsService(client);
    const res = await svc.listProjects();
    expect(res.projects).toEqual([]);
    expect(res.total).toBe(0);
  });

  it("listSecrets unwraps data and sends path params", async () => {
    const client = mockClient({
      secrets: [{ key: "K", path: "/", version: 1, created_at: "", updated_at: "" }],
      folders: ["/apps/"],
      total: 1,
    });
    const svc = new SecretsService(client);
    const res = await svc.listSecrets({ project_id: "p", environment: "dev", secret_path: "/apps" });
    expect(client.get).toHaveBeenCalledWith("/api/v1/secrets", {
      params: { project_id: "p", environment: "dev", secret_path: "/apps" },
      revalidate: 0,
    });
    expect(res.secrets).toHaveLength(1);
    expect(res.folders).toEqual(["/apps/"]);
  });

  it("listSecrets defaults null arrays to []", async () => {
    const client = mockClient({ secrets: null, folders: null, total: 0 });
    const svc = new SecretsService(client);
    const res = await svc.listSecrets({ project_id: "p", environment: "dev" });
    expect(res.secrets).toEqual([]);
    expect(res.folders).toEqual([]);
  });

  it("listFolders unwraps data and defaults null to []", async () => {
    const client = mockClient({ folders: null, total: 0 });
    const svc = new SecretsService(client);
    const res = await svc.listFolders({ project_id: "p", environment: "dev" });
    expect(res.folders).toEqual([]);
  });

  it("getSecret unwraps to the inner secret", async () => {
    const client = mockClient({
      secret: { key: "K", value: "v", path: "/", version: 1, created_at: "", updated_at: "" },
    });
    const svc = new SecretsService(client);
    const res = await svc.getSecret({ project_id: "p", environment: "dev", secret_path: "/", name: "K" });
    expect(client.get).toHaveBeenCalledWith("/api/v1/secrets/detail", {
      params: { project_id: "p", environment: "dev", secret_path: "/", name: "K" },
      revalidate: 0,
    });
    expect(res.secret.value).toBe("v");
  });

  it("createSecret POSTs the body and unwraps the result", async () => {
    const client = mockClient({ secret: { key: "K", version: 1, path: "/" } });
    const svc = new SecretsService(client);
    const res = await svc.createSecret({
      project_id: "p",
      environment: "dev",
      secret_path: "/",
      name: "K",
      value: "v",
    });
    expect(client.post).toHaveBeenCalledWith("/api/v1/secrets", {
      project_id: "p",
      environment: "dev",
      secret_path: "/",
      name: "K",
      value: "v",
    });
    expect(res.secret.key).toBe("K");
  });

  it("deleteSecret POSTs to the delete endpoint and unwraps the message", async () => {
    const client = mockClient({ message: "ok" });
    const svc = new SecretsService(client);
    const res = await svc.deleteSecret({
      project_id: "p",
      environment: "dev",
      secret_path: "/",
      name: "K",
    });
    expect(client.post).toHaveBeenCalledWith("/api/v1/secrets/delete", {
      project_id: "p",
      environment: "dev",
      secret_path: "/",
      name: "K",
    });
    expect(res.message).toBe("ok");
  });
});
