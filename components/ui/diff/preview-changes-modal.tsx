"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { Input, Textarea } from "../forms";
import { Alert } from "../feedback";
import { FileDiffViewer } from "./file-diff-viewer";
import { FileHeader } from "./file-header";

export interface FileChange {
  id: string;
  path: string;
  originalContent: string;
  modifiedContent: string;
  isAppFile?: boolean;
}

export interface PreviewChangesModalProps {
  /** Whether the modal is open */
  isOpen: boolean;
  /** Array of file changes to display */
  files: FileChange[];
  /** Initial PR title */
  defaultTitle: string;
  /** Initial PR description */
  defaultDescription: string;
  /** Callback when the modal is closed */
  onClose: () => void;
  /** Callback when user confirms and creates PR */
  onConfirm: (title: string, description: string) => Promise<void>;
  /** Callback when user discards changes */
  onDiscard?: () => void;
  /** Whether the confirmation action is in progress */
  isSubmitting?: boolean;
  /** Error message to display, if any */
  error?: string | null;
}

/**
 * Preview Changes Modal
 *
 * A reusable modal component that displays unified diffs for changed files
 * using CodeMirror's merge view, and allows the user to create a pull request
 * with a custom title and description.
 *
 * @example
 * ```tsx
 * <PreviewChangesModal
 *   isOpen={showPreview}
 *   files={[
 *     {
 *       id: "values.yaml",
 *       path: "charts/app/values.yaml",
 *       originalContent: "...",
 *       modifiedContent: "...",
 *     }
 *   ]}
 *   defaultTitle="Update configuration"
 *   defaultDescription="Updated project settings"
 *   onClose={() => setShowPreview(false)}
 *   onConfirm={handleCreatePR}
 *   onDiscard={handleDiscardChanges}
 *   isSubmitting={isCreatingPR}
 *   error={errorMessage}
 * />
 * ```
 */
export function PreviewChangesModal({
  isOpen,
  files,
  defaultTitle,
  defaultDescription,
  onClose,
  onConfirm,
  onDiscard,
  isSubmitting = false,
  error = null,
}: PreviewChangesModalProps) {
  const [prTitle, setPrTitle] = useState(defaultTitle);
  const [prDescription, setPrDescription] = useState(defaultDescription);

  if (!isOpen) {
    return null;
  }

  const handleConfirm = async () => {
    await onConfirm(prTitle, prDescription);
  };

  const handleDiscard = () => {
    if (onDiscard) {
      onDiscard();
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="flex max-h-[90vh] w-full max-w-6xl flex-col overflow-hidden rounded-lg bg-white">
        {/* Header */}
        <div className="flex items-center justify-between border-b p-6">
          <div>
            <h2 className="text-xl font-semibold text-gray-900">
              Preview Changes
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              {files.length} file{files.length !== 1 ? "s" : ""} changed
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-gray-500 hover:text-gray-700"
            disabled={isSubmitting}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Error Alert */}
        {error && (
          <Alert
            type="error"
            title="Error creating pull request"
            message={error}
            className="mx-6 mt-4"
          />
        )}

        {/* Content */}
        <div className="flex-1 overflow-auto p-6">
          {/* PR Title and Description */}
          <div className="mb-6 space-y-4">
            <Input
              label="Pull Request Title"
              value={prTitle}
              onChange={(e) => setPrTitle(e.target.value)}
              placeholder="Enter PR title"
              disabled={isSubmitting}
            />
            <Textarea
              label="Pull Request Description"
              value={prDescription}
              onChange={(e) => setPrDescription(e.target.value)}
              rows={3}
              placeholder="Describe the changes made"
              disabled={isSubmitting}
            />
          </div>

          {/* Diff Preview - List of files */}
          <div className="space-y-4">
            <div>
              <h3 className="text-sm font-semibold text-gray-900">
                Changes Preview
              </h3>
              <p className="mt-1 text-xs text-gray-500">
                Deleted lines shown struck-through, added lines highlighted.
              </p>
            </div>
            <div className="space-y-3">
              {files.map((file) => (
                <FileHeader
                  key={file.id}
                  filePath={file.path}
                  isAppFile={file.isAppFile}
                >
                  <FileDiffViewer
                    originalContent={file.originalContent}
                    modifiedContent={file.modifiedContent}
                    maxHeight="350px"
                  />
                </FileHeader>
              ))}
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex gap-2 border-t p-6">
          <button
            onClick={handleConfirm}
            disabled={isSubmitting || !prTitle.trim()}
            className="flex-1 rounded bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700 disabled:opacity-50"
          >
            {isSubmitting ? "Creating PR..." : "Confirm & Create PR"}
          </button>
          <button
            onClick={onClose}
            disabled={isSubmitting}
            className="rounded border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
          >
            Back
          </button>
          {onDiscard && (
            <button
              onClick={handleDiscard}
              disabled={isSubmitting}
              className="rounded border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
            >
              Discard Changes
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
