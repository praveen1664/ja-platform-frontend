import type { EnvSecretPermission } from "@/lib/types/secrets.types";

/**
 * Per-environment permission flags on a project entry (app-level perms).
 * Still kept here because `RbacPolicyResponse` exposes both shapes.
 */
interface EnvPerms {
  read: boolean;
  write: boolean;
  logs: boolean;
  secrets: boolean;
}

/** A single glob-pattern + per-env permission entry inside secrets[]. */
interface SecretPathEntry {
  /** Glob patterns such as "/apps/**" or "/github/x". */
  paths: string[];
  environments: Record<string, { read: boolean; write: boolean }>;
}

/** One project-scoped secrets permission block inside a role. */
interface RoleSecretsEntry {
  project: { id: string };
  paths: SecretPathEntry[];
}

/**
 * Full RBAC policy response from `GET /api/v1/rbac/policy`.
 *
 * - `projects[].environments[env]` = APP-level perms (read/write/logs + a
 *   `secrets` boolean that gates whether the env is secret-accessible at all).
 *   **Do not use** this `write` flag to determine secret write access.
 *
 * - `secrets[]` = the ACTUAL secret perms, path-scoped.  Each entry is a
 *   project with `paths[]` where each element carries glob patterns and
 *   per-env `{read, write}` flags.  `deriveSecretPermissions` reads THIS array
 *   exclusively.
 */
export interface RbacPolicyResponse {
  data: {
    roles: Record<
      string,
      {
        projects: Array<{
          project: { id: string };
          environments: Record<string, EnvPerms>;
        }>;
        secrets?: RoleSecretsEntry[];
      }
    >;
  };
}

/**
 * Normalize a project id for comparison: replace every `-` with `_`.
 * ArgoCD ids use dashes; the config layer uses underscores — treat them as
 * the same project.
 */
function normalizeId(id: string): string {
  return id.replace(/-/g, "_");
}

/**
 * Match `path` against a single glob pattern using the same semantics as the
 * backend `MatchSecretPath`:
 *
 * - `"/**"` or `"**"` → matches everything.
 * - `"<prefix>/**"` → matches `prefix` itself OR anything beneath it.
 * - Anything else → exact match only.
 *
 * Trailing slashes are stripped from both `path` and the computed prefix
 * before comparing (the root `/` is preserved).
 */
function matchSecretPath(pattern: string, path: string): boolean {
  // Normalise trailing slashes; preserve a bare "/" root.
  const normPath = path.length > 1 ? path.replace(/\/+$/, "") : path;

  if (pattern === "/**" || pattern === "**") {
    return true;
  }

  if (pattern.endsWith("/**")) {
    const prefix = pattern.slice(0, -3).replace(/\/+$/, "") || "/";
    return normPath === prefix || normPath.startsWith(prefix + "/");
  }

  // Exact match (strip trailing slash from pattern too).
  const normPattern = pattern.length > 1 ? pattern.replace(/\/+$/, "") : pattern;
  return normPath === normPattern;
}

/**
 * Derive per-environment secret read/write permissions from the RBAC policy.
 *
 * Permissions come from `roles[].secrets[]` (path-scoped), NOT from the
 * `projects[].environments` app-level flags.  For each matching role →
 * project → path-entry → glob pattern, this function unions the
 * `environments[env].{read,write}` flags into the result (most-permissive
 * wins across roles and entries).
 *
 * At the root path ("/"), a glob like "/apps/**" does not technically match —
 * but the user clearly has access to the project. In that case we union ALL
 * env entries from the project so the root listing is visible and navigable.
 * Write access at root is only granted when a path explicitly matches (e.g. "/**").
 *
 * @param rbac        Full RBAC policy response from the backend.
 * @param projectId   The project being browsed (may use dashes or underscores).
 * @param currentPath The current secrets path (e.g. "/apps/backend").
 * @returns A map of `env → { read, write }` for envs the user has any access to.
 */
export function deriveSecretPermissions(
  rbac: RbacPolicyResponse,
  projectId: string,
  currentPath: string = "/",
): Record<string, EnvSecretPermission> {
  const result: Record<string, EnvSecretPermission> = {};
  const normProject = normalizeId(projectId);
  const isRoot = currentPath === "/" || currentPath === "";

  for (const role of Object.values(rbac.data.roles)) {
    if (!role.secrets) continue;
    for (const entry of role.secrets) {
      if (normalizeId(entry.project.id) !== normProject) continue;
      for (const pathEntry of entry.paths) {
        const matches = pathEntry.paths.some((pattern) =>
          matchSecretPath(pattern, currentPath),
        );
        if (matches) {
          // Exact match — grant read + write as declared.
          for (const [env, envPerms] of Object.entries(pathEntry.environments)) {
            const prev = result[env] ?? { read: false, write: false };
            result[env] = {
              read: prev.read || envPerms.read,
              write: prev.write || envPerms.write,
            };
          }
        } else if (isRoot) {
          // At root, grant read-only for any env the user has any path entry for,
          // so they can see and navigate the folder tree.
          for (const [env, envPerms] of Object.entries(pathEntry.environments)) {
            if (!envPerms.read) continue;
            const prev = result[env] ?? { read: false, write: false };
            result[env] = {
              read: true,
              // Do not grant write at root unless a path explicitly matched.
              write: prev.write,
            };
          }
        }
      }
    }
  }

  return result;
}
