"use client";

import { useState } from "react";
import { Plus, Trash2, ChevronDown, ChevronRight, Edit2, X } from "lucide-react";
import { ProjectSchemaParser, ResolvedProperty } from "./project-schema-parser";

/**
 * Schema-driven UI component generator
 * Automatically creates form fields based on JSON schema
 */

/**
 * Type representing dynamic data values driven by JSON schema.
 * Uses `any` because the actual type is determined at runtime by the schema,
 * and can be primitives, objects, arrays, or nested combinations thereof.
 * This is intentional for schema-driven architecture.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type SchemaValue = any;

interface SchemaFieldEditorProps {
  fieldName: string;
  fieldSchema: ResolvedProperty;
  value: SchemaValue;
  onChange: (value: SchemaValue) => void;
  schemaParser: ProjectSchemaParser;
  required?: boolean;
}

/**
 * Generic field editor that renders the appropriate component based on schema
 */
export function SchemaFieldEditor({
  fieldName,
  fieldSchema,
  value,
  onChange,
  schemaParser,
  required = false,
}: SchemaFieldEditorProps) {
  const metadata = schemaParser.getFieldMetadata(fieldSchema);

  if (metadata.type === 'array-of-objects') {
    return (
      <ObjectArrayEditor
        label={fieldName}
        value={value?.value || value || []}
        onChange={(newValue) => onChange({ ...value, value: newValue, _meta: { ...value?._meta, modified: true } })}
        itemSchema={fieldSchema.items!}
        schemaParser={schemaParser}
        description={metadata.description}
      />
    );
  }

  if (metadata.type === 'array-of-enums') {
    return (
      <EnumArrayEditor
        label={fieldName}
        value={value?.value || value || []}
        onChange={(newValue) => onChange({ ...value, value: newValue, _meta: { ...value?._meta, modified: true } })}
        options={metadata.enum || []}
        description={metadata.description}
      />
    );
  }

  if (metadata.type === 'array') {
    return (
      <SimpleArrayEditor
        label={fieldName}
        value={value?.value || value || []}
        onChange={(newValue) => onChange({ ...value, value: newValue, _meta: { ...value?._meta, modified: true } })}
        description={metadata.description}
      />
    );
  }

  if (metadata.type === 'enum') {
    return (
      <EnumEditor
        label={fieldName}
        value={value?.value || value || ''}
        onChange={(newValue) => onChange({ ...value, value: newValue, _meta: { ...value?._meta, modified: true } })}
        options={metadata.enum || []}
        description={metadata.description}
        required={required}
      />
    );
  }

  if (metadata.type === 'boolean') {
    return (
      <BooleanEditor
        label={fieldName}
        value={value?.value !== undefined ? value.value : value}
        onChange={(newValue) => onChange({ ...value, value: newValue, _meta: { ...value?._meta, modified: true } })}
        description={metadata.description}
      />
    );
  }

  if (metadata.type === 'integer' || metadata.type === 'number') {
    return (
      <NumberEditor
        label={fieldName}
        value={value?.value !== undefined ? value.value : value}
        onChange={(newValue) => onChange({ ...value, value: newValue, _meta: { ...value?._meta, modified: true } })}
        description={metadata.description}
        minimum={metadata.minimum}
        maximum={metadata.maximum}
        required={required}
      />
    );
  }

  if (metadata.type === 'string') {
    return (
      <StringEditor
        label={fieldName}
        value={value?.value || value || ''}
        onChange={(newValue) => onChange({ ...value, value: newValue, _meta: { ...value?._meta, modified: true } })}
        description={metadata.description}
        required={required}
      />
    );
  }

  if (metadata.type === 'object') {
    return (
      <ObjectEditor
        label={fieldName}
        value={value}
        onChange={onChange}
        fieldSchema={fieldSchema}
        schemaParser={schemaParser}
        description={metadata.description}
        required={required}
      />
    );
  }

  return null;
}

/**
 * Editor for arrays of objects
 */
