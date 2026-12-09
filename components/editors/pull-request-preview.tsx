"use client";

import { useState, useMemo } from "react";
import { Eye, X } from "lucide-react";
import { ApiError } from "@/lib/http";
import { Alert, PreviewChangesModal } from "@/components/ui";
import type { FileChange } from "@/components/ui";
import type { FileItem } from "./code-editor";

// Special identifier for the app file (ArgoCD Application definition)
const APP_FILE_ID = "__APP_FILE__";

export interface PRPreviewAppConfig {
  directory_path: string;
  app_file_path: string;
}

export interface PRFileChange {
  file_path: string;
  content: string;
  is_app_file: boolean;
}

interface SubmitSuccessState {
  prNumber: number;
  prUrl: string;
}

interface PullRequestPreviewProps {
  editedFiles: Record<string, string>;
  allFiles: FileItem[];
  appConfig: PRPreviewAppConfig;
  /** Display name used in default PR title/description */
  appName: string;
  canWrite: boolean;
  onSuccess: () => void;
  onDiscard: () => void;
  /**
   * Called when the user confirms the PR. The component builds the file list
   * and delegates the actual API call to the parent.
   */
  onSubmit: (
    title: string,
    description: string,
    files: PRFileChange[]
  ) => Promise<{ pr_number: number; pr_url: string }>;
}

export function PullRequestPreview({
  editedFiles,
  allFiles,
  appConfig,
  appName,
  canWrite,
  onSuccess,
  onDiscard,
  onSubmit,
}: PullRequestPreviewProps) {
  const [showPreview, setShowPreview] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = useState<SubmitSuccessState | null>(null);

  const hasChanges = Object.keys(editedFiles).length > 0;
  const changedFilesCount = Object.keys(editedFiles).length;

  // Build files array for the modal
  const changedFiles: FileChange[] = useMemo(() => {
    return Object.entries(editedFiles).map(([fileId, modifiedContent]) => {
      const fileData = allFiles.find((f) => f.id === fileId);
      return {
        id: fileId,
        path: fileData?.path || fileId,
        originalContent: fileData?.content || "",
        modifiedContent,
        isAppFile: fileData?.isAppFile,
      };
    });
  }, [editedFiles, allFiles]);

  // PR default values
  const defaultTitle = `Update ${appName} configuration`;
  const defaultDescription = `Updated ${changedFilesCount} file${changedFilesCount !== 1 ? "s" : ""} in ${appName}`;

  const handleShowPreview = () => {
    if (hasChanges) {
      setShowPreview(true);
    }
  };

  const handleClosePreview = () => {
    setShowPreview(false);
  };

  const handleDiscard = () => {
    setSubmitError(null);
    setSubmitSuccess(null);
    onDiscard();
  };

  const handleSubmit = async (title: string, description: string) => {
    if (!hasChanges) return;

    setIsSubmitting(true);
    setSubmitError(null);
    setSubmitSuccess(null);

    try {
      const files: PRFileChange[] = Object.entries(editedFiles).map(([fileId, content]) => {
        const fileData = allFiles.find((f) => f.id === fileId);
        const isAppFile = fileData?.isAppFile || false;

        return {
          file_path: isAppFile ? appConfig.app_file_path : fileId,
          content,
          is_app_file: isAppFile,
        };
      });

      const result = await onSubmit(title, description || "", files);

      setSubmitSuccess({
        prNumber: result.pr_number,
        prUrl: result.pr_url,
      });
      setShowPreview(false);
      onSuccess();
    } catch (error) {
      if (error instanceof ApiError && error.statusCode === 403) {
        setSubmitError("You don't have permission to create pull requests for this project.");
      } else {
        setSubmitError(
          error instanceof Error ? error.message : "Failed to create pull request"
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      {/* Preview Changes Modal */}
      <PreviewChangesModal
        isOpen={showPreview}
        files={changedFiles}
        defaultTitle={defaultTitle}
        defaultDescription={defaultDescription}
        onClose={handleClosePreview}
        onConfirm={handleSubmit}
        onDiscard={handleDiscard}
        isSubmitting={isSubmitting}
        error={submitError}
      />

      {/* Floating change indicator */}
      {hasChanges && canWrite && (
        <div className="fixed top-20 right-4 z-50 bg-white rounded-lg shadow-lg border border-amber-300 p-4 animate-in fade-in slide-in-from-right-5">
          <div className="flex items-center gap-3">
            <div className="text-sm font-medium text-amber-800">
              You have unsaved changes
            </div>
            <button
              onClick={handleShowPreview}
              className="flex items-center gap-1 px-3 py-1.5 text-sm text-white bg-green-600 hover:bg-green-700 rounded transition-colors shadow-sm"
            >
              <Eye className="h-3.5 w-3.5" />
              Preview & Create PR
            </button>
            <button
              onClick={handleDiscard}
              className="flex items-center gap-1 px-3 py-1.5 text-sm text-red-700 bg-white hover:bg-red-50 border border-red-200 rounded transition-colors shadow-sm"
            >
              <X className="h-3.5 w-3.5" />
              Discard Changes
            </button>
          </div>
        </div>
      )}

      {/* Success Message */}
      {submitSuccess && (
        <Alert
          type="success"
          title="Pull request created successfully"
          message={`PR #${submitSuccess.prNumber} has been created.`}
          action={
            <a
              href={submitSuccess.prUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium underline hover:text-green-900"
            >
              View on GitHub
            </a>
          }
        />
      )}
    </>
  );
}

export { APP_FILE_ID };
