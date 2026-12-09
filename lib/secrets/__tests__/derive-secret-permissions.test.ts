import { describe, it, expect } from "vitest";
import { deriveSecretPermissions, type RbacPolicyResponse } from "../derive-secret-permissions";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makePolicy(overrides?: RbacPolicyResponse["data"]["roles"]): RbacPolicyResponse {
  return {
    data: {
      roles: overrides ?? {},
    },
  };
}

// ---------------------------------------------------------------------------
// Base policy fixture: project alpha_lima with /apps/** paths
// ---------------------------------------------------------------------------

const basePolicy: RbacPolicyResponse = {
  data: {
    roles: {
      developer: {
        projects: [],
        secrets: [
          {
            project: { id: "alpha_lima" },
            paths: [
              {
                paths: ["/apps/**"],
                environments: {
                  dev: { read: true, write: true },
                  prod: { read: true, write: false },
                },
              },
            ],
          },
        ],
      },
    },
  },
};

// ---------------------------------------------------------------------------
// Path-scoped permission derivation
// ---------------------------------------------------------------------------

describe("deriveSecretPermissions – path matching", () => {
  it("returns env perms when currentPath matches /apps/**", () => {
    const perms = deriveSecretPermissions(basePolicy, "alpha_lima", "/apps/x");
    expect(perms.dev).toEqual({ read: true, write: true });
    expect(perms.prod).toEqual({ read: true, write: false });
  });

  it("returns empty when currentPath does not match any pattern", () => {
    const perms = deriveSecretPermissions(basePolicy, "alpha_lima", "/github/y");
    expect(perms).toEqual({});
  });

  it("returns empty when project is not present", () => {
    const perms = deriveSecretPermissions(basePolicy, "other_project", "/apps/x");
    expect(perms).toEqual({});
  });

  it("defaults currentPath to '/' when omitted", () => {
    // /apps/** does not match / exactly, but at root we grant read-only
    // for any env the user has any path entry for (so the folder tree is navigable).
    const perms = deriveSecretPermissions(basePolicy, "alpha_lima");
    expect(perms).toEqual({
      dev: { read: true, write: false },
      prod: { read: true, write: false },
    });
  });
});

// ---------------------------------------------------------------------------
// Project id normalisation (dashes ↔ underscores)
// ---------------------------------------------------------------------------

describe("deriveSecretPermissions – project id normalisation", () => {
  it("matches when policy uses underscores but query uses dashes", () => {
    const perms = deriveSecretPermissions(basePolicy, "alpha-lima", "/apps/x");
    expect(perms.dev).toEqual({ read: true, write: true });
  });

  it("matches when policy uses dashes but query uses underscores", () => {
    const dashPolicy: RbacPolicyResponse = {
      data: {
        roles: {
          dev: {
            projects: [],
            secrets: [
              {
                project: { id: "alpha-lima" },
                paths: [
                  {
                    paths: ["/apps/**"],
                    environments: { dev: { read: true, write: true } },
                  },
                ],
              },
            ],
          },
        },
      },
    };
    const perms = deriveSecretPermissions(dashPolicy, "alpha_lima", "/apps/x");
    expect(perms.dev).toEqual({ read: true, write: true });
  });
});

// ---------------------------------------------------------------------------
// Union across multiple roles / path entries (most-permissive wins)
// ---------------------------------------------------------------------------

describe("deriveSecretPermissions – union / most-permissive", () => {
  it("unions write:true from a second role", () => {
    const multi: RbacPolicyResponse = {
      data: {
        roles: {
          roleA: {
            projects: [],
            secrets: [
              {
                project: { id: "proj" },
                paths: [
                  {
                    paths: ["/apps/**"],
                    environments: { dev: { read: true, write: false } },
                  },
                ],
              },
            ],
          },
          roleB: {
            projects: [],
            secrets: [
              {
                project: { id: "proj" },
                paths: [
                  {
                    paths: ["/apps/**"],
                    environments: { dev: { read: true, write: true } },
                  },
                ],
              },
            ],
          },
        },
      },
    };
    expect(deriveSecretPermissions(multi, "proj", "/apps/x").dev).toEqual({
      read: true,
      write: true,
    });
  });

  it("unions across multiple path entries in the same role", () => {
    const policy: RbacPolicyResponse = {
      data: {
        roles: {
          dev: {
            projects: [],
            secrets: [
              {
                project: { id: "proj" },
                paths: [
                  {
                    paths: ["/apps/**"],
                    environments: { prod: { read: true, write: false } },
                  },
                  {
                    paths: ["/apps/backend/**"],
                    environments: { prod: { read: true, write: true } },
                  },
                ],
              },
            ],
          },
        },
      },
    };
    // /apps/backend/x matches both entries; write:true should win
    expect(deriveSecretPermissions(policy, "proj", "/apps/backend/x").prod).toEqual({
      read: true,
      write: true,
    });
  });
});

// ---------------------------------------------------------------------------
// Glob pattern semantics
// ---------------------------------------------------------------------------

describe("deriveSecretPermissions – glob patterns", () => {
  function policyWith(patterns: string[]) {
    return makePolicy({
      role: {
        projects: [],
        secrets: [
          {
            project: { id: "p" },
            paths: [
              {
                paths: patterns,
                environments: { dev: { read: true, write: true } },
              },
            ],
          },
        ],
      },
    });
  }

  it('"/apps/**" matches the prefix path itself (/apps)', () => {
    expect(deriveSecretPermissions(policyWith(["/apps/**"]), "p", "/apps").dev).toEqual({
      read: true,
      write: true,
    });
  });

  it('"/apps/**" matches a deep child path (/apps/a/b)', () => {
    expect(deriveSecretPermissions(policyWith(["/apps/**"]), "p", "/apps/a/b").dev).toEqual({
      read: true,
      write: true,
    });
  });

  it('"/apps/**" does NOT match a sibling path (/appsX)', () => {
    expect(deriveSecretPermissions(policyWith(["/apps/**"]), "p", "/appsX")).toEqual({});
  });

  it('"/**" matches any path', () => {
    expect(deriveSecretPermissions(policyWith(["/**"]), "p", "/anything/nested").dev).toEqual({
      read: true,
      write: true,
    });
    expect(deriveSecretPermissions(policyWith(["/**"]), "p", "/").dev).toEqual({
      read: true,
      write: true,
    });
  });

  it('"**" (no leading slash) matches any path', () => {
    expect(deriveSecretPermissions(policyWith(["**"]), "p", "/apps/x").dev).toEqual({
      read: true,
      write: true,
    });
  });

  it("exact pattern matches only itself", () => {
    expect(deriveSecretPermissions(policyWith(["/exact/path"]), "p", "/exact/path").dev).toEqual({
      read: true,
      write: true,
    });
    expect(deriveSecretPermissions(policyWith(["/exact/path"]), "p", "/exact/path/child")).toEqual(
      {},
    );
  });
});

// ---------------------------------------------------------------------------
// Roles without a secrets array are skipped
// ---------------------------------------------------------------------------

describe("deriveSecretPermissions – roles without secrets array", () => {
  it("skips roles that have no secrets field", () => {
    const policy: RbacPolicyResponse = {
      data: {
        roles: {
          appOnly: {
            projects: [
              {
                project: { id: "p" },
                // has app-level envs but NO secrets array
                environments: { dev: { read: true, write: true, logs: true, secrets: true } },
              },
            ],
            // secrets intentionally absent
          },
        },
      },
    };
    // Should return empty — app-level write must NOT be used for secret perms
    expect(deriveSecretPermissions(policy, "p", "/apps/x")).toEqual({});
  });
});