function ObjectArrayEditor({
  label,
  value,
  onChange,
  itemSchema,
  schemaParser,
  description,
}: {
  label: string;
  value: SchemaValue[];
  onChange: (value: SchemaValue[]) => void;
  itemSchema: ResolvedProperty;
  schemaParser: ProjectSchemaParser;
  description?: string;
}) {
  const properties = itemSchema.properties || {};
  const propertyNames = Object.keys(properties);
  const requiredProps = itemSchema.required || [];

  const addItem = () => {
    const newItem: SchemaValue = { _meta: { modified: true } };
    propertyNames.forEach(propName => {
      const propSchema = properties[propName];
      // Set defaults based on type
      if (propSchema.type === 'boolean') {
        newItem[propName] = false;
      } else if (propSchema.type === 'integer' || propSchema.type === 'number') {
        newItem[propName] = propSchema.minimum || 0;
      } else if (propSchema.type === 'array') {
        newItem[propName] = [];
      } else if (propSchema.enum && propSchema.enum.length > 0) {
        newItem[propName] = propSchema.enum[0];
      } else {
        newItem[propName] = '';
      }
    });
    onChange([...value, newItem]);
  };

  const removeItem = (index: number) => {
    onChange(value.filter((_, i) => i !== index));
  };

  const updateItem = (index: number, propName: string, propValue: SchemaValue) => {
    const newValue = [...value];
    newValue[index] = {
      ...newValue[index],
      [propName]: propValue,
      _meta: { ...newValue[index]._meta, modified: true },
    };
    onChange(newValue);
  };

  return (
    <div className="mb-4">
      <div className="flex items-center justify-between mb-2">
        <label className="block text-xs font-medium text-gray-700">
          {formatLabel(label)}
          {description && <span className="ml-1 text-gray-500 font-normal">({description})</span>}
        </label>
        <button
          onClick={addItem}
          className="flex items-center gap-1 px-2 py-1 text-xs text-blue-700 hover:bg-blue-50 rounded"
        >
          <Plus className="h-3 w-3" />
          Add
        </button>
      </div>
      <div className="space-y-2">
        {value.map((item, idx) => (
          <div key={idx} className="p-3 bg-gray-50 rounded border border-gray-200">
            <div className="flex items-start justify-between mb-2">
              <span className="text-xs font-medium text-gray-600">Item {idx + 1}</span>
              <button
                onClick={() => removeItem(idx)}
                className="p-1 text-red-600 hover:bg-red-50 rounded"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {propertyNames.map(propName => {
                const propSchema = properties[propName];
                const isRequired = requiredProps.includes(propName);
                return (
                  <div key={propName} className={propSchema.type === 'array' ? 'col-span-2' : ''}>
                    <ObjectArrayItemField
                      propName={propName}
                      propSchema={propSchema}
                      value={item[propName]}
                      onChange={(newVal) => updateItem(idx, propName, newVal)}
                      required={isRequired}
                      schemaParser={schemaParser}
                    />
                  </div>
                );
              })}
            </div>
          </div>
        ))}
        {value.length === 0 && (
          <p className="text-xs text-gray-500 italic">No items</p>
        )}
      </div>
    </div>
  );
}

/**
 * Field editor for items within an object array
 */
function ObjectArrayItemField({
  propName,
  propSchema,
  value,
  onChange,
  required,
  schemaParser,
}: {
  propName: string;
  propSchema: ResolvedProperty;
  value: SchemaValue;
  onChange: (value: SchemaValue) => void;
  required: boolean;
  schemaParser: ProjectSchemaParser;
}) {
  const metadata = schemaParser.getFieldMetadata(propSchema);

  // Handle enum type
  if (metadata.type === 'enum') {
    return (
      <div>
        <label className="block text-xs text-gray-700 mb-1">
          {formatLabel(propName)}{required && ' *'}
        </label>
        <select
          value={value || ''}
          onChange={(e) => onChange(e.target.value)}
          className="w-full px-2 py-1.5 text-xs border border-gray-300 rounded"
        >
          <option value="">Select...</option>
          {metadata.enum?.map(opt => (
            <option key={opt} value={opt}>{opt}</option>
          ))}
        </select>
      </div>
    );
  }

  // Handle boolean type
  if (metadata.type === 'boolean') {
    return (
      <label className="flex items-center gap-2 text-xs text-gray-700 pt-4">
        <input
          type="checkbox"
          checked={value || false}
          onChange={(e) => onChange(e.target.checked)}
          className="rounded"
        />
        {formatLabel(propName)}
      </label>
    );
  }

  // Handle integer/number type
  if (metadata.type === 'integer' || metadata.type === 'number') {
    return (
      <div>
        <label className="block text-xs text-gray-700 mb-1">
          {formatLabel(propName)}{required && ' *'}
        </label>
        <input
          type="number"
          value={value ?? ''}
          onChange={(e) => onChange(e.target.value ? parseInt(e.target.value, 10) : null)}
          min={metadata.minimum}
          max={metadata.maximum}
          className="w-full px-2 py-1.5 text-xs border border-gray-300 rounded"
        />
      </div>
    );
  }

  // Handle array type (simple string array)
  if (metadata.type === 'array' || metadata.type === 'array-of-enums') {
    return (
      <div>
        <label className="block text-xs text-gray-700 mb-1">
          {formatLabel(propName)}
          {metadata.description && <span className="text-gray-500 ml-1">({metadata.description})</span>}
        </label>
        <input
          type="text"
          value={Array.isArray(value) ? value.join(', ') : ''}
          onChange={(e) => {
            const arr = e.target.value.split(',').map(s => s.trim()).filter(Boolean);
            onChange(arr);
          }}
          placeholder="Comma-separated values"
          className="w-full px-2 py-1.5 text-xs border border-gray-300 rounded"
        />
      </div>
    );
  }

  // Default string input
  return (
    <div>
      <label className="block text-xs text-gray-700 mb-1">
        {formatLabel(propName)}{required && ' *'}
      </label>
      <input
        type="text"
        value={value || ''}
        onChange={(e) => onChange(e.target.value)}
        placeholder={propSchema.description || formatLabel(propName)}
        className="w-full px-2 py-1.5 text-xs border border-gray-300 rounded"
      />
    </div>
  );
}

