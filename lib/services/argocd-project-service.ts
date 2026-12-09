import {
  CreateArgoCDProjectRequest,
  CreateArgoCDProjectResponse,
} from "@/lib/types";
import { httpClient, HttpClient } from "@/lib/http";
import { serviceCall } from "./service-utils";

/**
 * ArgoCD Project Service
 * Handles ArgoCD project creation API calls
 */
export class ArgoCDProjectService {
  private readonly endpoints = {
    ARGOCD_PROJECTS: "/api/v1/argocd/projects",
    PROVIDER_CLUSTERS: "/api/v1/argocd/provider-clusters",
  } as const;

  private client: HttpClient;

  constructor(client?: HttpClient) {
    this.client = client || httpClient;
  }

  /**
   * Get valid provider-to-clusters mapping from the API
   */
  async getProviderClusters(): Promise<Record<string, string[]>> {
    return serviceCall("fetch provider clusters", async () => {
      const response = await this.client.get<{ data: Record<string, string[]> }>(
        this.endpoints.PROVIDER_CLUSTERS
      );
      return response.data;
    });
  }

  /**
   * Create a new ArgoCD project by creating bkiloplate files and opening a PR
   */
  async createProject(
    request: CreateArgoCDProjectRequest
  ): Promise<CreateArgoCDProjectResponse> {
    return serviceCall("create ArgoCD project", async () => {
      const data = await this.client.post<CreateArgoCDProjectResponse>(
        this.endpoints.ARGOCD_PROJECTS,
        request
      );

      return data;
    });
  }
}
