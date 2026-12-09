import { describe, it, expect } from "vitest";
import { parseSecretReference } from "../parse-secret-reference";

describe("parseSecretReference", () => {
  it("parses a deep reference with multiple path segments", () => {
    const result = parseSecretReference(
      "${dev.apps.authentik.agent-maya.authentik_api_token}",
    );
    expect(result).toEqual({
      raw: "${dev.apps.authentik.agent-maya.authentik_api_token}",
      environment: "dev",
      secretPath: "/apps/authentik/agent-maya",
      key: "authentik_api_token",
    });
  });

  it("parses a reference at root (no path segments)", () => {
    const result = parseSecretReference("${prod.db_password}");
    expect(result).toEqual({
      raw: "${prod.db_password}",
      environment: "prod",
      secretPath: "/",
      key: "db_password",
    });
  });

  it("parses a single-segment path", () => {
    const result = parseSecretReference("${staging.apps.api_key}");
    expect(result).toEqual({
      raw: "${staging.apps.api_key}",
      environment: "staging",
      secretPath: "/apps",
      key: "api_key",
    });
  });

  it("returns null for a plain string", () => {
    expect(parseSecretReference("plain-value")).toBeNull();
  });

  it("returns null for an empty string", () => {
    expect(parseSecretReference("")).toBeNull();
  });

  it("returns null for a partial reference (no closing brace)", () => {
    expect(parseSecretReference("${dev.apps.key")).toBeNull();
  });

  it("returns null for a reference with only one segment (no key)", () => {
    expect(parseSecretReference("${dev}")).toBeNull();
  });

  it("trims surrounding whitespace before parsing", () => {
    const result = parseSecretReference("  ${dev.apps.my_key}  ");
    expect(result).not.toBeNull();
    expect(result?.environment).toBe("dev");
    expect(result?.key).toBe("my_key");
  });
});
