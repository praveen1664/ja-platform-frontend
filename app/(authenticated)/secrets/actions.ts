"use server";

import { revalidatePath } from "next/cache";
import { getSecretsService, AuthenticationError } from "@/lib/services/factory";
import type {
  SecretPathParams,
  GetSecretParams,
  SecretWriteBody,
  SecretRefBody,
  ParsedEnvLine,
  BulkResultRow,
} from "@/lib/types/secrets.types";

const SESSION_EXPIRED_MESSAGE = "Your session has expired. Please sign in again.";

function toErrorMessage(err: unknown): string {
  return err instanceof AuthenticationError
    ? SESSION_EXPIRED_MESSAGE
    : err instanceof Error
      ? err.message
      : String(err);
}

export async function fetchSecretsProjects() {
  const svc = await getSecretsService();
  return svc.listProjects();
}

export async function fetchSecrets(params: SecretPathParams) {
  const svc = await getSecretsService();
  return svc.listSecrets(params);
}

export async function fetchFolders(params: SecretPathParams) {
  const svc = await getSecretsService();
  return svc.listFolders(params);
}

export async function revealSecret(
  params: GetSecretParams,
): Promise<{ ok: true; value: string; comment?: string } | { ok: false; error: string }> {
  try {
    const svc = await getSecretsService();
    const { secret } = await svc.getSecret(params);
    return { ok: true, value: secret.value, comment: secret.comment };
  } catch (err) {
    return { ok: false, error: toErrorMessage(err) };
  }
}

export async function createSecretAction(
  body: SecretWriteBody,
): Promise<{ ok: true } | { ok: false; error: string }> {
  let svc;
  try {
    svc = await getSecretsService();
  } catch (err) {
    return { ok: false, error: toErrorMessage(err) };
  }
  try {
    await svc.createSecret(body);
  } catch (err) {
    return { ok: false, error: toErrorMessage(err) };
  }
  revalidatePath(`/secrets/${body.project_id}`);
  return { ok: true };
}

export async function updateSecretAction(
  body: SecretWriteBody,
): Promise<{ ok: true } | { ok: false; error: string }> {
  let svc;
  try {
    svc = await getSecretsService();
  } catch (err) {
    return { ok: false, error: toErrorMessage(err) };
  }
  try {
    await svc.updateSecret(body);
  } catch (err) {
    return { ok: false, error: toErrorMessage(err) };
  }
  revalidatePath(`/secrets/${body.project_id}`);
  return { ok: true };
}

export async function deleteSecretAction(
  body: SecretRefBody,
): Promise<{ ok: true } | { ok: false; error: string }> {
  let svc;
  try {
    svc = await getSecretsService();
  } catch (err) {
    return { ok: false, error: toErrorMessage(err) };
  }
  try {
    await svc.deleteSecret(body);
  } catch (err) {
    return { ok: false, error: toErrorMessage(err) };
  }
  revalidatePath(`/secrets/${body.project_id}`);
  return { ok: true };
}

export async function createFolderAction(
  body: SecretRefBody,
): Promise<{ ok: true } | { ok: false; error: string }> {
  let svc;
  try {
    svc = await getSecretsService();
  } catch (err) {
    return { ok: false, error: toErrorMessage(err) };
  }
  try {
    await svc.createFolder(body);
  } catch (err) {
    return { ok: false, error: toErrorMessage(err) };
  }
  revalidatePath(`/secrets/${body.project_id}`);
  return { ok: true };
}

/**
 * Create a folder in multiple environments simultaneously.
 * Already-exists errors are silently ignored so it's safe to call
 * even when the folder exists in some envs.
 */
export async function createFolderInEnvsAction(
  ctx: { project_id: string; secret_path: string },
  name: string,
  environments: string[],
): Promise<{ env: string; status: "created" | "exists" | "failed"; error?: string }[]> {
  let svc;
  try {
    svc = await getSecretsService();
  } catch (err) {
    const msg = toErrorMessage(err);
    return environments.map((env) => ({ env, status: "failed" as const, error: msg }));
  }
  const results = await Promise.all(
    environments.map(async (env) => {
      try {
        await svc.createFolder({ project_id: ctx.project_id, environment: env, secret_path: ctx.secret_path, name });
        return { env, status: "created" as const };
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.toLowerCase().includes("already exists")) {
          return { env, status: "exists" as const };
        }
        return { env, status: "failed" as const, error: msg };
      }
    }),
  );
  revalidatePath(`/secrets/${ctx.project_id}`);
  return results;
}