/**
 * Editor for simple arrays (strings)
 */
function SimpleArrayEditor({
  label,
  value,
  onChange,
  description,
}: {
  label: string;
  value: string[];
  onChange: (value: string[]) => void;
  description?: string;
}) {
  const [newValue, setNewValue] = useState('');

  const addValue = () => {
    if (newValue.trim()) {
      onChange([...value, newValue.trim()]);
      setNewValue('');
    }
  };

  const removeValue = (index: number) => {
    onChange(value.filter((_, i) => i !== index));
  };

  const updateValue = (index: number, newVal: string) => {
    const updated = [...value];
    updated[index] = newVal;
    onChange(updated);
  };

  return (
    <div className="mb-4">
      <label className="block text-xs font-medium text-gray-700 mb-1">
        {formatLabel(label)}
        {description && <span className="ml-1 text-gray-500 font-normal">({description})</span>}
      </label>
      <div className="space-y-1">
        {value.map((val, idx) => (
          <div key={idx} className="flex items-center gap-1">
            <input
              type="text"
              value={val}
              onChange={(e) => updateValue(idx, e.target.value)}
              className="flex-1 px-2 py-1 text-xs border border-gray-300 rounded"
            />
            <button
              onClick={() => removeValue(idx)}
              className="p-1 text-red-600 hover:bg-red-50 rounded"
            >
              <Trash2 className="h-3 w-3" />
            </button>
          </div>
        ))}
        <div className="flex items-center gap-1">
          <input
            type="text"
            value={newValue}
            onChange={(e) => setNewValue(e.target.value)}
            onKeyPress={(e) => e.key === 'Enter' && addValue()}
            placeholder={`Add ${formatLabel(label)}`}
            className="flex-1 px-2 py-1 text-xs border border-gray-300 rounded"
          />
          <button
            onClick={addValue}
            className="p-1 text-blue-700 hover:bg-blue-50 rounded"
          >
            <Plus className="h-3 w-3" />
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * Editor for array of enum values
 */
function EnumArrayEditor({
  label,
  value,
  onChange,
  options,
  description,
}: {
  label: string;
  value: string[];
  onChange: (value: string[]) => void;
  options: string[];
  description?: string;
}) {
  const toggleOption = (option: string) => {
    if (value.includes(option)) {
      onChange(value.filter(v => v !== option));
    } else {
      onChange([...value, option]);
    }
  };

  return (
    <div className="mb-4">
      <label className="block text-xs font-medium text-gray-700 mb-2">
        {formatLabel(label)}
        {description && <span className="ml-1 text-gray-500 font-normal">({description})</span>}
      </label>
      <div className="flex flex-wrap gap-2">
        {options.map(option => (
          <label key={option} className="flex items-center gap-1 text-xs">
            <input
              type="checkbox"
              checked={value.includes(option)}
              onChange={() => toggleOption(option)}
              className="rounded"
            />
            {option}
          </label>
        ))}
      </div>
    </div>
  );
}

/**
 * Editor for enum fields
 */
function EnumEditor({
  label,
  value,
  onChange,
  options,
  description,
  required,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: string[];
  description?: string;
  required?: boolean;
}) {
  return (
    <div className="mb-4">
      <label className="block text-xs font-medium text-gray-700 mb-1">
        {formatLabel(label)}{required && ' *'}
        {description && <span className="ml-1 text-gray-500 font-normal">({description})</span>}
      </label>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full px-2 py-1.5 text-xs border border-gray-300 rounded"
      >
        {!required && <option value="">Select...</option>}
        {options.map(opt => (
          <option key={opt} value={opt}>{opt}</option>
        ))}
      </select>
    </div>
  );
}

/**
 * Editor for boolean fields
 */
function BooleanEditor({
  label,
  value,
  onChange,
  description,
}: {
  label: string;
  value: boolean | undefined;
  onChange: (value: boolean) => void;
  description?: string;
}) {
  return (
    <div className="mb-4">
      <label className="flex items-center gap-2 text-xs font-medium text-gray-700">
        <input
          type="checkbox"
          checked={value || false}
          onChange={(e) => onChange(e.target.checked)}
          className="rounded"
        />
        {formatLabel(label)}
        {description && <span className="ml-1 text-gray-500 font-normal">({description})</span>}
      </label>
    </div>
  );
}

/**
 * Editor for number/integer fields
 */
function NumberEditor({
  label,
  value,
  onChange,
  description,
  minimum,
  maximum,
  required,
}: {
  label: string;
  value: number | undefined;
  onChange: (value: number | null) => void;
  description?: string;
  minimum?: number;
  maximum?: number;
  required?: boolean;
}) {
  return (
    <div className="mb-4">
      <label className="block text-xs font-medium text-gray-700 mb-1">
        {formatLabel(label)}{required && ' *'}
        {description && <span className="ml-1 text-gray-500 font-normal">({description})</span>}
      </label>
      <input
        type="number"
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value ? parseInt(e.target.value, 10) : null)}
        min={minimum}
        max={maximum}
        className="w-full px-2 py-1.5 text-xs border border-gray-300 rounded"
      />
    </div>
  );
}

