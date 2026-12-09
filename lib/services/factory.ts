import { cache } from "react";
import { auth } from "@/auth";
import { HttpClient } from "@/lib/http";
import { API_CONFIG } from "@/lib/constants";
import { isAdminModeActive } from "@/lib/admin-mode";
import { AppService } from "./app-service";
import { ArgoCDProjectService } from "./argocd-project-service";
import { MeService } from "./me-service";
import { ProjectService } from "./projects-service";
import { SchemaService } from "./schema-service";
import { SecretsService } from "./secrets-service";

/**
 * Error thrown when authentication is required but no valid session exists
 */
export class AuthenticationError extends Error {
  constructor(message: string = "Authentication required") {
    super(message);
    this.name = "AuthenticationError";
  }
}

/**
 * Get the current session, cached per-request.
 * Throws AuthenticationError if no valid session exists.
 */
export const getSession = cache(async () => {
  const session = await auth();
  if (!session?.accessToken || session.error === "RefreshAccessTokenError") {
    throw new AuthenticationError("No valid session");
  }
  return session;
});

/**
 * Get an authenticated HTTP client with no admin-mode header, cached
 * per-request. Used for requests that must never be tier-gated (e.g. /me
 * itself, to avoid a circular check when resolving the tier).
 */
const getBaseHttpClient = cache(async () => {
  const session = await getSession();
  return new HttpClient(API_CONFIG.BASE_URL, session.accessToken, session.idToken);
});

/**
 * Get an authenticated MeService instance, cached per-request.
 * Always uses the base (non-admin-mode) client.
 */
export const getMeService = cache(async () => {
  const client = await getBaseHttpClient();
  return new MeService(client);
});

/**
 * Get an authenticated HTTP client, cached per-request.
 * Reuses the cached session.
 * Attaches X-Admin-Mode only when the opt-in cookie is set AND the caller's
 * resolved tier is non-none — otherwise a stale cookie would 403 EVERY
 * request (middleware rejects non-admins), so we fall back to adminMode=false.
 */
export const getHttpClient = cache(async () => {
  const session = await getSession();
  let adminMode = await isAdminModeActive();
  if (adminMode) {
    try {
      const { adminTier } = await (await getMeService()).getIdentity();
      adminMode = adminTier !== "none";
    } catch {
      adminMode = false;
    }
  }
  return new HttpClient(
    API_CONFIG.BASE_URL,
    session.accessToken,
    session.idToken,
    adminMode
  );
});

/**
 * Get an authenticated ProjectService instance, cached per-request.
 * Reuses the cached HTTP client.
 */
export const getProjectService = cache(async () => {
  const client = await getHttpClient();
  return new ProjectService(client);
});

/**
 * Get an authenticated SchemaService instance, cached per-request.
 * Reuses the cached HTTP client.
 */
export const getSchemaService = cache(async () => {
  const client = await getHttpClient();
  return new SchemaService(client);
});

/**
 * Get an authenticated ArgoCDProjectService instance, cached per-request.
 * Reuses the cached HTTP client.
 */
export const getArgoCDProjectService = cache(async () => {
  const client = await getHttpClient();
  return new ArgoCDProjectService(client);
});

/**
 * Get an authenticated AppService instance, cached per-request.
 * Reuses the cached HTTP client.
 */
export const getAppService = cache(async () => {
  const client = await getHttpClient();
  return new AppService(client);
});

/**
 * Get an authenticated SecretsService instance, cached per-request.
 * Reuses the cached HTTP client.
 */
export const getSecretsService = cache(async () => {
  const client = await getHttpClient();
  return new SecretsService(client);
});
