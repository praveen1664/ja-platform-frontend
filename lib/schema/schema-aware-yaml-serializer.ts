/**
 * Schema-aware YAML serializer that reconstructs YAML while preserving
 * unchanged content and comments
 */

import { ProjectSchemaParser, ResolvedProperty } from './project-schema-parser';

/**
 * Type representing dynamic data values driven by JSON schema.
 * Uses `any` because the actual type is determined at runtime by the schema.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type SchemaValue = any;

export class SchemaAwareYAMLSerializer {
  private schemaParser: ProjectSchemaParser;
  private originalContent: string;
  private originalLines: string[];

  constructor(schemaParser: ProjectSchemaParser, originalContent: string) {
    this.schemaParser = schemaParser;
    this.originalContent = originalContent;
    this.originalLines = originalContent.split('\n');
  }

  /**
   * Serialize any section back to YAML
   */
  serializeSection(sectionName: string, data: SchemaValue): string {
    const sectionSchema = this.schemaParser.getSectionSchema(sectionName);
    if (!sectionSchema) return this.originalContent;

    const isMapSection = this.schemaParser.isMapSection(sectionName);

    // Find section boundaries in original content
    const { startIndex, endIndex, indent } = this.findSectionBoundaries(sectionName);

    // Build new section content
    let sectionLines: string[];
    if (isMapSection) {
      sectionLines = [
        `${' '.repeat(indent)}${sectionName}:`,
        ...this.serializeMapSection(data, indent, sectionSchema),
      ];
    } else {
      sectionLines = [
        `${' '.repeat(indent)}${sectionName}:`,
        ...this.serializeObjectContent(data, indent, sectionSchema),
      ];
    }

    // Preserve trailing blank lines from the original section
    if (startIndex !== -1) {
      let trailingBlanks = 0;
      for (let i = endIndex; i > startIndex; i--) {
        if (this.originalLines[i].trim() === '') {
          trailingBlanks++;
        } else {
          break;
        }
      }
      for (let b = 0; b < trailingBlanks; b++) {
        sectionLines.push('');
      }
    }

    // Reconstruct the file
    if (startIndex === -1) {
      // Section doesn't exist, append it
      const result = this.originalContent + '\n\n' + sectionLines.join('\n');
      return result.endsWith('\n') ? result : result + '\n';
    }

    const beforeSection = this.originalLines.slice(0, startIndex);
    const afterSection = this.originalLines.slice(endIndex + 1);

    const result = [...beforeSection, ...sectionLines, ...afterSection]
      .filter(line => line !== undefined)
      .join('\n');

    // Always ensure trailing newline (POSIX convention)
    return result.endsWith('\n') ? result : result + '\n';
  }

  /**
   * Serialize roles section (backward compatibility)
   */
  serializeRoles(roles: Record<string, SchemaValue>): string {
    return this.serializeSection('roles', roles);
  }

  /**
   * Serialize infisical section
   */
  serializeInfisical(infisical: SchemaValue): string {
    return this.serializeSection('infisical', infisical);
  }

  /**
   * Serialize artifactory section
   */
  serializeArtifactory(artifactory: SchemaValue): string {
    return this.serializeSection('artifactory', artifactory);
  }

  /**
   * Find section boundaries in the original content
   */
  private findSectionBoundaries(sectionName: string): {
    startIndex: number;
    endIndex: number;
    indent: number;
  } {
    let startIndex = -1;
    let endIndex = this.originalLines.length - 1;
    let indent = 0;

    // Find section start
    for (let i = 0; i < this.originalLines.length; i++) {
      const trimmed = this.originalLines[i].trim();
      if (trimmed === `${sectionName}:` || trimmed.startsWith(`${sectionName}:`)) {
        startIndex = i;
        indent = this.originalLines[i].indexOf(`${sectionName}:`);
        break;
      }
    }

    if (startIndex === -1) {
      return { startIndex: -1, endIndex: -1, indent: 0 };
    }

    // Find section end
    for (let i = startIndex + 1; i < this.originalLines.length; i++) {
      const line = this.originalLines[i];
      const lineIndent = line.length - line.trimStart().length;
      const trimmed = line.trim();

      if (lineIndent <= indent && trimmed !== '') {
        endIndex = i - 1;
        break;
      }
    }

    return { startIndex, endIndex, indent };
  }

  /**
   * Serialize a map section with dynamic keys
   */
  private serializeMapSection(
    data: Record<string, SchemaValue>,
    baseIndent: number,
    valueSchema: ResolvedProperty
  ): string[] {
    const lines: string[] = [];
    const keyIndent = ' '.repeat(baseIndent + 2);

    // Filter out _meta before iterating
    for (const [keyName, keyData] of Object.entries(data).filter(([k]) => k !== '_meta')) {
      // Restore filler (blank + comment) lines before this map key, verbatim.
      const fillerBefore: string[] = keyData?._meta?.fillerBefore || [];
      lines.push(...fillerBefore);

      // Check if this key was modified
      const wasModified = !keyData._meta || keyData._meta.modified !== false;

      if (!wasModified && keyData._meta?.originalLines) {
        // Use original YAML
        lines.push(...keyData._meta.originalLines);
      } else {
        // Generate new YAML
        const keyContent = this.serializeObjectContent(keyData, baseIndent + 2, valueSchema);
        if (keyContent.length === 0 || !this.hasContent(keyData)) {
          lines.push(`${keyIndent}${keyName}: {}`);
        } else {
          lines.push(`${keyIndent}${keyName}:`);
          lines.push(...keyContent);
        }
      }
    }

    return lines;
  }

  /**
   * Serialize object content based on schema
   */
  private serializeObjectContent(
    data: SchemaValue,
    baseIndent: number,
    objectSchema: ResolvedProperty
  ): string[] {
    const lines: string[] = [];

    if (!data || typeof data !== 'object') return lines;

    // Prioritize data key order (original file order) over schema order
    const schemaProperties = objectSchema.properties || {};
    const allKeys = new Set([
      ...Object.keys(data).filter(k => k !== '_meta'),
      ...Object.keys(schemaProperties),
    ]);

    for (const fieldName of allKeys) {
      if (fieldName === '_meta') continue;

      const fieldData = data[fieldName];
      if (fieldData === undefined || fieldData === null) continue;

      // Restore filler (blank + comment) lines before this field, verbatim.
      const fillerBefore: string[] = fieldData?._meta?.fillerBefore || [];
      lines.push(...fillerBefore);

      // Check if field was modified
      const wasModified = !fieldData._meta || fieldData._meta.modified !== false;

      // Emit unchanged blocks verbatim. This runs before the schema lookup so
      // nested maps and fields absent from the schema (JA-2926) are preserved
      // rather than dropped.
      if (!wasModified && fieldData._meta?.originalLines) {
        lines.push(...fieldData._meta.originalLines);
        continue;
      }

      // Beyond here we need the schema to (re)serialize a modified field.
      const fieldSchema = schemaProperties[fieldName];
      if (!fieldSchema) continue;

      // Get the actual value
      const value = fieldData.value !== undefined ? fieldData.value : fieldData;

      // Skip empty values
      if (this.isEmpty(value)) continue;

      // Serialize based on field type
      const fieldLines = this.serializeField(fieldName, value, baseIndent + 2, fieldSchema);
      lines.push(...fieldLines);
    }

    return lines;
  }

  /**
   * Serialize a field based on its schema
   */
  private serializeField(
    fieldName: string,
    value: SchemaValue,
    baseIndent: number,
    fieldSchema: ResolvedProperty
  ): string[] {
    const lines: string[] = [];
    const fieldIndent = ' '.repeat(baseIndent);
    const valueIndent = ' '.repeat(baseIndent + 2);

    const metadata = this.schemaParser.getFieldMetadata(fieldSchema);

    // Handle nested objects (like aws, gcp providers within a role)
    if (fieldSchema.type === 'object' && fieldSchema.properties && typeof value === 'object' && !Array.isArray(value)) {
      // Check if the object has any content
      if (!this.hasContent(value)) return lines;

      lines.push(`${fieldIndent}${fieldName}:`);
      const nestedLines = this.serializeObjectContent(value, baseIndent, fieldSchema);
      lines.push(...nestedLines);
      return lines;
    }

    switch (metadata.type) {
      case 'array-of-objects':
        if (!Array.isArray(value) || value.length === 0) return lines;
        lines.push(`${fieldIndent}${fieldName}:`);
        for (const item of value) {
          const itemLines = this.serializeArrayItem(item, baseIndent + 2, fieldSchema.items!);
          lines.push(...itemLines);
        }
        break;

      case 'array':
      case 'array-of-enums':
        if (!Array.isArray(value) || value.length === 0) return lines;
        lines.push(`${fieldIndent}${fieldName}:`);
        for (const item of value) {
          lines.push(`${valueIndent}- ${item}`);
        }
        break;

      case 'boolean':
        lines.push(`${fieldIndent}${fieldName}: ${value}`);
        break;

      case 'integer':
      case 'number':
        lines.push(`${fieldIndent}${fieldName}: ${value}`);
        break;

      case 'object':
        // Handle object type that doesn't have predefined properties (generic object)
        if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
          if (!this.hasContent(value)) return lines;
          lines.push(`${fieldIndent}${fieldName}:`);
          // Serialize each property of the object
          for (const [key, val] of Object.entries(value)) {
            if (key === '_meta') continue;
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const actualVal = (val as any)?.value !== undefined ? (val as any).value : val;
            if (actualVal === undefined || actualVal === null) continue;
            if (Array.isArray(actualVal)) {
              if (actualVal.length > 0) {
                lines.push(`${valueIndent}${key}:`);
                const nestedIndent = ' '.repeat(baseIndent + 4);
                for (const item of actualVal) {
                  if (typeof item === 'object') {
                    const itemLines = this.serializeGenericArrayItem(item, baseIndent + 4);
                    lines.push(...itemLines);
                  } else {
                    lines.push(`${nestedIndent}- ${item}`);
                  }
                }
              }
            } else if (typeof actualVal === 'object') {
              lines.push(`${valueIndent}${key}:`);
              for (const [nestedKey, nestedVal] of Object.entries(actualVal)) {
                if (nestedKey === '_meta') continue;
                lines.push(`${' '.repeat(baseIndent + 4)}${nestedKey}: ${nestedVal}`);
              }
            } else {
              lines.push(`${valueIndent}${key}: ${this.formatScalarValue(actualVal)}`);
            }
          }
        }
        break;

      case 'enum':
      case 'string':
      default:
        // Check if value is actually an object (shouldn't happen but handle gracefully)
        if (typeof value === 'object' && value !== null) {
          console.warn(`Unexpected object value for field ${fieldName}:`, value);
          return lines;
        }
        if (typeof value === 'string' && (value.includes(':') || value.includes('#') || value.includes('"'))) {
          lines.push(`${fieldIndent}${fieldName}: "${value}"`);
        } else {
          lines.push(`${fieldIndent}${fieldName}: ${value}`);
        }
        break;
    }

    return lines;
  }

  /**
   * Serialize a generic array item (object without schema)
   */
  private serializeGenericArrayItem(item: SchemaValue, baseIndent: number): string[] {
    const lines: string[] = [];
    const itemIndent = ' '.repeat(baseIndent);
    const propIndent = ' '.repeat(baseIndent + 2);

    const propKeys = Object.keys(item).filter(k => k !== '_meta');
    if (propKeys.length === 0) return lines;

    // First property on the dash line
    const firstProp = propKeys[0];
    lines.push(`${itemIndent}- ${firstProp}: ${this.formatScalarValue(item[firstProp])}`);

    // Remaining properties
    for (let i = 1; i < propKeys.length; i++) {
      const prop = propKeys[i];
      const propValue = item[prop];

      if (Array.isArray(propValue)) {
        if (propValue.length > 0) {
          lines.push(`${propIndent}${prop}:`);
          const nestedIndent = ' '.repeat(baseIndent + 4);
          for (const nestedItem of propValue) {
            lines.push(`${nestedIndent}- ${nestedItem}`);
          }
        }
      } else {
        lines.push(`${propIndent}${prop}: ${this.formatScalarValue(propValue)}`);
      }
    }

    return lines;
  }

  /**
   * Serialize an array item (object)
   */
  private serializeArrayItem(
    item: SchemaValue,
    baseIndent: number,
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    _itemSchema: ResolvedProperty
  ): string[] {
    const lines: string[] = [];
    const itemIndent = ' '.repeat(baseIndent);
    const propIndent = ' '.repeat(baseIndent + 2);

    // Check if item was modified
    const wasModified = !item._meta || item._meta.modified !== false;

    if (!wasModified && item._meta?.originalLines) {
      return item._meta.originalLines;
    }

    const propKeys = Object.keys(item).filter(k => k !== '_meta');

    if (propKeys.length === 0) return lines;

    // First property on the dash line
    const firstProp = propKeys[0];
    const firstValue = this.formatScalarValue(item[firstProp]);
    lines.push(`${itemIndent}- ${firstProp}: ${firstValue}`);

    // Remaining properties
    for (let i = 1; i < propKeys.length; i++) {
      const prop = propKeys[i];
      const propValue = item[prop];

      // Handle nested arrays
      if (Array.isArray(propValue)) {
        if (propValue.length > 0) {
          lines.push(`${propIndent}${prop}:`);
          const nestedIndent = ' '.repeat(baseIndent + 4);
          for (const nestedItem of propValue) {
            lines.push(`${nestedIndent}- ${nestedItem}`);
          }
        }
      } else {
        const formattedValue = this.formatScalarValue(propValue);
        lines.push(`${propIndent}${prop}: ${formattedValue}`);
      }
    }

    return lines;
  }

  /**
   * Format a scalar value for YAML output
   */
  private formatScalarValue(value: SchemaValue): string {
    if (value === null || value === undefined) return '';

    if (typeof value === 'boolean') {
      return value.toString();
    }

    if (typeof value === 'number') {
      return value.toString();
    }

    const strValue = String(value);

    // Quote strings that need it
    if (strValue.includes(':') || strValue.includes('#') || strValue.includes('"') || strValue.includes('\n')) {
      return `"${strValue.replace(/"/g, '\\"')}"`;
    }

    return strValue;
  }

  /**
   * Check if a value is empty
   */
  private isEmpty(value: SchemaValue): boolean {
    if (value === null || value === undefined) return true;
    if (value === '') return true;
    if (Array.isArray(value) && value.length === 0) return true;
    if (typeof value === 'object' && Object.keys(value).filter(k => k !== '_meta').length === 0) return true;
    return false;
  }

  /**
   * Check if an object has actual content (non-empty, non-meta fields)
   */
  private hasContent(obj: SchemaValue): boolean {
    if (!obj || typeof obj !== 'object') return false;

    for (const [key, value] of Object.entries(obj)) {
      if (key === '_meta') continue;

      // Handle nested value wrapper
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const actualValue = (value as any)?.value !== undefined ? (value as any).value : value;

      if (Array.isArray(actualValue)) {
        if (actualValue.length > 0) return true;
      } else if (actualValue && typeof actualValue === 'object') {
        if (this.hasContent(actualValue)) return true;
      } else if (actualValue !== null && actualValue !== undefined && actualValue !== '') {
        return true;
      }
    }

    return false;
  }
}
