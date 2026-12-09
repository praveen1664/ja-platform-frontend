import { describe, it, expect, vi, beforeEach } from "vitest";
import { ApiError } from "@/lib/http/client";

const svc = {
  getAppStatus: vi.fn(),
  inspectManifests: vi.fn(),
  syncApp: vi.fn(),
};
vi.mock("@/lib/services/factory", () => ({
  getAppService: vi.fn(async () => svc),
  getSchemaService: vi.fn(async () => ({})),
}));

import { fetchAppStatus, fetchManifests, syncApplication } from "../actions";

const params = {
  provider: "aws",
  cluster: "tools-prod-1",
  project_id: "ja-platform",
  app_name: "actions-runner-controller",
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe("app actions — 404 handling", () => {
  it("fetchAppStatus returns { notFound: true } on a 404 ApiError", async () => {
    svc.getAppStatus.mockRejectedValueOnce(
      new ApiError("no application found matching", 404, "not_found")
    );
    const res = await fetchAppStatus(params);
    expect(res).toEqual({ notFound: true });
  });

  it("fetchManifests returns { notFound: true } on a 404 ApiError", async () => {
    svc.inspectManifests.mockRejectedValueOnce(
      new ApiError("no application found matching", 404, "not_found")
    );
    const res = await fetchManifests(params);
    expect(res).toEqual({ notFound: true });
  });

  it("syncApplication returns { notFound: true } on a 404 ApiError", async () => {
    svc.syncApp.mockRejectedValueOnce(
      new ApiError("no application found matching", 404, "not_found")
    );
    const res = await syncApplication(params, false);
    expect(res).toEqual({ notFound: true });
  });

  it("rethrows non-404 ApiErrors (e.g. 400) instead of swallowing them", async () => {
    svc.getAppStatus.mockRejectedValueOnce(
      new ApiError("bad request", 400, "bad_request")
    );
    await expect(fetchAppStatus(params)).rejects.toBeInstanceOf(ApiError);
  });

  it("passes through the successful payload unchanged", async () => {
    const payload = { data: { sync_status: "Synced", health_status: "Healthy", revision: "abc" } };
    svc.getAppStatus.mockResolvedValueOnce(payload);
    const res = await fetchAppStatus(params);
    expect(res).toBe(payload);
  });
});
