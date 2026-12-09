import { describe, it, expect } from "vitest";
import {
  canWriteApp,
  environmentFromCluster,
  type AppRbacPolicyResponse,
} from "../derive-app-write-permission";

// Shape mirrors GET /api/v1/rbac/policy. The backend keys project ids with
// underscores (ja_ai_platform) and environments by slug (dev/staging/prod).
function policy(
  projectId: string,
  environments: Record<
    string,
    { read: boolean; write: boolean; logs: boolean; secrets: boolean }
  >,
): AppRbacPolicyResponse {
  return {
    data: {
      roles: {
        role_test: {
          projects: [{ project: { id: projectId }, environments }],
        },
      },
    },
  };
}

const rw = { read: true, write: true, logs: true, secrets: true };
const ro = { read: true, write: false, logs: false, secrets: false };

describe("environmentFromCluster", () => {
  it("extracts the env slug from a cluster name", () => {
    expect(environmentFromCluster("apps-dev-1")).toBe("dev");
    expect(environmentFromCluster("apps-staging-1")).toBe("staging");
    expect(environmentFromCluster("apps-prod-1")).toBe("prod");
    expect(environmentFromCluster("tools-prod-1")).toBe("prod");
  });

  it("returns empty string for names without an env segment", () => {
    expect(environmentFromCluster("invalid")).toBe("");
    expect(environmentFromCluster("")).toBe("");
  });
});

describe("canWriteApp", () => {
  it("grants write when a dashed project id matches the underscored rbac id", () => {
    // The URL carries the dashed ArgoCD id; rbac stores the underscored id.
    const rbac = policy("ja_ai_platform", { dev: rw, staging: rw, prod: rw });
    expect(canWriteApp(rbac, "ja-ai-platform", "apps-dev-1")).toBe(true);
  });

  it("scopes write to the cluster's environment", () => {
    // Write only in dev; the app lives on a prod cluster -> no write.
    const rbac = policy("ja_ai_platform", { dev: rw, staging: ro, prod: ro });
    expect(canWriteApp(rbac, "ja-ai-platform", "apps-prod-1")).toBe(false);
  });

  it("denies write when the role has read-only in the cluster's env", () => {
    const rbac = policy("ja_ai_platform", { dev: ro });
    expect(canWriteApp(rbac, "ja_ai_platform", "apps-dev-1")).toBe(false);
  });

  it("denies write when no role covers the project", () => {
    const rbac = policy("some_other_project", { dev: rw });
    expect(canWriteApp(rbac, "ja-ai-platform", "apps-dev-1")).toBe(false);
  });

  it("denies write when there are no roles at all", () => {
    const rbac: AppRbacPolicyResponse = { data: { roles: {} } };
    expect(canWriteApp(rbac, "ja-ai-platform", "apps-dev-1")).toBe(false);
  });

  it("denies write when the cluster name has no env segment", () => {
    const rbac = policy("ja_ai_platform", { dev: rw });
    expect(canWriteApp(rbac, "ja-ai-platform", "invalid")).toBe(false);
  });
});
