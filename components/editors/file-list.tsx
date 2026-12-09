"use client";

import { FileCode } from "lucide-react";
import type { FileItem } from "./code-editor";

export type { FileItem };

interface FileListProps {
  files: FileItem[];
  selectedFileId: string | null;
  editedFileIds: Set<string>;
  appFilePathExists: boolean;
  onSelectFile: (fileId: string) => void;
}

export function FileList({
  files,
  selectedFileId,
  editedFileIds,
  appFilePathExists,
  onSelectFile,
}: FileListProps) {
  return (
    <div className="lg:col-span-1">
      <div className="rounded-lg border border-gray-200 bg-white shadow-sm">
        <div className="border-b border-gray-200 px-4 py-3">
          <h2 className="text-sm font-semibold text-gray-900">
            Configuration Files
          </h2>
          <p className="mt-1 text-xs text-gray-600">
            {files.length} file{files.length !== 1 ? "s" : ""}
            {appFilePathExists && " (including app definition)"}
          </p>
        </div>
        <div className="max-h-96 overflow-y-auto">
          {files.map((file) => (
            <button
              key={file.id}
              onClick={() => onSelectFile(file.id)}
              className={`w-full px-4 py-3 text-left text-sm transition-colors ${
                selectedFileId === file.id
                  ? file.isAppFile
                    ? "bg-amber-50 text-amber-900 border-l-4 border-amber-600"
                    : "bg-blue-50 text-blue-900 border-l-4 border-blue-600"
                  : file.isAppFile
                    ? "text-amber-700 hover:bg-amber-50 border-l-4 border-transparent"
                    : "text-gray-700 hover:bg-gray-50 border-l-4 border-transparent"
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 truncate">
                  {file.isAppFile && (
                    <FileCode className="h-4 w-4 flex-shrink-0" />
                  )}
                  <span className="font-medium truncate">{file.path}</span>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  {file.isAppFile && (
                    <span className="text-xs bg-amber-200 text-amber-800 px-1.5 py-0.5 rounded">
                      App
                    </span>
                  )}
                  {editedFileIds.has(file.id) && (
                    <span className="h-2 w-2 rounded-full bg-yellow-500" />
                  )}
                </div>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
