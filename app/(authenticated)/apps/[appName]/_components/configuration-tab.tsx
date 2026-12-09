"use client";

import { useState, useMemo, useEffect, useCallback } from "react";
import { Loader2 } from "lucide-react";
import { Alert } from "@/components/ui";
import {
  FileList,
  FileItem,
  CodeEditor,
  PullRequestPreview,
  APP_FILE_ID,
  ValuesFormEditor,
} from "@/components/editors";
import type { JSONSchema } from "@/lib/services/schema-service";
import { extractValuesFileNames, parseHelmCharts } from "@/lib/utils/helm-chart";
import {
  fetchAppFiles,
  updateAppFile,
  fetchHelmChartSchema,
} from "../actions";

interface ConfigurationTabProps {
  provider?: string;
  cluster: string;
  project_id: string;
  app_name: string;
  canWrite: boolean;
}

export function ConfigurationTab({
  provider,
  cluster,
  project_id,
  app_name,
  canWrite,
}: ConfigurationTabProps) {
  // Loading / error state
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // File data
  const [files, setFiles] = useState<FileItem[]>([]);
  const [appFilePath, setAppFilePath] = useState<string>("");
  const [directoryPath, setDirectoryPath] = useState<string>("");

  // Helm chart schema (best-effort)
  const [helmChartSchema, setHelmChartSchema] = useState<JSONSchema | null>(null);

  // File selection state
  const [selectedFileId, setSelectedFileId] = useState<string | null>(null);

  // Form editor mode toggle — default to form view for better UX
  const [showFormEditor, setShowFormEditor] = useState(true);

  // Content editing state
  const [editedFiles, setEditedFiles] = useState<Record<string, string>>({});

  // Load files on mount
  const loadFiles = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const response = await fetchAppFiles({
        provider,
        cluster,
        project_id,
        app_name,
      });

      const rawFiles = response.data.files;
      if (!rawFiles || rawFiles.length === 0) {
        setFiles([]);
        setLoading(false);
        return;
      }

      // The first file is typically the ArgoCD Application definition (app file).
      // Detect it by checking for common app file name patterns.
      const appFilePatterns = [
        /\.ya?ml$/,
      ];
      const firstFile = rawFiles[0];
      const isFirstFileAppFile =
        firstFile &&
        appFilePatterns.some((p) => p.test(firstFile.path)) &&
        rawFiles.length > 1;

      const builtFiles: FileItem[] = [];
      let detectedAppFilePath = "";
      let detectedDirPath = "";

      // Build FileItem list. If the first file looks like an app file,
      // mark it accordingly (same pattern as the k8s configuration panel).
      rawFiles.forEach((file, idx) => {
        const isAppFile = idx === 0 && isFirstFileAppFile;
        if (isAppFile) {
          const appFileName = file.path.split("/").pop() || file.path;
          detectedAppFilePath = file.path;
          // Derive directory path from the app file path
          const pathParts = file.path.split("/");
          detectedDirPath =
            pathParts.length > 1
              ? pathParts.slice(0, -1).join("/")
              : file.path;
          builtFiles.push({
            id: APP_FILE_ID,
            path: appFileName,
            content: file.content || "",
            isAppFile: true,
          });
        } else {
          builtFiles.push({
            id: file.path,
            path: file.path,
            content: file.content || "",
            isAppFile: false,
          });
        }
      });

      // If we didn't detect an app file, derive directory from first file
      if (!detectedDirPath && rawFiles.length > 0) {
        const pathParts = rawFiles[0].path.split("/");
        detectedDirPath =
          pathParts.length > 1
            ? pathParts.slice(0, -1).join("/")
            : "";
      }

      setFiles(builtFiles);
      setAppFilePath(detectedAppFilePath);
      setDirectoryPath(detectedDirPath);
      setSelectedFileId(builtFiles[0]?.id || null);

      // Best-effort: fetch Helm chart schema
      const yamlSources = rawFiles
        .filter(
          (f) =>
            f.path === "kustomization.yaml" ||
            f.path.endsWith("/kustomization.yaml")
        )
        .map((f) => f.content || "");

      // Also check the app file content
      if (isFirstFileAppFile && firstFile.content) {
        yamlSources.unshift(firstFile.content);
      }

      for (const src of yamlSources) {
        const charts = parseHelmCharts(src);
        if (charts.length > 0) {
          const chart = charts[0];
          try {
            const schema = await fetchHelmChartSchema(
              chart.repo,
              chart.name,
              chart.version
            );
            if (schema) {
              setHelmChartSchema(schema);
              break;
            }
          } catch {
            // Schema fetch failure is non-fatal
          }
        }
      }
    } catch (err) {
      console.error("[ConfigurationTab] Error fetching files:", err);
      setError(
        err instanceof Error ? err.message : "Failed to load configuration files"
      );
    } finally {
      setLoading(false);
    }
  }, [provider, cluster, project_id, app_name]);

  useEffect(() => {
    loadFiles();
  }, [loadFiles]);

  // Extract values file names from kustomization.yaml or app file
  const valuesFileNames = useMemo(() => {
    const kustomizationFile = files.find(
      (f) =>
        f.path === "kustomization.yaml" ||
        f.path.endsWith("/kustomization.yaml")
    );

    if (kustomizationFile) {
      return extractValuesFileNames(kustomizationFile.content);
    }

    // Fallback: check ArgoCD app file
    const appFile = files.find((f) => f.isAppFile);
    if (appFile) {
      return extractValuesFileNames(appFile.content);
    }

    return [];
  }, [files]);

  // Check if currently viewing a values file
  const isValuesFile = useMemo(() => {
    if (!selectedFileId) return false;

    if (valuesFileNames.length > 0) {
      return valuesFileNames.some(
        (valuesFileName) =>
          selectedFileId === valuesFileName ||
          selectedFileId.endsWith(`/${valuesFileName}`)
      );
    }

    // Fallback to pattern matching
    return (
      selectedFileId === "values.yaml" ||
      selectedFileId.endsWith("/values.yaml") ||
      selectedFileId.endsWith(".values.yaml")
    );
  }, [selectedFileId, valuesFileNames]);

  // Derived values
  const selectedFile = files.find((f) => f.id === selectedFileId) || null;
  const currentContent =
    selectedFileId && selectedFileId in editedFiles
      ? editedFiles[selectedFileId]
      : selectedFile?.content || "";
  const editedFileIds = new Set(Object.keys(editedFiles));
  const hasCurrentFileChanges = selectedFileId
    ? selectedFileId in editedFiles
    : false;

  // Handlers
  const handleContentChange = (content: string) => {
    if (selectedFileId) {
      setEditedFiles((prev) => ({ ...prev, [selectedFileId]: content }));
    }
  };

  const handleResetCurrentFile = () => {
    if (selectedFileId && selectedFileId in editedFiles) {
      setEditedFiles((prev) => {
        const newEdited = { ...prev };
        delete newEdited[selectedFileId];
        return newEdited;
      });
    }
  };

  const handleClearAllEdits = () => {
    setEditedFiles({});
  };

  // Loading state
  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="h-8 w-8 animate-spin text-gray-400" />
        <span className="ml-3 text-sm text-gray-500">
          Loading configuration files...
        </span>
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <Alert
        type="error"
        title="Failed to load configuration"
        message={error}
        className="my-6"
      />
    );
  }

  // Empty state
  if (files.length === 0) {
    return (
      <div className="py-8 text-center text-gray-500">
        No configuration files found for this application.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Read-only banner */}
      {!canWrite && (
        <div className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-3">
          <p className="text-sm text-blue-800">
            You have read-only access to this configuration.
          </p>
        </div>
      )}

      {/* PR Preview (indicator bar + modal + submission) */}
      <PullRequestPreview
        editedFiles={editedFiles}
        allFiles={files}
        appConfig={{
          directory_path: directoryPath,
          app_file_path: appFilePath,
        }}
        appName={app_name}
        canWrite={canWrite}
        onSuccess={handleClearAllEdits}
        onDiscard={handleClearAllEdits}
        onSubmit={async (title, description, prFiles) => {
          // Call updateAppFile for each changed file. The API creates a PR
          // for each call; return the result from the last one.
          let lastResult: { pr_number: number; pr_url: string } | null = null;
          for (const prFile of prFiles) {
            const result = await updateAppFile({
              provider,
              cluster,
              project_id,
              app_name,
              file: prFile.file_path,
              content: prFile.content,
              title: title || `Update ${app_name} configuration`,
              auto_merge: false,
            });
            lastResult = {
              pr_number: result.data.pr_number,
              pr_url: result.data.pr_url,
            };
          }
          // At least one file is always present when onSubmit is called
          return lastResult!;
        }}
      />

      {/* File list and editor */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <FileList
          files={files}
          selectedFileId={selectedFileId}
          editedFileIds={editedFileIds}
          appFilePathExists={Boolean(appFilePath)}
          onSelectFile={setSelectedFileId}
        />

        <div className="lg:col-span-2 space-y-4">
          {/* Toggle between form and code editor when a Helm chart schema is available */}
          {helmChartSchema && isValuesFile && (
            <div className="flex items-center justify-between border-b border-gray-200 pb-3">
              <div className="flex items-center gap-2">
                <svg
                  className="h-5 w-5 text-blue-600"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                  />
                </svg>
                <span className="text-sm font-medium text-gray-700">
                  Helm Chart Configuration
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-gray-500">View:</span>
                <button
                  type="button"
                  onClick={() => setShowFormEditor(false)}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${
                    !showFormEditor
                      ? "bg-blue-100 text-blue-700"
                      : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                  }`}
                >
                  Code
                </button>
                <button
                  type="button"
                  onClick={() => setShowFormEditor(true)}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${
                    showFormEditor
                      ? "bg-blue-100 text-blue-700"
                      : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                  }`}
                >
                  Form
                </button>
              </div>
            </div>
          )}

          {/* Conditional rendering: Form Editor or Code Editor */}
          {helmChartSchema && isValuesFile && showFormEditor ? (
            <ValuesFormEditor
              content={currentContent}
              onChange={handleContentChange}
              hasChanges={hasCurrentFileChanges}
              schema={helmChartSchema}
              readOnly={!canWrite}
            />
          ) : (
            <CodeEditor
              selectedFile={selectedFile}
              currentContent={currentContent}
              hasChanges={hasCurrentFileChanges}
              onContentChange={handleContentChange}
              onReset={handleResetCurrentFile}
              readOnly={!canWrite}
            />
          )}
        </div>
      </div>

      {/* Directory Info */}
      {directoryPath && (
        <div className="rounded-lg border border-gray-200 bg-gray-50 p-4">
          <p className="text-xs text-gray-600">
            <span className="font-medium">Repository path:</span>{" "}
            {directoryPath}
          </p>
        </div>
      )}
    </div>
  );
}
