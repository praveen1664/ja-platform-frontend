/**
 * Request to create a new ArgoCD project (POST /api/v1/argocd/projects)
 */
export interface CreateArgoCDProjectRequest {
  provider_clusters: string[];
  project: string;      // Project ID (e.g., "ja_platform")
  app: string;          // Application name (e.g., "gasolina")
  project_code: string;
}

/**
 * Response from creating a new ArgoCD project
 * Response is wrapped in a "data" object per API spec
 */
export interface CreateArgoCDProjectResponse {
  data: {
    pr_number: number;
    pr_url: string;
    branch_name: string;
    base_branch: string;
    files_created: string[];
  };
}
