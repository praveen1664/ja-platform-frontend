"use client";

import { useState } from "react";
import { FileCode, Eye, X } from "lucide-react";
import { createPullRequest } from "../actions";
import { Alert, PreviewChangesModal } from "@/components/ui";
import type { FileChange } from "@/components/ui";
import CodeMirror from "@uiw/react-codemirror";
import { yaml } from "@codemirror/lang-yaml";

interface ConfigurationPanelProps {
  projectId: string;
  projectName: string;
  filePath: string;
  fileContent: string;
}

export function ConfigurationPanel({
  projectId,
  projectName,
  filePath,
  fileContent,
}: ConfigurationPanelProps) {
  const [editedContent, setEditedContent] = useState<string | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = useState<{
    prNumber: number;
    prUrl: string;
  } | null>(null);

  const currentContent = editedContent !== null ? editedContent : fileContent;
  const hasChanges = editedContent !== null && editedContent !== fileContent;

  const handleContentChange = (content: string) => {
    setEditedContent(content);
  };

  const handleReset = () => {
    setEditedContent(null);
    setShowPreview(false);
    setSubmitError(null);
  };

  const handleShowPreview = () => {
    if (hasChanges) {
      setShowPreview(true);
    }
  };

  const handleConfirmAndCreatePR = async (
    title: string,
    description: string
  ) => {
    if (!hasChanges || !editedContent) return;

    setIsSubmitting(true);
    setSubmitError(null);

    try {
      const response = await createPullRequest(projectId, {
        file_path: filePath,
        content: editedContent,
        title,
        description: description || undefined,
      });

      setSubmitSuccess({
        prNumber: response.data.pr_number,
        prUrl: response.data.pr_url,
      });
      setShowPreview(false);
      setEditedContent(null);
    } catch (error) {
      setSubmitError(
        error instanceof Error ? error.message : "Failed to create pull request"
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const fileName = filePath.split("/").pop() || filePath;

  const changedFiles: FileChange[] = hasChanges
    ? [
        {
          id: filePath,
          path: filePath,
          originalContent: fileContent,
          modifiedContent: editedContent!,
        },
      ]
    : [];

  return (
    <div className="space-y-6">
      {/* Preview Changes Modal */}
      <PreviewChangesModal
        isOpen={showPreview}
        files={changedFiles}
        defaultTitle={`Update ${projectName} configuration`}
        defaultDescription="Updated project configuration via code editor"
        onClose={() => setShowPreview(false)}
        onConfirm={handleConfirmAndCreatePR}
        onDiscard={handleReset}
        isSubmitting={isSubmitting}
        error={submitError}
      />

      {/* Floating change indicator */}
      {hasChanges && (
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
              onClick={handleReset}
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

      {/* Editor */}
      <div className="rounded-lg border border-gray-200 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-gray-200 px-4 py-3">
          <div className="flex items-center gap-2">
            <FileCode className="h-4 w-4 text-gray-600" />
            <div>
              <h2 className="text-sm font-semibold text-gray-900">
                {fileName}
              </h2>
              <p className="text-xs text-gray-600">Project Configuration</p>
            </div>
          </div>
          {hasChanges && (
            <button
              onClick={handleReset}
              className="text-sm text-gray-600 hover:text-gray-900 transition-colors"
            >
              Reset changes
            </button>
          )}
        </div>
        <div className="p-4">
          <CodeMirror
            value={currentContent}
            onChange={handleContentChange}
            extensions={[yaml()]}
            height="512px"
            className="border border-gray-300 rounded-md overflow-hidden"
            basicSetup={{
              lineNumbers: true,
              highlightActiveLineGutter: true,
              highlightActiveLine: true,
              foldGutter: true,
            }}
          />
        </div>
      </div>

      {/* File Path Info */}
      <div className="rounded-lg border border-gray-200 bg-gray-50 p-4">
        <p className="text-xs text-gray-600">
          <span className="font-medium">Repository path:</span> {filePath}
        </p>
      </div>
    </div>
  );
}
