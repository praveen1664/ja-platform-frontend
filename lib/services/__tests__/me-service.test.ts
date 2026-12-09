import { describe, it, expect, vi } from "vitest";
import { MeService } from "../me-service";
import type { HttpClient } from "@/lib/http";

describe("MeService.getIdentity", () => {
  it("GETs /api/v1/me and returns the identity", async () => {
    const get = vi.fn().mockResolvedValue({
      email: "u@justadvancetechnology.io",
      groups: ["role_ja_admin"],
      adminTier: "full",
    });
    const svc = new MeService({ get } as unknown as HttpClient);
    const me = await svc.getIdentity();
    expect(get).toHaveBeenCalledWith("/api/v1/me", { revalidate: 30 });
    expect(me.adminTier).toBe("full");
  });
});
