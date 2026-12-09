"use client";

import React, { useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { Plus, Upload, Info } from "lucide-react";
import type { SecretMeta } from "@/lib/types/secrets.types";
import { SecretsMatrix } from "./secrets-matrix";
import { SecretDetailModal } from "./secret-detail-modal";
import { BulkImportDialog } from "./bulk-import-dialog";
import { DeleteConfirm } from "./delete-confirm";
import { NewSecretDialog } from "./new-secret-dialog";
import { NewFolderDialog } from "./new-folder-dialog";
import {
  deleteSecretAction,
  deleteFolderAction,
} from "../../actions";
import { SecretsBreadcrumb } from "./secrets-breadcrumb";

export interface FolderRow {
  name: string;
  presentIn: string[];
}

export interface SecretRow {
  key: string;
  presentIn: string[];
  metaByEnv: Record<string, SecretMeta>;
}

interface SecretsExplorerProps {
  projectId: string;
  envColumns: string[];
  folderRows: FolderRow[];
  secretRows: SecretRow[];
  writeByEnv: Record<string, boolean>;
  selectedPath: string;
  createSchema?: Record<string, unknown>;
  /** If set, the detail modal for this key is opened immediately on mount. */
  initialOpenSecretKey?: string;
}

type DeleteState =
  | { kind: "secret"; key: string }
  | { kind: "folder"; name: string }
  | null;

// Order known envs first, then the rest alphabetically.
const ENV_ORDER = ["dev", "staging", "prod"];

function sortEnvColumns(envs: string[]): string[] {
  const known = ENV_ORDER.filter((e) => envs.includes(e));
  const others = envs.filter((e) => !ENV_ORDER.includes(e)).sort();
  return [...known, ...others];
}

export function SecretsExplorer({
  projectId,
  envColumns,
  folderRows,
  secretRows,
  writeByEnv,
  selectedPath,
  createSchema,
  initialOpenSecretKey,
}: SecretsExplorerProps): React.JSX.Element {
  const router = useRouter();
  const pathname = usePathname();

  const [openSecretKey, setOpenSecretKey] = useState<string | null>(
    initialOpenSecretKey ?? null,
  );
  const [deleteTarget, setDeleteTarget] = useState<DeleteState>(null);
  const [showBulkImport, setShowBulkImport] = useState(false);
  const [showNewSecret, setShowNewSecret] = useState(false);
  const [showNewFolder, setShowNewFolder] = useState(false);

  const sortedEnvColumns = sortEnvColumns(envColumns);
  const writableEnvs = sortedEnvColumns.filter((e) => writeByEnv[e]);
  const anyWritable = writableEnvs.length > 0;

  function handleNavigate(path: string) {
    router.push(`${pathname}?path=${encodeURIComponent(path)}`);
  }

  function openSecretModal(key: string) {
    setOpenSecretKey(key);
  }

  async function handleDeleteSecret(key: string) {
    const row = secretRows.find((r) => r.key === key);
    const envsToDelete = row
      ? row.presentIn.filter((e) => writeByEnv[e])
      : writableEnvs;
    const results = await Promise.all(
      envsToDelete.map((env) =>
        deleteSecretAction({
          project_id: projectId,
          environment: env,
          secret_path: selectedPath,
          name: key,
        }),
      ),
    );
    if (results.some((r) => !r.ok)) return;
    setDeleteTarget(null);
    router.refresh();
  }

  async function handleDeleteFolder(name: string) {
    const row = folderRows.find((f) => f.name === name);
    const envsToDelete = row
      ? row.presentIn.filter((e) => writeByEnv[e])
      : writableEnvs;
    const results = await Promise.all(
      envsToDelete.map((env) =>
        deleteFolderAction({
          project_id: projectId,
          environment: env,
          secret_path: selectedPath,
          name,
        }),
      ),
    );
    if (results.some((r) => !r.ok)) return;
    setDeleteTarget(null);
    router.refresh();
  }

  const openSecretRow = openSecretKey
    ? secretRows.find((r) => r.key === openSecretKey)
    : null;

  return (
    <div>
      {/* Header */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <SecretsBreadcrumb
          projectId={projectId}
          currentPath={selectedPath}
          envColumns={sortedEnvColumns}
          onNavigateProject={(slug) => router.push(`/secrets/${encodeURIComponent(slug)}`)}
          onNavigatePath={(path) => router.push(`${pathname}?path=${encodeURIComponent(path)}`)}
        />

        {anyWritable && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowNewSecret(true)}
              className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              New secret
            </button>
            <button
              type="button"
              onClick={() => setShowNewFolder(true)}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              New folder
            </button>
            <button
              type="button"
              onClick={() => setShowBulkImport(true)}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <Upload className="h-4 w-4" aria-hidden="true" />
              Paste .env
            </button>
          </div>
        )}
      </div>

      {/* Read-only banner */}
      {!anyWritable && (
        <div
          role="status"
          className="mb-4 flex items-center gap-2 rounded-md border border-blue-200 bg-blue-50 px-4 py-2 text-sm text-blue-700"
        >
          <Info className="h-4 w-4 shrink-0" aria-hidden="true" />
          You have read-only access to secrets in every environment you can see.
        </div>
      )}

      {/* Matrix */}
      <SecretsMatrix
        envColumns={sortedEnvColumns}
        folderRows={folderRows}
        secretRows={secretRows}
        currentPath={selectedPath}
        onNavigate={handleNavigate}
        onOpenCell={openSecretModal}
        onOpenSecret={openSecretModal}
        onDeleteSecret={
          anyWritable
            ? (key) => setDeleteTarget({ kind: "secret", key })
            : undefined
        }
        onDeleteFolder={
          anyWritable
            ? (name) => setDeleteTarget({ kind: "folder", name })
            : undefined
        }
      />

      {/* New secret dialog */}
      {showNewSecret && (
        <NewSecretDialog
          projectId={projectId}
          secretPath={selectedPath}
          writableEnvs={writableEnvs}
          onClose={() => setShowNewSecret(false)}
          onCreated={() => {
            setShowNewSecret(false);
            router.refresh();
          }}
        />
      )}

      {/* New folder dialog */}
      {showNewFolder && (
        <NewFolderDialog
          projectId={projectId}
          secretPath={selectedPath}
          writableEnvs={writableEnvs}
          onClose={() => setShowNewFolder(false)}
          onCreated={() => {
            setShowNewFolder(false);
            router.refresh();
          }}
        />
      )}

      {/* Secret detail modal */}
      {openSecretKey && (
        <SecretDetailModal
          secretKey={openSecretKey}
          projectId={projectId}
          secretPath={selectedPath}
          envColumns={sortedEnvColumns}
          writeByEnv={writeByEnv}
          presentIn={openSecretRow?.presentIn ?? []}
          createSchema={createSchema}
          onClose={() => setOpenSecretKey(null)}
          onMutated={() => {
            setOpenSecretKey(null);
            router.refresh();
          }}
        />
      )}

      {/* Delete confirmation */}
      {deleteTarget && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/50">
          <div className="w-full max-w-md">
            <DeleteConfirm
              name={deleteTarget.kind === "secret" ? deleteTarget.key : deleteTarget.name}
              onConfirm={() => {
                if (deleteTarget.kind === "secret") {
                  void handleDeleteSecret(deleteTarget.key);
                } else {
                  void handleDeleteFolder(deleteTarget.name);
                }
              }}
              onCancel={() => setDeleteTarget(null)}
            />
          </div>
        </div>
      )}

      {/* Bulk import dialog */}
      {showBulkImport && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/50">
          <div className="w-full max-w-2xl">
            <BulkImportDialog
              projectId={projectId}
              environment={writableEnvs[0] ?? ""}
              secretPath={selectedPath}
              onClose={() => setShowBulkImport(false)}
              onImported={() => {
                setShowBulkImport(false);
                router.refresh();
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
