/**
 * Infisical secret reference syntax:
 *   ${<env>.<path-segments>.<key>}
 *
 * Examples:
 *   ${dev.apps.authentik.agent-maya.authentik_api_token}
 *     → env=dev  path=/apps/authentik/agent-maya  key=authentik_api_token
 *
 *   ${prod.db_password}
 *     → env=prod  path=/  key=db_password
 *
 * The first dot-segment is the environment.
 * The last dot-segment is the secret key.
 * Everything in between maps to path segments (joined with "/").
 * A value with NO in-between segments means the secret is at the root ("/").
 */

export interface SecretReference {
  /** Raw matched string, e.g. "${dev.apps.authentik.agent-maya.authentik_api_token}" */
  raw: string;
  /** Environment name, e.g. "dev" */
  environment: string;
  /** Absolute secret path, e.g. "/apps/authentik/agent-maya" */
  secretPath: string;
  /** Secret key name, e.g. "authentik_api_token" */
  key: string;
}

const REFERENCE_RE = /^\$\{([^}]+)\}$/;

/**
 * Parse a single Infisical secret reference string.
 * Returns null if the value is not a reference.
 */
export function parseSecretReference(value: string): SecretReference | null {
  const trimmed = value.trim();
  const match = REFERENCE_RE.exec(trimmed);
  if (!match) return null;

  const inner = match[1]; // e.g. "dev.apps.authentik.agent-maya.authentik_api_token"
  const segments = inner.split(".");
  if (segments.length < 2) return null;

  const environment = segments[0];
  const key = segments[segments.length - 1];
  const pathSegments = segments.slice(1, -1);
  const secretPath = pathSegments.length > 0 ? "/" + pathSegments.join("/") : "/";

  return { raw: trimmed, environment, secretPath, key };
}