/**
 * Editor for string fields
 */
function StringEditor({
  label,
  value,
  onChange,
  description,
  required,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  description?: string;
  required?: boolean;
}) {
  return (
    <div className="mb-4">
      <label className="block text-xs font-medium text-gray-700 mb-1">
        {formatLabel(label)}{required && ' *'}
        {description && <span className="ml-1 text-gray-500 font-normal">({description})</span>}
      </label>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full px-2 py-1.5 text-xs border border-gray-300 rounded"
      />
    </div>
  );
}

/**
 * Editor for nested object fields
 */
function ObjectEditor({
  label,
  value,
  onChange,
  fieldSchema,
  schemaParser,
  description,
  required,
}: {
  label: string;
  value: SchemaValue;
  onChange: (value: SchemaValue) => void;
  fieldSchema: ResolvedProperty;
  schemaParser: ProjectSchemaParser;
  description?: string;
  required?: boolean;
}) {
  const [isExpanded, setIsExpanded] = useState(false);
  const properties = fieldSchema.properties || {};
  const propertyNames = Object.keys(properties);

  // Extract actual value from wrapper
  const actualValue = value?.value !== undefined ? value.value : value;
  const hasValue = actualValue && Object.keys(actualValue).some(k => k !== '_meta' && actualValue[k] !== undefined);

  const updateNestedField = (fieldName: string, fieldValue: SchemaValue) => {
    const newValue = {
      ...actualValue,
      [fieldName]: fieldValue,
    };
    onChange({
      _meta: { ...(value?._meta || {}), modified: true },
      value: newValue,
    });
  };

  if (propertyNames.length === 0) {
    return null; // No properties to edit
  }

  return (
    <div className="mb-4 border border-gray-200 rounded-lg">
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full flex items-center justify-between px-3 py-2 text-left hover:bg-gray-50"
      >
        <div className="flex items-center gap-2">
          {isExpanded ? (
            <ChevronDown className="h-4 w-4 text-gray-500" />
          ) : (
            <ChevronRight className="h-4 w-4 text-gray-500" />
          )}
          <span className="text-sm font-medium text-gray-900">
            {formatLabel(label)}{required && ' *'}
          </span>
          {description && <span className="text-xs text-gray-500">({description})</span>}
        </div>
        {hasValue && !isExpanded && (
          <span className="text-xs text-gray-500 italic">configured</span>
        )}
      </button>
      {isExpanded && (
        <div className="px-3 py-2 border-t border-gray-200 bg-gray-50 space-y-2">
          {propertyNames.map((propName) => {
            const propSchema = properties[propName];
            const propValue = actualValue?.[propName];

            return (
              <SchemaFieldEditor
                key={propName}
                fieldName={propName}
                fieldSchema={propSchema as ResolvedProperty}
                value={propValue}
                onChange={(newValue) => updateNestedField(propName, newValue)}
                schemaParser={schemaParser}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}

/**
 * Generic Section Editor - renders any schema-defined section
 */
interface SectionEditorProps {
  sectionName: string;
  sectionTitle: string;
  sectionSchema: ResolvedProperty;
  data: SchemaValue;
  onChange: (data: SchemaValue) => void;
  schemaParser: ProjectSchemaParser;
  color?: string;
}

export function SchemaSectionEditor({
  sectionName,
  sectionTitle,
  sectionSchema,
  data,
  onChange,
  schemaParser,
  color = 'gray',
}: SectionEditorProps) {
  const [isEditing, setIsEditing] = useState(false);
  // Main sections collapsed by default
  const [isExpanded, setIsExpanded] = useState(false);
  const [expandedFields, setExpandedFields] = useState<Set<string>>(new Set());

  // Check if this is a map-based section (uses additionalProperties with dynamic keys)
  const isMapSection = schemaParser.isMapSection(sectionName);
  const properties = sectionSchema.properties || {};
  const requiredProps = sectionSchema.required || [];

  const toggleFieldExpanded = (fieldName: string) => {
    const newExpanded = new Set(expandedFields);
    if (newExpanded.has(fieldName)) {
      newExpanded.delete(fieldName);
    } else {
      newExpanded.add(fieldName);
    }
    setExpandedFields(newExpanded);
  };

  const updateField = (fieldName: string, fieldValue: SchemaValue) => {
    onChange({
      ...data,
      [fieldName]: fieldValue,
      _meta: { ...data?._meta, modified: true },
    });
  };

  // Map section handlers
  const addMapEntry = () => {
    const keyName = prompt(`Enter ${sectionTitle.toLowerCase().replace(/s$/, '')} name:`);
    if (keyName && !data?.[keyName]) {
      onChange({
        ...data,
        [keyName]: { _meta: { modified: true } },
      });
      setExpandedFields(new Set([...expandedFields, keyName]));
    }
  };

  const deleteMapEntry = (keyName: string) => {
    if (confirm(`Delete "${keyName}"?`)) {
      const newData = { ...data };
      delete newData[keyName];
      onChange(newData);
    }
  };

  return (
    <div className={`bg-white rounded-lg border border-${color}-200 shadow-sm`}>
      <div className={`px-6 py-4 border-b border-${color}-200 bg-${color}-50`}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <button onClick={() => setIsExpanded(!isExpanded)} className="text-gray-600 hover:text-gray-900">
              {isExpanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
            </button>
            <h2 className="text-lg font-semibold text-gray-900">{sectionTitle}</h2>
          </div>
          {!isEditing ? (
            <button
              onClick={() => setIsEditing(true)}
              className={`flex items-center gap-1 px-3 py-1.5 text-sm text-${color}-700 hover:bg-${color}-100 rounded transition-colors`}
            >
              <Edit2 className="h-3.5 w-3.5" />
              Edit
            </button>
          ) : (
            <div className="flex items-center gap-2">
              {isMapSection && (
                <button
                  onClick={addMapEntry}
                  className={`flex items-center gap-1 px-3 py-1.5 text-sm text-${color}-700 hover:bg-${color}-100 rounded transition-colors`}
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add
                </button>
              )}
              <button
                onClick={() => setIsEditing(false)}
                className="text-gray-500 hover:text-gray-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      </div>

      {isExpanded && (
        <div className="px-6 py-4">
          {!isEditing ? (
            isMapSection ? (
              <MapSectionDisplay
                data={data}
                schema={sectionSchema}
                schemaParser={schemaParser}
                color={color}
              />
            ) : (
              <SectionDisplay
                data={data}
                schema={sectionSchema}
                schemaParser={schemaParser}
                color={color}
              />
            )
          ) : isMapSection ? (
            <div className="space-y-3">
              {Object.keys(data || {}).filter(k => k !== '_meta').map((keyName) => {
                const isFieldExpanded = expandedFields.has(keyName);
                const fieldValue = data[keyName];

                return (
                  <div key={keyName} className="border border-gray-200 rounded-lg overflow-hidden">
                    <div className="flex items-center justify-between px-4 py-3 bg-gray-50">
                      <div className="flex items-center gap-2 flex-1">
                        <button onClick={() => toggleFieldExpanded(keyName)} className="text-gray-600 hover:text-gray-900">
                          {isFieldExpanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                        </button>
                        <span className="font-medium text-gray-900">{keyName}</span>
                      </div>
                      <button
                        onClick={() => deleteMapEntry(keyName)}
                        className="flex items-center gap-1 px-2 py-1 text-xs text-red-700 hover:bg-red-50 rounded"
                      >
                        <Trash2 className="h-3 w-3" />
                        Delete
                      </button>
                    </div>
                    {isFieldExpanded && (
                      <div className="px-4 py-3 border-t border-gray-200">
                        {Object.entries(sectionSchema.properties || {}).map(([fieldName, fieldSchema]) => {
                          // Get the wrapped value (SchemaFieldEditor handles unwrapping internally)
                          const wrappedValue = fieldValue[fieldName];

                          return (
                            <SchemaFieldEditor
                              key={fieldName}
                              fieldName={fieldName}
                              fieldSchema={fieldSchema as ResolvedProperty}
                              value={wrappedValue}
                              onChange={(newValue) => updateField(keyName, {
                                ...fieldValue,
                                [fieldName]: newValue,  // newValue is already wrapped by SchemaFieldEditor
                                _meta: { ...(fieldValue?._meta || {}), modified: true }  // Mark the role entry as modified
                              })}
                              schemaParser={schemaParser}
                            />
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
              {(!data || Object.keys(data).filter(k => k !== '_meta').length === 0) && (
                <p className="text-sm text-gray-500">No items defined</p>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              {Object.entries(properties).map(([fieldName, fieldSchema]) => {
                const isFieldExpanded = expandedFields.has(fieldName);
                const fieldValue = data?.[fieldName];
                const hasFieldValue = fieldValue !== undefined && fieldValue !== null &&
                  (Array.isArray(fieldValue) ? fieldValue.length > 0 : fieldValue !== '');

                return (
                  <div key={fieldName} className="border border-gray-200 rounded-lg">
                    <button
                      onClick={() => toggleFieldExpanded(fieldName)}
                      className="w-full flex items-center justify-between px-4 py-2 text-left hover:bg-gray-50"
                    >
                      <div className="flex items-center gap-2">
                        {isFieldExpanded ? (
                          <ChevronDown className="h-4 w-4 text-gray-500" />
                        ) : (
                          <ChevronRight className="h-4 w-4 text-gray-500" />
                        )}
                        <span className="text-sm font-medium text-gray-900">
                          {formatLabel(fieldName)}
                          {requiredProps.includes(fieldName) && <span className="text-red-500 ml-1">*</span>}
                        </span>
                      </div>
                      {hasFieldValue && !isFieldExpanded && (
                        <span className="text-xs text-gray-500 italic">configured</span>
                      )}
                    </button>
                    {isFieldExpanded && (
                      <div className="px-4 py-3 border-t border-gray-200 bg-gray-50">
                        <SchemaFieldEditor
                          fieldName={fieldName}
                          fieldSchema={fieldSchema as ResolvedProperty}
                          value={data?.[fieldName]}
                          onChange={(newValue) => updateField(fieldName, newValue)}
                          schemaParser={schemaParser}
                          required={requiredProps.includes(fieldName)}
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * Display component for map-based sections (non-editing mode)
 * Each entry is collapsible, collapsed by default
 */
function MapSectionDisplay({
  data,
  schema,
  schemaParser,
  color,
}: {
  data: SchemaValue;
  schema: ResolvedProperty;
  schemaParser: ProjectSchemaParser;
  color: string;
}) {
  // Track which entries are expanded (all collapsed by default)
  const [expandedEntries, setExpandedEntries] = useState<Set<string>>(new Set());

  const toggleEntry = (keyName: string) => {
    const newExpanded = new Set(expandedEntries);
    if (newExpanded.has(keyName)) {
      newExpanded.delete(keyName);
    } else {
      newExpanded.add(keyName);
    }
    setExpandedEntries(newExpanded);
  };

  if (!data || Object.keys(data).filter(k => k !== '_meta').length === 0) {
    return <p className="text-sm text-gray-500">No items defined</p>;
  }

  const entries = Object.entries(data).filter(([k]) => k !== '_meta');

  // Count configured fields for each entry
  const getConfiguredFieldCount = (keyData: SchemaValue): number => {
    return Object.entries(schema.properties || {}).filter(([fieldName]) => {
      const fieldData = keyData[fieldName];
      if (fieldData === undefined || fieldData === null) return false;
      const value = fieldData?.value !== undefined ? fieldData.value : fieldData;
      return value !== undefined && value !== null && value !== '' && !(Array.isArray(value) && value.length === 0);
    }).length;
  };

  return (
    <div className="space-y-2">
      {entries.map(([keyName, keyData]: [string, SchemaValue]) => {
        const isExpanded = expandedEntries.has(keyName);
        const configuredCount = getConfiguredFieldCount(keyData);

        return (
          <div key={keyName} className="border border-gray-200 rounded-lg overflow-hidden">
            <button
              onClick={() => toggleEntry(keyName)}
              className="w-full flex items-center justify-between px-4 py-3 bg-gray-50 hover:bg-gray-100 transition-colors text-left"
            >
              <div className="flex items-center gap-2">
                {isExpanded ? (
                  <ChevronDown className="h-4 w-4 text-gray-500" />
                ) : (
                  <ChevronRight className="h-4 w-4 text-gray-500" />
                )}
                <span className="font-medium text-gray-900">{keyName}</span>
              </div>
              {!isExpanded && configuredCount > 0 && (
                <span className="text-xs text-gray-500">
                  {configuredCount} field{configuredCount !== 1 ? 's' : ''} configured
                </span>
              )}
            </button>
            {isExpanded && (
              <div className="px-4 py-3 border-t border-gray-200 space-y-2">
                {Object.entries(schema.properties || {}).map(([fieldName, fieldSchema]) => {
                  const fieldData = keyData[fieldName];
                  if (fieldData === undefined || fieldData === null) return null;

                  const value = fieldData?.value !== undefined ? fieldData.value : fieldData;
                  if (value === undefined || value === null || value === '' || (Array.isArray(value) && value.length === 0)) {
                    return null;
                  }

                  return (
                    <FieldDisplay
                      key={fieldName}
                      fieldName={fieldName}
                      value={value}
                      fieldSchema={fieldSchema as ResolvedProperty}
                      schemaParser={schemaParser}
                      color={color}
                    />
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

/**
 * Display component for section data (non-editing mode)
 */
function SectionDisplay({
  data,
  schema,
  schemaParser,
  color,
}: {
  data: SchemaValue;
  schema: ResolvedProperty;
  schemaParser: ProjectSchemaParser;
  color: string;
}) {
  if (!data) {
    return <p className="text-sm text-gray-500">No configuration</p>;
  }

  const properties = schema.properties || {};

  return (
    <div className="space-y-3">
      {Object.entries(properties).map(([fieldName, fieldSchema]) => {
        const fieldData = data[fieldName];
        if (fieldData === undefined || fieldData === null) return null;

        const value = fieldData?.value !== undefined ? fieldData.value : fieldData;
        if (value === undefined || value === null || value === '' || (Array.isArray(value) && value.length === 0)) {
          return null;
        }

        return (
          <FieldDisplay
            key={fieldName}
            fieldName={fieldName}
            value={value}
            fieldSchema={fieldSchema as ResolvedProperty}
            schemaParser={schemaParser}
            color={color}
          />
        );
      })}
    </div>
  );
}

/**
 * Display component for a single field
 */
function FieldDisplay({
  fieldName,
  value,
  fieldSchema,
  schemaParser,
  color,
}: {
  fieldName: string;
  value: SchemaValue;
  fieldSchema: ResolvedProperty;
  schemaParser: ProjectSchemaParser;
  color: string;
}) {
  const metadata = schemaParser.getFieldMetadata(fieldSchema);

  return (
    <div>
      <div className="text-xs font-medium text-gray-700 mb-1">{formatLabel(fieldName)}:</div>
      {metadata.type === 'array-of-objects' ? (
        <div className="flex flex-col gap-1">
          {value.map((item: SchemaValue, idx: number) => (
            <span
              key={idx}
              className={`inline-flex items-center rounded bg-${color}-100 px-2 py-0.5 text-xs text-${color}-800 w-fit`}
            >
              {formatObjectItem(item)}
            </span>
          ))}
        </div>
      ) : Array.isArray(value) ? (
        <div className="flex flex-col gap-1">
          {value.map((item: SchemaValue, idx: number) => (
            <span
              key={idx}
              className={`inline-flex items-center rounded bg-${color}-100 px-2 py-0.5 text-xs text-${color}-800 w-fit`}
            >
              {typeof item === 'object' ? formatObjectItem(item) : String(item)}
            </span>
          ))}
        </div>
      ) : typeof value === 'boolean' ? (
        <span className={`text-xs ${value ? 'text-green-700' : 'text-gray-500'}`}>
          {value ? 'Yes' : 'No'}
        </span>
      ) : typeof value === 'object' ? (
        <ObjectFieldDisplay value={value} color={color} />
      ) : (
        <span className="text-xs text-gray-900">{String(value)}</span>
      )}
    </div>
  );
}

/**
 * Render an object value with nested arrays displayed vertically
 */
function ObjectFieldDisplay({ value, color }: { value: SchemaValue; color: string }) {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'object' || Array.isArray(value)) {
    return <span className="text-xs text-gray-900">{formatObjectItem(value)}</span>;
  }

  const entries = Object.entries(value)
    .filter(([k]) => k !== '_meta')
    .map(([k, v]) => {
      const actual = (v && typeof v === 'object' && !Array.isArray(v) && 'value' in v) ? v.value : v;
      return [k, actual] as [string, SchemaValue];
    })
    .filter(([, v]) => v !== null && v !== undefined && v !== '' && !(Array.isArray(v) && v.length === 0));

  if (entries.length === 0) return null;

  return (
    <div className="space-y-2">
      {entries.map(([key, val]) => (
        <div key={key}>
          <div className="text-xs font-medium text-gray-600 mb-1">{formatLabel(key)}:</div>
          {Array.isArray(val) ? (
            <div className="flex flex-col gap-1">
              {val.map((item: SchemaValue, idx: number) => (
                <span
                  key={idx}
                  className={`inline-flex items-center rounded bg-${color}-100 px-2 py-0.5 text-xs text-${color}-800 w-fit`}
                >
                  {typeof item === 'object' ? formatObjectItem(item) : String(item)}
                </span>
              ))}
            </div>
          ) : typeof val === 'object' ? (
            <ObjectFieldDisplay value={val} color={color} />
          ) : (
            <span className="text-xs text-gray-900">{String(val)}</span>
          )}
        </div>
      ))}
    </div>
  );
}

/**
 * Format field names for display
 */
function formatLabel(name: string): string {
  return name
    .split('_')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

/**
 * Format object item for display
 */
function formatObjectItem(item: SchemaValue): string {
  if (item === null || item === undefined) return '';
  if (typeof item !== 'object') return String(item);
  if (Array.isArray(item)) return item.map(i => formatObjectItem(i)).join(', ');

  // Filter out _meta and extract actual values
  const entries: Array<[string, SchemaValue]> = Object.entries(item)
    .filter(([k]) => k !== '_meta')
    .map(([k, v]) => {
      // Unwrap value if it has the { _meta, value } structure
      const actualValue = (v && typeof v === 'object' && 'value' in v) ? v.value : v;
      return [k, actualValue] as [string, SchemaValue];
    });

  if (entries.length === 0) return '';

  // Helper to format a single value
  const formatValue = (v: SchemaValue): string => {
    if (v === null || v === undefined) return '';
    if (typeof v === 'object') {
      if (Array.isArray(v)) {
        // Handle arrays of objects or primitives
        return v.map(item => {
          if (typeof item === 'object' && item !== null) {
            return formatObjectItem(item);
          }
          return String(item);
        }).join(', ');
      }
      // For nested objects, recursively format
      return formatObjectItem(v);
    }
    return String(v);
  };

  // Format as key-value pairs for better readability
  return entries
    .map(([k, v]) => {
      const formattedValue = formatValue(v);
      if (!formattedValue) return null;
      return `${formatLabel(k)}: ${formattedValue}`;
    })
    .filter(Boolean)
    .join(', ');
}
