/**
 * Secrets types
 *
 * The JSON schema is the single source of truth for validation.
 * These envelope types mirror the backend secrets API responses; the
 * secret value shape is driven by the fetched schema at runtime.
 */

export type SecretEnvironment = string;

/** Fallback environment list when none can be derived from RBAC. */
export const KNOWN_ENVIRONMENTS = ["dev", "staging", "prod"] as const;

export interface SecretMeta {
  key: string;
  path: string;
  version: number;
  created_at: string;
  updated_at: string;
}

export interface SecretDetail extends SecretMeta {
  value: string;
  comment?: string;
}

export interface SecretFolder {
  id: string;
  name: string;
}

export interface SecretsProject {
  id: string;
  name: string;
  slug: string;
}

export interface ListSecretsProjectsResponse {
  projects: SecretsProject[];
  total: number;
}

export interface ListSecretsResponse {
  secrets: SecretMeta[];
  folders: string[];
  total: number;
}

export interface ListFoldersResponse {
  folders: SecretFolder[];
  total: number;
}

export interface GetSecretResponse {
  secret: SecretDetail;
}

export interface SecretMutationResponse {
  secret: { key: string; version: number; path: string };
}

export interface FolderMutationResponse {
  folder: SecretFolder;
}

export interface MessageResponse {
  message: string;
}

export interface SecretPathParams {
  project_id: string;
  environment: string;
  secret_path?: string;
}

export interface GetSecretParams {
  project_id: string;
  environment: string;
  secret_path: string;
  name: string;
  expand_references?: boolean;
}

export interface SecretWriteBody {
  project_id: string;
  environment: string;
  secret_path: string;
  name: string;
  value: string;
}

export interface SecretRefBody {
  project_id: string;
  environment: string;
  secret_path: string;
  name: string;
}

export interface ParsedEnvLine {
  key: string;
  value: string;
  lineNumber: number;
}

export interface BulkResultRow {
  key: string;
  status: "created" | "failed";
  error?: string;
}

export interface EnvSecretPermission {
  read: boolean;
  write: boolean;
}
