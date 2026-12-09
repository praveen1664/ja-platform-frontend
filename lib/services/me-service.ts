import type { HttpClient } from "@/lib/http";
import type { MeResponse } from "@/lib/types/me.types";

/** Reads the caller's resolved identity (email, groups, admin tier). */
export class MeService {
  constructor(private readonly client: HttpClient) {}

  async getIdentity(): Promise<MeResponse> {
    return this.client.get<MeResponse>("/api/v1/me", { revalidate: 30 });
  }
}
