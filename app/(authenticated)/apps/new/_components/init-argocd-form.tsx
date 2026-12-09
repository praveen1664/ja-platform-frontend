"use client";

import { useState, useMemo } from "react";
import Ajv from "ajv";
import { Loader2, ExternalLink, FolderPlus } from "lucide-react";
import { Input } from "@/components/ui/forms/input";
import { Select } from "@/components/ui/forms/select";
import { MultiSelect } from "@/components/ui/forms/multi-select";
import { Alert } from "@/components/ui/feedback/alert";
import { createArgoCDProject } from "../actions";
import type { Project } from "@/lib/types";

interface CreateArgoCDFormProps {
  projects: Project[];
  providerClusters: Record<string, string[]>;
  schema: Record<string, unknown>;
}

export function CreateArgoCDForm({ projects, providerClusters, schema }: CreateArgoCDFormProps) {
  // Compile the JSON Schema validator once
  const validate = useMemo(() => {
    const ajv = new Ajv({ allErrors: true, strict: false });
    return ajv.compile(schema);
  }, [schema]);

  // Build flat list of "provider_cluster" options from the API-provided mapping
  const providerClusterOptions = useMemo(
    () =>
      Object.entries(providerClusters)
        .flatMap(([provider, clusters]) =>
          clusters.map((cluster) => ({
            value: `${provider}_${cluster}`,
            label: `${provider.toUpperCase()} / ${cluster}`,
          }))
        )
        .sort((a, b) => a.label.localeCompare(b.label)),
    [providerClusters]
  );

  const projectOptions = useMemo(
    () =>
      projects
        .map((p) => ({ value: p.id, label: p.name }))
        .sort((a, b) => a.label.localeCompare(b.label)),
    [projects]
  );

  const [selectedPairs, setSelectedPairs] = useState<string[]>([]);
  const [selectedProject, setSelectedProject] = useState("");
  const [app, setApp] = useState("");
  const [projectCode, setProjectCode] = useState("");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitResult, setSubmitResult] = useState<{
    pr_number: number;
    pr_url: string;
    files_created: string[];
  } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    setSubmitResult(null);

    const input = {
      provider_clusters: selectedPairs,
      project: selectedProject,
      app,
      project_code: projectCode,
    };

    // Validate against JSON Schema from API
    const valid = validate(input);
    if (!valid && validate.errors) {
      const firstError = validate.errors[0];
      const path = firstError.instancePath
        ? firstError.instancePath.slice(1).replace(/\//g, ".")
        : firstError.params && "missingProperty" in firstError.params
          ? firstError.params.missingProperty
          : "";
      setSubmitError(`${path}: ${firstError.message}`);
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await createArgoCDProject(input);
      setSubmitResult({
        pr_number: response.data.pr_number,
        pr_url: response.data.pr_url,
        files_created: response.data.files_created,
      });
      // Reset form on success
      setSelectedPairs([]);
      setSelectedProject("");
      setApp("");
      setProjectCode("");
    } catch (error) {
      setSubmitError(
        error instanceof Error ? error.message : "Failed to create project"
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-8">
        <div className="flex items-center gap-3 mb-2">
          <FolderPlus className="h-6 w-6 text-gray-700" />
          <h1 className="text-2xl font-bold text-gray-900">
            Create ArgoCD Project
          </h1>
        </div>
        <p className="text-sm text-gray-500">
          Creates bkiloplate ArgoCD files (AppProject, ApplicationSet,
          Namespace, Artifactory Secret) and opens a pull request.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        onKeyDown={(e) => {
          if (e.key === "Enter" && e.target instanceof HTMLInputElement) {
            e.preventDefault();
          }
        }}
        className="space-y-6"
      >
        <MultiSelect
          values={selectedPairs}
          onChange={setSelectedPairs}
          options={providerClusterOptions}
          label="Provider / Clusters"
          placeholder="Select provider and clusters..."
        />

        <Select
          value={selectedProject}
          onChange={setSelectedProject}
          options={projectOptions}
          label="Project"
          placeholder="Select project..."
        />

        <Input
          id="app"
          label="App Name"
          placeholder="e.g. gasolina, yokai"
          value={app}
          onChange={(e) => setApp(e.target.value)}
          required
        />

        <Input
          id="project_code"
          label="Project Code"
          placeholder="e.g. JATPROJ111"
          value={projectCode}
          onChange={(e) => setProjectCode(e.target.value)}
          required
        />

        <button
          type="submit"
          disabled={isSubmitting || selectedPairs.length === 0 || !selectedProject || !app || !projectCode}
          className="w-full rounded-md bg-gray-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-gray-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
        >
          {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
          {isSubmitting ? "Creating PR..." : "Create Project"}
        </button>
      </form>

      {submitError && (
        <Alert
          type="error"
          title="Failed to create project"
          message={submitError}
          className="mt-6"
        />
      )}

      {submitResult && (
        <div className="mt-6 space-y-4">
          <Alert
            type="success"
            title="Pull request created"
            message={`PR #${submitResult.pr_number} with ${submitResult.files_created.length} files`}
            action={
              <a
                href={submitResult.pr_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-sm font-medium text-green-700 underline hover:text-green-900"
              >
                Open PR on GitHub <ExternalLink className="h-3 w-3" />
              </a>
            }
          />

          {submitResult.files_created.length > 0 && (
            <div className="rounded-lg border border-gray-200 bg-gray-50 p-4">
              <h3 className="text-sm font-medium text-gray-700 mb-3">
                Files created
              </h3>
              <ul className="space-y-1">
                {submitResult.files_created.map((file) => (
                  <li
                    key={file}
                    className="text-xs font-mono text-gray-600 bg-white rounded px-2 py-1 border border-gray-100"
                  >
                    {file}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
