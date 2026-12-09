"use client";

import { useState, useEffect, useMemo } from "react";
import { Eye, X } from "lucide-react";
import { createPullRequest } from "../actions";
import {
  ProjectSchemaParser,
  SchemaDefinition,
} from "@/lib/schema/project-schema-parser";
import { SchemaAwareYAMLParser } from "@/lib/schema/schema-aware-yaml-parser";
import { SchemaAwareYAMLSerializer } from "@/lib/schema/schema-aware-yaml-serializer";
import { SchemaSectionEditor } from "@/lib/schema/schema-driven-ui";
import { isConfigEditable } from "@/lib/schema/round-trip-safety";
import { Alert, PreviewChangesModal } from "@/components/ui";
import type { FileChange } from "@/components/ui";

/**
 * Type representing dynamic data values driven by JSON schema.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type SchemaValue = any;

interface ProjectEditorCoordinatorProps {
  projectId: string;
  projectName: string;
  filePath: string;
  fileContent: string;
  schema: SchemaDefinition;
}

export function ProjectEditorCoordinator({
  projectId,
  projectName,
  filePath,
  fileContent,
  schema,
}: ProjectEditorCoordinatorProps) {
  // Initialize schema parser with the schema from the API
  const schemaParser = useMemo(() => {
    return new ProjectSchemaParser(schema);
  }, [schema]);

  // Get all top-level sections from schema dynamically
  const schemaSections = useMemo(() => {
    return schemaParser.getTopLevelSections();
  }, [schemaParser]);

  // Round-trip safety: if loading and re-serializing the file isn't lossless,
  // the parser drops content it can't model (comments, irregular indentation,
  // see JA-2926 follow-ups). Editing such a file would create a PR that
  // deletes that content, so we fall back to read-only instead of risking it.
  const editable = useMemo(() => {
    return isConfigEditable(schemaParser, fileContent);
  }, [schemaParser, fileContent]);

  // Parse all sections dynamically from YAML
  const parsedSections = useMemo(() => {
    const parser = new SchemaAwareYAMLParser(schemaParser, fileContent);
    const sections: Record<string, SchemaValue> = {};

    schemaSections.forEach(sectionName => {
      sections[sectionName] = parser.parseSection(sectionName);
    });

    return sections;
  }, [schemaParser, fileContent, schemaSections]);

  const [currentYaml, setCurrentYaml] = useState(fileContent);
  const [showPreview, setShowPreview] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = useState<{
    prNumber: number;
    prUrl: string;
  } | null>(null);

  // Dynamic section state
  const [sections, setSections] = useState<Record<string, SchemaValue>>(parsedSections);

  // Update parsed sections when fileContent changes
  useEffect(() => {
    const parser = new SchemaAwareYAMLParser(schemaParser, fileContent);
    const newSections: Record<string, SchemaValue> = {};

    schemaSections.forEach(sectionName => {
      newSections[sectionName] = parser.parseSection(sectionName);
    });

    setSections(newSections);
    setCurrentYaml(fileContent);
  }, [fileContent, schemaParser, schemaSections]);

  // Serialize all sections back to YAML when any section changes
  useEffect(() => {
    let yaml = fileContent;

    schemaSections.forEach(sectionName => {
      const serializer = new SchemaAwareYAMLSerializer(schemaParser, yaml);
      const sectionData = sections[sectionName];

      if (sectionData !== undefined && sectionData !== null) {
        yaml = serializer.serializeSection(sectionName, sectionData);
      }
    });

    setCurrentYaml(yaml);
  }, [sections, fileContent, schemaParser, schemaSections]);

  // Only surface changes (and allow saving) when the file is safe to round-trip.
  const hasChanges = editable && currentYaml !== fileContent;

  // Reset state to original content
  const resetToOriginal = () => {
    const parser = new SchemaAwareYAMLParser(schemaParser, fileContent);
    const newSections: Record<string, SchemaValue> = {};

    schemaSections.forEach(sectionName => {
      newSections[sectionName] = parser.parseSection(sectionName);
    });

    setSections(newSections);
    setCurrentYaml(fileContent);
  };

  const handleShowPreview = () => {
    if (!hasChanges) return;
    setShowPreview(true);
  };

  const handleCancel = () => {
    resetToOriginal();
    setShowPreview(false);
    setSubmitError(null);
  };

  const handleConfirmAndCreatePR = async (title: string, description: string) => {
    if (!hasChanges) return;

    setIsSubmitting(true);
    setSubmitError(null);

    try {
      const response = await createPullRequest(projectId, {
        file_path: filePath,
        content: currentYaml,
        title,
        description,
      });

      setSubmitSuccess({
        prNumber: response.data.pr_number,
        prUrl: response.data.pr_url,
      });
      setShowPreview(false);
      resetToOriginal();
    } catch (error) {
      setSubmitError(
        error instanceof Error ? error.message : "Failed to create pull request"
      );
    } finally {
      setIsSubmitting(false);
    }
  };


  // Get section title from schema (fully schema-driven)
  const getSectionTitle = (sectionName: string): string => {
    return schemaParser.getSectionTitle(sectionName);
  };

  // Get section color from schema (fully schema-driven)
  const getSectionColor = (sectionName: string): string => {
    return schemaParser.getSectionColor(sectionName);
  };

  // Update a specific section
  const updateSection = (sectionName: string, data: SchemaValue) => {
    setSections({
      ...sections,
      [sectionName]: data,
    });
  };


  // Build files array for the PreviewChangesModal
  const changedFiles: FileChange[] = hasChanges
    ? [
        {
          id: filePath,
          path: filePath,
          originalContent: fileContent,
          modifiedContent: currentYaml,
        },
      ]
    : [];

  return (
    <div>
      {/* Preview Changes Modal */}
      <PreviewChangesModal
        isOpen={showPreview}
        files={changedFiles}
        defaultTitle={`Update configuration for ${projectName}`}
        defaultDescription="Updated project configurations"
        onClose={() => setShowPreview(false)}
        onConfirm={handleConfirmAndCreatePR}
        onDiscard={handleCancel}
        isSubmitting={isSubmitting}
        error={submitError}
      />

      {/* Read-only guard: file can't be round-tripped without dropping content */}
      {!editable && (
        <Alert
          type="warning"
          title="Read-only: this configuration can't be edited safely yet"
          className="mb-6"
          message="Parts of this file (e.g. comments or unusual indentation) aren't preserved by the editor yet, so saving would delete them. Editing is disabled to protect the config. Edit it directly in the repository for now. Tracked in JA-2926."
        />
      )}

      {/* Global change indicator */}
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
              onClick={handleCancel}
              className="flex items-center gap-1 px-3 py-1.5 text-sm text-red-700 bg-white hover:bg-red-50 border border-red-200 rounded transition-colors shadow-sm"
            >
              <X className="h-3.5 w-3.5" />
              Discard Changes
            </button>
          </div>
        </div>
      )}

      {submitSuccess && (
        <Alert
          type="success"
          title={`PR #${submitSuccess.prNumber} created successfully`}
          className="mb-6"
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

      {/* Dynamically render all schema sections */}
      {schemaSections.map(sectionName => {
        const sectionSchema = schemaParser.getSectionSchema(sectionName);
        if (!sectionSchema) return null;

        return (
          <div key={sectionName} className="mb-6">
            <SchemaSectionEditor
              sectionName={sectionName}
              sectionTitle={getSectionTitle(sectionName)}
              sectionSchema={sectionSchema}
              data={sections[sectionName]}
              onChange={(data) => updateSection(sectionName, data)}
              schemaParser={schemaParser}
              color={getSectionColor(sectionName)}
            />
          </div>
        );
      })}
    </div>
  );
}