/**
 * Create a secret with different values per environment simultaneously.
 * Entries with an empty value are skipped.
 *
 * getSecretsService() throws AuthenticationError when the session's OAuth
 * refresh has failed (e.g. a revoked/expired refresh token). Server Actions
 * that let an error like that escape uncaught get their message redacted by
 * Next.js in production, so the user sees an opaque "Server Components
 * render" error instead of the "session expired, sign in again" message the
 * app/(authenticated)/error.tsx boundary shows for page-render errors. That
 * boundary never sees Server Action rejections, so the friendly message has
 * to be produced here and returned (not thrown) to survive redaction. Every
 * write action in this file follows the same shape now.
 */
export async function createSecretInEnvsAction(
  ctx: { project_id: string; secret_path: string },
  name: string,
  valuesByEnv: Record<string, string>,
): Promise<{ env: string; status: "created" | "skipped" | "failed"; error?: string }[]> {
  const entries = Object.entries(valuesByEnv).filter(([, v]) => v !== "");

  let svc;
  try {
    svc = await getSecretsService();
  } catch (err) {
    const msg = toErrorMessage(err);
    return entries.map(([env]) => ({ env, status: "failed" as const, error: msg }));
  }

  const results = await Promise.all(
    entries.map(async ([env, value]) => {
      try {
        await svc.createSecret({ project_id: ctx.project_id, environment: env, secret_path: ctx.secret_path, name, value });
        return { env, status: "created" as const };
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        return { env, status: "failed" as const, error: msg };
      }
    }),
  );
  revalidatePath(`/secrets/${ctx.project_id}`);
  return results;
}

export async function deleteFolderAction(
  body: SecretRefBody,
): Promise<{ ok: true } | { ok: false; error: string }> {
  let svc;
  try {
    svc = await getSecretsService();
  } catch (err) {
    return { ok: false, error: toErrorMessage(err) };
  }
  try {
    await svc.deleteFolder(body);
  } catch (err) {
    return { ok: false, error: toErrorMessage(err) };
  }
  revalidatePath(`/secrets/${body.project_id}`);
  return { ok: true };
}

export async function bulkCreateSecretsAction(
  ctx: SecretPathParams,
  rows: ParsedEnvLine[],
): Promise<BulkResultRow[]> {
  let svc;
  try {
    svc = await getSecretsService();
  } catch (err) {
    const msg = toErrorMessage(err);
    return rows.map((row) => ({ key: row.key, status: "failed" as const, error: msg }));
  }
  const results: BulkResultRow[] = [];
  for (const row of rows) {
    try {
      await svc.createSecret({
        project_id: ctx.project_id,
        environment: ctx.environment,
        secret_path: ctx.secret_path ?? "/",
        name: row.key,
        value: row.value,
      });
      results.push({ key: row.key, status: "created" });
    } catch (err) {
      results.push({ key: row.key, status: "failed", error: err instanceof Error ? err.message : String(err) });
    }
  }
  revalidatePath(`/secrets/${ctx.project_id}`);
  return results;
}

/**
 * Fetch secrets and folders at a path for the reference builder picker.
 * Used client-side via server action — no caching, always fresh.
 */
export async function fetchSecretsAtPath(
  projectId: string,
  environment: string,
  secretPath: string,
): Promise<{ secrets: string[]; folders: string[] }> {
  try {
    const svc = await getSecretsService();
    const res = await svc.listSecrets({ project_id: projectId, environment, secret_path: secretPath });
    return {
      secrets: (res.secrets ?? []).map((s) => s.key),
      folders: (res.folders ?? []).map((f) => f.split("/").filter(Boolean).pop() ?? f),
    };
  } catch {
    return { secrets: [], folders: [] };
  }
}

export async function fetchFolderSiblings(
  projectId: string,
  parentPath: string,
  environments: string[],
): Promise<string[]> {
  const names = new Set<string>();
  await Promise.all(
    environments.map(async (environment) => {
      try {
        const svc = await getSecretsService();
        const res = await svc.listSecrets({ project_id: projectId, environment, secret_path: parentPath });
        for (const f of res.folders ?? []) {
          const seg = f.split("/").filter(Boolean).pop();
          if (seg) names.add(seg);
        }
      } catch { /* ignore per-env failure */ }
    }),
  );
  return Array.from(names).sort();
}
