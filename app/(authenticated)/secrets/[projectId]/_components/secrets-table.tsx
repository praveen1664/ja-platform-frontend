"use client";

import type { SecretMeta } from "@/lib/types/secrets.types";

interface SecretsTableProps {
  secrets: SecretMeta[];
  onSelect: (secret: SecretMeta) => void;
  canWrite: boolean;
  onDelete: (secret: SecretMeta) => void;
}

export function SecretsTable({ secrets, onSelect, canWrite, onDelete }: SecretsTableProps) {
  if (secrets.length === 0) {
    return <p className="p-4 text-sm text-gray-500">No secrets at this path.</p>;
  }
  return (
    <table className="w-full text-left text-sm">
      <thead className="text-xs uppercase text-gray-400">
        <tr>
          <th className="px-3 py-2">Key</th>
          <th className="px-3 py-2">Version</th>
          <th className="px-3 py-2">Updated</th>
          {canWrite && <th className="px-3 py-2" />}
        </tr>
      </thead>
      <tbody>
        {secrets.map((s) => (
          <tr
            key={s.key}
            className="cursor-pointer border-t border-gray-100 hover:bg-gray-50"
            onClick={() => onSelect(s)}
          >
            <td className="px-3 py-2 font-medium">{s.key}</td>
            <td className="px-3 py-2 text-gray-500">v{s.version}</td>
            <td className="px-3 py-2 text-gray-500">{s.updated_at}</td>
            {canWrite && (
              <td className="px-3 py-2 text-right">
                <button
                  type="button"
                  className="text-xs text-red-600 hover:underline"
                  onClick={(e) => {
                    // Don't let the delete click bubble to the row's onSelect.
                    e.stopPropagation();
                    onDelete(s);
                  }}
                >
                  Delete
                </button>
              </td>
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
