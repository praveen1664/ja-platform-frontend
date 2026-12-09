/**
 * App-level RBAC helpers for the app detail page.
 *
 * Two id/keying quirks make a naive check silently fail:
 *  - Project ids: the ArgoCD label / URL use dashes (`ja-ai-platform`)
 *    while the rbac registry uses underscores (`ja_ai_platform`).
 *  - The rbac `environments` map is keyed by env slug (`dev`/`staging`/`prod`),
 *    NOT by cluster name (`apps-dev-1`).
 */

/** Per-environment app permission flags from GET /api/v1/rbac/policy. */
export interface AppEnvPerms {
  read: boolean;
  write: boolean;
  logs: boolean;
  secrets: boolean;
}

/** Subset of the rbac policy response the app page relies on. */
export interface AppRbacPolicyResponse {
  data: {
    roles: Record<
      string,
      {
        projects: Array<{
          project: { id: string };
          environments: Record<string, AppEnvPerms>;
        }>;
      }
    >;
  };
}

/** Normalize a project id for comparison: dashes and underscores are the same. */
function normalizeProjectId(id: string): string {
  return id.replace(/-/g, "_");
}

/**
 * Extract the environment slug from a cluster name.
 * Cluster names follow `{type}-{env}-{number}` (e.g. `apps-dev-1` -> `dev`).
 * Mirrors the backend `GithubArgocdUtils.ExtractEnvironment`.
 * Returns "" when the name has no env segment.
 */
export function environmentFromCluster(cluster: string): string {
  const parts = cluster.split("-");
  if (parts.length < 3) return "";
  return parts[1];
}

/**
 * Whether the user may write to an app on a given cluster.
 *
 * @param rbac       Full rbac policy response.
 * @param projectId  Project id from the URL (dashed or underscored).
 * @param cluster    Cluster the app runs on (e.g. `apps-dev-1`).
 */
export function canWriteApp(
  rbac: AppRbacPolicyResponse,
  projectId: string,
  cluster: string,
): boolean {
  const env = environmentFromCluster(cluster);
  if (!env) return false;
  const normProject = normalizeProjectId(projectId);

  for (const role of Object.values(rbac.data.roles)) {
    for (const entry of role.projects) {
      if (normalizeProjectId(entry.project.id) !== normProject) continue;
      if (entry.environments[env]?.write) return true;
    }
  }
  return false;
}
