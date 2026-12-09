"use client";

import CodeMirror from "@uiw/react-codemirror";
import { yaml } from "@codemirror/lang-yaml";
import { FileCode } from "lucide-react";

export interface FileItem {
  id: string;
  path: string;
  content: string;
  isAppFile: boolean;
}

interface CodeEditorProps {
  selectedFile: FileItem | null;
  currentContent: string;
  hasChanges: boolean;
  onContentChange: (content: string) => void;
  onReset: () => void;
  readOnly?: boolean;
}

export function CodeEditor({
  selectedFile,
  currentContent,
  hasChanges,
  onContentChange,
  onReset,
  readOnly,
}: CodeEditorProps) {
  return (
    <div className="lg:col-span-2 space-y-4">
      <div className="rounded-lg border border-gray-200 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-gray-200 px-4 py-3">
          <div className="flex items-center gap-2">
            {selectedFile?.isAppFile && (
              <FileCode className="h-4 w-4 text-amber-600" />
            )}
            <div>
              <h2 className="text-sm font-semibold text-gray-900">
                {selectedFile?.path || "Select a file"}
              </h2>
              {selectedFile?.isAppFile && (
                <p className="text-xs text-amber-600">
                  ArgoCD Application Definition
                </p>
              )}
            </div>
          </div>
          {hasChanges && !readOnly && (
            <button
              onClick={onReset}
              className="text-sm text-gray-600 hover:text-gray-900 transition-colors"
            >
              Reset changes
            </button>
          )}
        </div>
        <div className="p-4">
          {selectedFile ? (
            <CodeMirror
              value={currentContent}
              onChange={onContentChange}
              editable={!readOnly}
              readOnly={readOnly}
              extensions={[yaml()]}
              height="384px"
              className="border border-gray-300 rounded-md overflow-hidden"
              basicSetup={{
                lineNumbers: true,
                highlightActiveLineGutter: true,
                highlightActiveLine: true,
                foldGutter: true,
              }}
            />
          ) : (
            <div className="flex items-center justify-center h-96 text-gray-500">
              Select a file to edit
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
