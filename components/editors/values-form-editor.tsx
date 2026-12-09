"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import * as yaml from "js-yaml";
import { Input, Textarea, Alert } from "@/components/ui";
import { resolveSchemaRefs, patchYamlValue } from "@/lib/utils/yaml-patch";

interface ValuesFormEditorProps {
  /** Current values.yaml content */
  content: string;
  /** Callback when values change */
  onChange: (newContent: string) => void;
  /** Whether there are unsaved changes */
  hasChanges?: boolean;
  /** JSON Schema to drive the form fields */
  schema: Record<string, unknown>;
  /** Whether the editor is read-only */
  readOnly?: boolean;
}

/**
 * Form editor for Helm chart values
 * Renders form fields based on JSON Schema
 */
export function ValuesFormEditor({
  content,
  onChange,
  schema,
  readOnly,
}: ValuesFormEditorProps) {
  // Resolve $ref pointers once
  const resolvedSchema = useMemo(() => resolveSchemaRefs(schema), [schema]);
  const [expandedSections, setExpandedSections] = useState<Set<string>>(
    new Set()
  );

  // Keep a ref to the current raw YAML content for in-place edits
  const contentRef = React.useRef(content);
  useEffect(() => { contentRef.current = content; }, [content]);

  // Parse YAML content into object (derived, not state)
  const { values, parseError } = useMemo(() => {
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const parsed = yaml.load(content) as Record<string, any>;
      return { values: parsed || {}, parseError: null as string | null };
    } catch (error) {
      console.error("[ValuesFormEditor] Failed to parse YAML:", error);
      return { values: {} as Record<string, unknown>, parseError: error instanceof Error ? error.message : "Failed to parse YAML" };
    }
  }, [content]);

  /**
   * Update a scalar value in the YAML string in-place, preserving comments and ordering.
   * Finds the key at the correct nesting depth and replaces only its value.
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const handleFieldChange = useCallback((path: string[], value: any) => {
    // Patch the raw YAML string in-place — values will re-derive from new content
    const rawYaml = contentRef.current;
    const patched = patchYamlValue(rawYaml, path, value);
    onChange(patched);
  }, [onChange]);

  // Get value at path
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const getValueAtPath = (path: string[]): any => {
    let current = values;
    for (const key of path) {
      if (current && typeof current === 'object') {
        current = current[key];
      } else {
        return undefined;
      }
    }
    return current;
  };

  // Toggle section expansion
  const toggleSection = (sectionKey: string) => {
    const newExpanded = new Set(expandedSections);
    if (newExpanded.has(sectionKey)) {
      newExpanded.delete(sectionKey);
    } else {
      newExpanded.add(sectionKey);
    }
    setExpandedSections(newExpanded);
  };

  // Render input field based on schema
  const renderField = (
    fieldKey: string,
    path: string[],
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    schema: any
  ): React.ReactElement | null => {
    const value = getValueAtPath(path);
    const fieldId = path.join('.');
    const title = schema.title || fieldKey;
    const description = schema.description;

    // Skip complex objects and arrays for now (render in sections)
    if ((schema.type === 'object' || schema.properties) && !schema.additionalProperties) {
      return null;
    }

    if (schema.type === 'array') {
      return null; // TODO: Handle arrays
    }

    // Boolean field
    if (schema.type === 'boolean') {
      return (
        <div key={fieldId} className="flex items-center gap-3">
          <input
            type="checkbox"
            id={fieldId}
            checked={Boolean(value)}
            onChange={(e) => handleFieldChange(path, e.target.checked)}
            disabled={readOnly}
            className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500 disabled:opacity-60"
          />
          <div>
            <label htmlFor={fieldId} className="text-sm font-medium text-gray-700">
              {title}
            </label>
            {description && (
              <p className="text-xs text-gray-500">{description}</p>
            )}
          </div>
        </div>
      );
    }

    // Number field
    if (schema.type === 'integer' || schema.type === 'number') {
      return (
        <div key={fieldId}>
          <label htmlFor={fieldId} className="block text-sm font-medium text-gray-700 mb-1">
            {title}
          </label>
          <Input
            type="number"
            id={fieldId}
            value={value !== undefined ? String(value) : ''}
            onChange={(e) => {
              const num = e.target.value ? Number(e.target.value) : undefined;
              handleFieldChange(path, num);
            }}
            min={schema.minimum}
            max={schema.maximum}
            disabled={readOnly}
          />
          {description && (
            <p className="mt-1 text-xs text-gray-500">{description}</p>
          )}
        </div>
      );
    }

    // Enum field (select)
    if (schema.enum && Array.isArray(schema.enum)) {
      return (
        <div key={fieldId}>
          <label htmlFor={fieldId} className="block text-sm font-medium text-gray-700 mb-1">
            {title}
          </label>
          <select
            id={fieldId}
            value={value || ''}
            onChange={(e) => handleFieldChange(path, e.target.value || undefined)}
            disabled={readOnly}
            className="block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm disabled:opacity-60 disabled:pointer-events-none"
          >
            <option value="">Select...</option>
            {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
            {schema.enum.map((option: any) => (
              <option key={String(option)} value={String(option)}>
                {String(option)}
              </option>
            ))}
          </select>
          {description && (
            <p className="mt-1 text-xs text-gray-500">{description}</p>
          )}
        </div>
      );
    }

    // String field (multiline for long text)
    const isLongText = schema.maxLength && schema.maxLength > 100;
    if (schema.type === 'string') {
      if (isLongText) {
        return (
          <div key={fieldId}>
            <label htmlFor={fieldId} className="block text-sm font-medium text-gray-700 mb-1">
              {title}
            </label>
            <Textarea
              id={fieldId}
              value={value || ''}
              onChange={(e) => handleFieldChange(path, e.target.value || undefined)}
              rows={3}
              disabled={readOnly}
            />
            {description && (
              <p className="mt-1 text-xs text-gray-500">{description}</p>
            )}
          </div>
        );
      }

      return (
        <div key={fieldId}>
          <label htmlFor={fieldId} className="block text-sm font-medium text-gray-700 mb-1">
            {title}
          </label>
          <Input
            type="text"
            id={fieldId}
            value={value || ''}
            onChange={(e) => handleFieldChange(path, e.target.value || undefined)}
            maxLength={schema.maxLength}
            pattern={schema.pattern}
            disabled={readOnly}
          />
          {description && (
            <p className="mt-1 text-xs text-gray-500">{description}</p>
          )}
        </div>
      );
    }

    return null;
  };

  // Render section of nested fields
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const renderSection = (sectionKey: string, sectionSchema: any): React.ReactElement => {
    const isExpanded = expandedSections.has(sectionKey);
    const sectionTitle = sectionSchema.title || sectionKey;
    const sectionDescription = sectionSchema.description;
    const properties = sectionSchema.properties || {};

    return (
      <div key={sectionKey} className="border border-gray-200 rounded-lg overflow-hidden">
        {/* Section Header */}
        <button
          type="button"
          onClick={() => toggleSection(sectionKey)}
          className="w-full flex items-center justify-between bg-gray-50 px-4 py-3 text-left hover:bg-gray-100"
        >
          <div>
            <h3 className="text-sm font-semibold text-gray-900">{sectionTitle}</h3>
            {sectionDescription && (
              <p className="text-xs text-gray-500 mt-0.5">{sectionDescription}</p>
            )}
          </div>
          <svg
            className={`h-5 w-5 text-gray-500 transition-transform ${
              isExpanded ? 'rotate-180' : ''
            }`}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M19 9l-7 7-7-7"
            />
          </svg>
        </button>

        {/* Section Content */}
        {isExpanded && (
          <div className="p-4 space-y-4 bg-white">
            {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
            {Object.entries(properties).map(([fieldKey, fieldSchema]: [string, any]) => {
              const fieldPath = [...sectionKey.split('.'), fieldKey];

              // Render nested section
              if (fieldSchema.properties) {
                return renderSection(`${sectionKey}.${fieldKey}`, fieldSchema);
              }

              // Render simple field
              return renderField(fieldKey, fieldPath, fieldSchema);
            })}
          </div>
        )}
      </div>
    );
  };

  if (parseError) {
    return (
      <Alert
        type="error"
        title="YAML Parse Error"
        message={`Failed to parse values.yaml: ${parseError}. Please use the code editor to fix syntax errors.`}
      />
    );
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const schemaProperties = (resolvedSchema as any).properties || {};

  return (
    <div className="space-y-4">
      {/* Top-level simple fields */}
      <div className="border border-gray-200 rounded-lg p-4 space-y-4 bg-white">
        <h3 className="text-sm font-semibold text-gray-900 mb-3">Basic Settings</h3>
        {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
        {Object.entries(schemaProperties).map(([key, schema]: [string, any]) => {
          // Skip complex objects (render as sections)
          if (schema.properties) {
            return null;
          }

          return renderField(key, [key], schema);
        })}
      </div>

      {/* Object sections */}
      {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
      {Object.entries(schemaProperties).map(([key, schema]: [string, any]) => {
        if (schema.properties) {
          return renderSection(key, schema);
        }
        return null;
      })}
    </div>
  );
}
