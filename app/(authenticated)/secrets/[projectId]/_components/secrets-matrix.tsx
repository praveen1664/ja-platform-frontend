"use client";

import React from "react";
import { Folder, KeyRound, Check, Minus, CornerLeftUp, Trash2 } from "lucide-react";
import { joinPath, parentPath } from "./path-tree";
import { envChipClasses } from "@/lib/secrets/env-style";

export interface SecretsMatrixProps {
  envColumns: string[];
  folderRows: { name: string; presentIn: string[] }[];
  secretRows: { key: string; presentIn: string[] }[];
  currentPath: string;
  onNavigate: (path: string) => void;
  onOpenCell: (key: string, env: string) => void;
  onOpenSecret: (key: string) => void;
  /** If provided, a delete button is shown on each secret row */
  onDeleteSecret?: (key: string) => void;
  /** If provided, a delete button is shown on each folder row */
  onDeleteFolder?: (name: string) => void;
}

export function SecretsMatrix({
  envColumns,
  folderRows,
  secretRows,
  currentPath,
  onNavigate,
  onOpenCell,
  onOpenSecret,
  onDeleteSecret,
  onDeleteFolder,
}: SecretsMatrixProps): React.JSX.Element {
  const showUp = currentPath !== "/";
  const hasRows = showUp || folderRows.length > 0 || secretRows.length > 0;

  if (!hasRows) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 py-12 text-slate-400">
        <KeyRound className="h-8 w-8 opacity-40" aria-hidden="true" />
        <p className="text-sm">No secrets or folders here.</p>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-slate-200 overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr>
              <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
                Name
              </th>
              {envColumns.map((env) => (
                <th key={env} className="px-4 py-3 text-center">
                  <span
                    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${envChipClasses(env)}`}
                  >
                    {env}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {/* Up row */}
            {showUp && (
              <tr className="hover:bg-slate-50">
                <td className="px-4 py-3" colSpan={envColumns.length + 1}>
                  <button
                    type="button"
                    className="flex items-center gap-1.5 text-slate-500 hover:text-slate-900"
                    onClick={() => onNavigate(parentPath(currentPath))}
                    aria-label="Up"
                  >
                    <CornerLeftUp className="h-4 w-4" aria-hidden="true" />
                    <span>..</span>
                  </button>
                </td>
              </tr>
            )}

            {/* Folder rows */}
            {folderRows.map((folder) => {
              const childPath = joinPath(currentPath, folder.name);
              return (
                <tr key={`folder-${folder.name}`} className="group hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        className="flex items-center gap-2 font-medium text-slate-700 hover:text-blue-600"
                        onClick={() => onNavigate(childPath)}
                        aria-label={folder.name}
                      >
                        <Folder className="h-4 w-4 text-amber-600 shrink-0" aria-hidden="true" />
                        <span>{folder.name}</span>
                      </button>
                      {onDeleteFolder && (
                        <button
                          type="button"
                          onClick={() => onDeleteFolder(folder.name)}
                          className="ml-1 rounded p-1 text-slate-300 opacity-0 group-hover:opacity-100 hover:text-red-600 hover:bg-red-50 transition-opacity"
                          aria-label={`Delete folder ${folder.name}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </td>
                  {envColumns.map((env) => (
                    <td key={env} className="px-4 py-3 text-center">
                      {folder.presentIn.includes(env) ? (
                        <Check
                          className="inline-block h-4 w-4 text-green-600"
                          aria-label="present"
                        />
                      ) : (
                        <Minus
                          className="inline-block h-4 w-4 text-slate-300"
                          aria-label="absent"
                        />
                      )}
                    </td>
                  ))}
                </tr>
              );
            })}

            {/* Secret rows */}
            {secretRows.map((secret) => (
              <tr key={`secret-${secret.key}`} className="group hover:bg-slate-50">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      className="flex items-center gap-2 font-mono text-slate-900 hover:text-blue-600"
                      onClick={() => onOpenSecret(secret.key)}
                      aria-label={`Open ${secret.key}`}
                    >
                      <KeyRound className="h-4 w-4 text-slate-500 shrink-0" aria-hidden="true" />
                      <span>{secret.key}</span>
                    </button>
                    {onDeleteSecret && (
                      <button
                        type="button"
                        onClick={() => onDeleteSecret(secret.key)}
                        className="ml-1 rounded p-1 text-slate-300 opacity-0 group-hover:opacity-100 hover:text-red-600 hover:bg-red-50 transition-opacity"
                        aria-label={`Delete secret ${secret.key}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </td>
                {envColumns.map((env) => (
                  <td key={env} className="px-4 py-3 text-center">
                    {secret.presentIn.includes(env) ? (
                      <button
                        type="button"
                        className="inline-flex items-center justify-center rounded p-0.5 hover:bg-green-50"
                        onClick={() => onOpenCell(secret.key, env)}
                        aria-label={`View ${secret.key} in ${env}`}
                      >
                        <Check className="h-4 w-4 text-green-600" aria-hidden="true" />
                      </button>
                    ) : (
                      <Minus
                        className="inline-block h-4 w-4 text-slate-300"
                        aria-label="absent"
                      />
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
