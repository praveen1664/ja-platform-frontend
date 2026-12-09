"use client";

import React, { useState } from "react";
import { parseDotenv } from "@/lib/secrets/parse-dotenv";
import type { BulkResultRow, ParsedEnvLine } from "@/lib/types/secrets.types";
import { bulkCreateSecretsAction } from "../../actions";

export interface BulkImportDialogProps {
  projectId: string;
  environment: string;
  secretPath: string;
  onClose: () => void;
  onImported: () => void;
}

export function BulkImportDialog({
  projectId,
  environment,
  secretPath,
  onClose,
  onImported,
}: BulkImportDialogProps): React.JSX.Element {
  const [text, setText] = useState("");
  const [isImporting, setIsImporting] = useState(false);
  const [results, setResults] = useState<BulkResultRow[] | null>(null);

  const { rows, errors } = parseDotenv(text);

  const handleImport = async () => {
    if (isImporting) return;
    setIsImporting(true);
    try {
      const result = await bulkCreateSecretsAction(
        { project_id: projectId, environment, secret_path: secretPath },
        rows as ParsedEnvLine[],
      );
      setResults(result);
    } finally {
      setIsImporting(false);
    }
  };

  const createdCount = results ? results.filter((r) => r.status === "created").length : 0;
  const failedCount = results ? results.filter((r) => r.status === "failed").length : 0;

  return (
    <div className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-lg font-semibold text-gray-900">Bulk Import Secrets</h2>
        <button
          type="button"
          onClick={onClose}
          className="rounded p-1 text-gray-500 hover:bg-gray-100 focus:outline-none"
          aria-label="Close"
        >
          ✕
        </button>
      </div>

      {results === null ? (
        <>
          <p className="mb-3 text-sm text-gray-600">
            Paste your <span className="font-mono">.env</span> content below. One{" "}
            <span className="font-mono">KEY=value</span> pair per line.
          </p>

          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={10}
            placeholder={"DB_HOST=localhost\nDB_PORT=5432\nAPI_KEY=secret"}
            className="mb-3 w-full rounded border border-gray-300 px-3 py-2 font-mono text-sm focus:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-300"
            aria-label="Paste .env content"
          />

          {errors.length > 0 && (
            <div className="mb-3 rounded border border-yellow-300 bg-yellow-50 p-3">
              <p className="mb-1 text-sm font-medium text-yellow-800">Parse warnings:</p>
              <ul className="list-disc pl-4 text-sm text-yellow-700">
                {errors.map((err, i) => (
                  <li key={i}>{err}</li>
                ))}
              </ul>
            </div>
          )}

          {rows.length > 0 && (
            <div className="mb-3 rounded border border-blue-200 bg-blue-50 p-3">
              <p className="mb-1 text-sm font-medium text-blue-800">
                {rows.length} key{rows.length !== 1 ? "s" : ""} to import:
              </p>
              <ul className="list-disc pl-4 text-sm text-blue-700">
                {rows.map((row) => (
                  <li key={row.key} className="font-mono">
                    {row.key}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-gray-400"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleImport}
              disabled={isImporting || rows.length === 0}
              className="rounded bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isImporting ? "Importing…" : "Import"}
            </button>
          </div>
        </>
      ) : (
        <>
          <div className="mb-4 rounded border border-gray-200 bg-gray-50 p-4">
            <p className="text-base font-semibold text-gray-900">
              {createdCount} created / {failedCount} failed
            </p>
          </div>

          {failedCount > 0 && (
            <div className="mb-4 rounded border border-red-200 bg-red-50 p-3">
              <p className="mb-2 text-sm font-medium text-red-800">Failed keys:</p>
              <ul className="space-y-1 text-sm">
                {results
                  .filter((r) => r.status === "failed")
                  .map((r) => (
                    <li key={r.key} className="font-mono text-red-700">
                      <span className="font-semibold">{r.key}</span>
                      {r.error ? (
                        <span className="ml-2 font-sans font-normal text-red-600">{r.error}</span>
                      ) : null}
                    </li>
                  ))}
              </ul>
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => {
                onImported();
                onClose();
              }}
              className="rounded bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              Done
            </button>
          </div>
        </>
      )}
    </div>
  );
}
