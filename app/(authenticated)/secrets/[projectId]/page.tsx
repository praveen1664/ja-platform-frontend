import { getHttpClient, getSchemaService, AuthenticationError } from "@/lib/services/factory";
import { fetchSecrets } from "../actions";
import {
  deriveSecretPermissions,
  type RbacPolicyResponse,
} from "@/lib/secrets/derive-secret-permissions";
import { KNOWN_ENVIRONMENTS } from "@/lib/types/secrets.types";
import { SecretsExplorer, type FolderRow, type SecretRow } from "./_components/secrets-explorer";

// Order known environments first, then alphabetical for others.
const ENV_ORDER = ["dev", "staging", "prod"];

function sortEnvs(envs: string[]): string[] {
  const known = ENV_ORDER.filter((e) => envs.includes(e));
  const others = envs.filter((e) => !ENV_ORDER.includes(e)).sort();
  return [...known, ...others];
}

// Pure, server-safe last path segment (the path-tree version is a client
// module and cannot be imported into this server component).
function lastSegment(p: string): string {
  const parts = p.split("/").filter(Boolean);
  return parts[parts.length - 1] ?? "";
}

export default async function SecretsExplorerPage({
  params,
  searchParams,
}: {
  params: Promise<{ projectId: string }>;
  searchParams: Promise<{ path?: string; secret?: string }>;
}) {
  const { projectId } = await params;
  const { path, secret: openSecretKey } = await searchParams;
  const decodedProjectId = decodeURIComponent(projectId);

  const selectedPath = path && path.length > 0 ? path : "/";

  let perms: Record<string, { read: boolean; write: boolean }> = {};
  try {
    const httpClient = await getHttpClient();
    const rbac = await httpClient.get<RbacPolicyResponse>("/api/v1/rbac/policy", {
      // rbac/policy filters by the normalized (underscore) project id;
      // the route param is the dashed slug, so normalize for the filter.
      params: { project: decodedProjectId.replace(/-/g, "_") },
      revalidate: 60,
    });
    perms = deriveSecretPermissions(rbac, decodedProjectId, selectedPath);
  } catch (err) {
    if (err instanceof AuthenticationError) throw err;
    perms = {};
  }

  const readableEnvs = Object.keys(perms).filter((e) => perms[e].read);
  const envList = readableEnvs.length > 0 ? readableEnvs : [...KNOWN_ENVIRONMENTS];
  const envColumns = sortEnvs(envList);

  // Fetch secrets for every readable env in parallel; one failing env doesn't
  // kill the whole page.
  const envResults = await Promise.all(
    envColumns.map(async (env) => {
      try {
        const result = await fetchSecrets({
          project_id: decodedProjectId,
          environment: env,
          secret_path: selectedPath,
        });
        return { env, secrets: result.secrets, folders: result.folders };
      } catch (err) {
        if (err instanceof AuthenticationError) throw err;
        return { env, secrets: [], folders: [] };
      }
    }),
  );

  // Build folder rows: union of folder names across envs.
  // fetchSecrets returns folders as full path strings; we use lastSegment to
  // get the displayable name and dedup by that name.
  const folderNameToEnvs = new Map<string, string[]>();
  for (const { env, folders } of envResults) {
    for (const folderPath of folders) {
      const name = lastSegment(folderPath) || folderPath;
      if (!name) continue;
      const existing = folderNameToEnvs.get(name) ?? [];
      existing.push(env);
      folderNameToEnvs.set(name, existing);
    }
  }
  const folderRows: FolderRow[] = Array.from(folderNameToEnvs.entries()).map(
    ([name, presentIn]) => ({ name, presentIn }),
  );

  // Build secret rows: union of secret keys across envs.
  const secretKeyToData = new Map<string, { presentIn: string[]; metaByEnv: Record<string, import("@/lib/types/secrets.types").SecretMeta> }>();
  for (const { env, secrets } of envResults) {
    for (const secret of secrets) {
      const existing = secretKeyToData.get(secret.key) ?? { presentIn: [], metaByEnv: {} };
      existing.presentIn.push(env);
      existing.metaByEnv[env] = secret;
      secretKeyToData.set(secret.key, existing);
    }
  }
  const secretRows: SecretRow[] = Array.from(secretKeyToData.entries()).map(
    ([key, data]) => ({ key, presentIn: data.presentIn, metaByEnv: data.metaByEnv }),
  );

  // Write permissions per env.
  const writeByEnv: Record<string, boolean> = {};
  for (const env of envColumns) {
    writeByEnv[env] = !!perms[env]?.write;
  }

  let createSchema: Record<string, unknown> | undefined;
  try {
    const schemaSvc = await getSchemaService();
    createSchema = await schemaSvc.getSchema("secrets-create");
  } catch (err) {
    if (err instanceof AuthenticationError) throw err;
    createSchema = undefined;
  }

  return (
    <SecretsExplorer
      projectId={decodedProjectId}
      envColumns={envColumns}
      folderRows={folderRows}
      secretRows={secretRows}
      writeByEnv={writeByEnv}
      selectedPath={selectedPath}
      createSchema={createSchema}
      initialOpenSecretKey={openSecretKey}
    />
  );
}
