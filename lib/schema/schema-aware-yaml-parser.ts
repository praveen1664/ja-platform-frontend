/**
 * Schema-aware YAML parser that understands the structure from the JSON schema
 * and preserves original formatting for unchanged content
 */

import { ProjectSchemaParser, ResolvedProperty } from './project-schema-parser';

/**
 * Type representing dynamic data values driven by JSON schema.
 * Uses `any` because the actual type is determined at runtime by the schema.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type SchemaValue = any;



export class SchemaAwareYAMLParser {
  private schemaParser: ProjectSchemaParser;
  private lines: string[];
  private originalContent: string;

  constructor(schemaParser: ProjectSchemaParser, yamlContent: string) {
    this.schemaParser = schemaParser;
    this.originalContent = yamlContent;
    this.lines = yamlContent.split('\n');
  }

  /**
   * Parse any section by name using the schema
   */
  parseSection(sectionName: string): SchemaValue {
    const sectionSchema = this.schemaParser.getSectionSchema(sectionName);
    if (!sectionSchema) return null;

    const isMapSection = this.schemaParser.isMapSection(sectionName);

    // Find section in YAML
    const sectionStart = this.findSectionStart(sectionName);
    if (sectionStart === -1) return isMapSection ? {} : null;

    const sectionIndent = this.lines[sectionStart].indexOf(`${sectionName}:`);

    if (isMapSection) {
      // Parse as map with dynamic keys (like roles)
      return this.parseMapSection(sectionStart + 1, sectionIndent, sectionSchema);
    } else {
      // Parse as single object (like infisical, artifactory)
      const { value, endLine } = this.parseObjectContent(
        sectionStart + 1,
        sectionIndent,
        sectionSchema
      );
      return {
        _meta: {
          startLine: sectionStart,
          endLine: endLine,
          originalLines: this.lines.slice(sectionStart, endLine + 1),
          modified: false,
        },
        ...value,
      };
    }
  }

  /**
   * Parse roles section (backward compatibility)
   */
  parseRoles(): Record<string, SchemaValue> {
    return this.parseSection('roles') || {};
  }

  /**
   * Parse infisical section
   */
  parseInfisical(): SchemaValue {
    return this.parseSection('infisical');
  }

  /**
   * Parse artifactory section
   */
  parseArtifactory(): SchemaValue {
    return this.parseSection('artifactory');
  }

  /**
   * Find the starting line of a section
   */
  private findSectionStart(sectionName: string): number {
    for (let i = 0; i < this.lines.length; i++) {
      const trimmed = this.lines[i].trim();
      if (trimmed === `${sectionName}:` || trimmed.startsWith(`${sectionName}:`)) {
        return i;
      }
    }
    return -1;
  }

  /**
   * Parse a map section with dynamic keys (like roles)
   */
  private parseMapSection(
    startLine: number,
    baseIndent: number,
    valueSchema: ResolvedProperty
  ): Record<string, SchemaValue> {
    const result: Record<string, SchemaValue> = {};
    let i = startLine;
    let pendingFiller: string[] = [];

    while (i < this.lines.length) {
      const line = this.lines[i];
      const indent = line.length - line.trimStart().length;
      const trimmed = line.trim();

      // Exit section when we hit same or lower indent with content
      if (indent <= baseIndent && trimmed !== '') {
        break;
      }

      // Track filler (blank AND comment) lines verbatim rather than skipping,
      // so they survive the round-trip attached to the following key. Checked
      // before key detection so a comment containing ':' isn't read as a key.
      if (trimmed === '' || trimmed.startsWith('#')) {
        pendingFiller.push(line);
        i++;
        continue;
      }

      // New key definition at baseIndent + 2
      if (indent === baseIndent + 2 && !trimmed.startsWith('-') && trimmed.includes(':')) {
        if (trimmed.endsWith(':')) {
          // Multi-line value
          const keyName = trimmed.slice(0, -1).trim();
          const keyStartLine = i;

          const { value, endLine } = this.parseObjectContent(
            i + 1,
            baseIndent + 2,
            valueSchema
          );

          result[keyName] = {
            _meta: {
              startLine: keyStartLine,
              endLine: endLine,
              originalLines: this.lines.slice(keyStartLine, endLine + 1),
              modified: false,
              fillerBefore: pendingFiller,
            },
            ...value,
          };

          pendingFiller = [];
          i = endLine + 1;
          continue;
        } else {
          // Inline value: key_name: {}. Span any lines indented under it
          // (e.g. commented-out config below a `{}` entry) so the whole block
          // survives verbatim on round-trip.
          const colonIndex = trimmed.indexOf(':');
          const keyName = trimmed.substring(0, colonIndex).trim();
          const blockEnd = this.findBlockEndLine(i, indent);
          result[keyName] = {
            _meta: {
              startLine: i,
              endLine: blockEnd,
              originalLines: this.lines.slice(i, blockEnd + 1),
              modified: false,
              fillerBefore: pendingFiller,
            },
          };
          pendingFiller = [];
          i = blockEnd + 1;
          continue;
        }
      }

      i++;
    }

    return result;
  }

  /**
   * Parse object content based on schema
   */
  private parseObjectContent(
    startLine: number,
    baseIndent: number,
    objectSchema: ResolvedProperty
  ): { value: SchemaValue; endLine: number } {
    const result: SchemaValue = {};
    let i = startLine;
    let lastEndLine = startLine - 1;
    let pendingFiller: string[] = [];

    while (i < this.lines.length) {
      const line = this.lines[i];
      const indent = line.length - line.trimStart().length;
      const trimmed = line.trim();

      // Exit object when we hit same or lower indent with content
      if (indent <= baseIndent && trimmed !== '') {
        return { value: result, endLine: lastEndLine };
      }

      // Track filler (blank AND comment) lines verbatim rather than skipping,
      // so they survive the round-trip attached to the following field.
      if (trimmed === '' || trimmed.startsWith('#')) {
        pendingFiller.push(line);
        i++;
        continue;
      }

      // Field definition at baseIndent + 2
      if (indent === baseIndent + 2 && trimmed.includes(':') && !trimmed.startsWith('-')) {
        const colonIndex = trimmed.indexOf(':');
        const fieldName = trimmed.substring(0, colonIndex).trim();
        const inlineValue = trimmed.substring(colonIndex + 1).trim();

        const fieldSchema = objectSchema.properties?.[fieldName];
        const fieldStartLine = i;

        if (inlineValue && !inlineValue.startsWith('[') && !inlineValue.startsWith('{')) {
          // Inline scalar value
          const parsedValue = this.parseScalarValue(inlineValue, fieldSchema);
          result[fieldName] = {
            _meta: {
              startLine: fieldStartLine,
              endLine: i,
              originalLines: [line],
              modified: false,
              fillerBefore: pendingFiller,
            },
            value: parsedValue,
          };
          lastEndLine = i;
          pendingFiller = [];
        } else if (inlineValue.startsWith('[')) {
          // Inline array notation [a, b, c]
          const arrayValue = this.parseInlineArray(inlineValue);
          result[fieldName] = {
            _meta: {
              startLine: fieldStartLine,
              endLine: i,
              originalLines: [line],
              modified: false,
              fillerBefore: pendingFiller,
            },
            value: arrayValue,
          };
          lastEndLine = i;
          pendingFiller = [];
        } else if (fieldSchema && !fieldSchema.additionalProperties) {
          // Multi-line value with a concrete schema (plain object / array):
          // parse it so the form UI can edit individual fields.
          const { value, endLine } = this.parseFieldBySchema(
            i + 1,
            baseIndent + 2,
            fieldSchema
          );

          // Structured parsing assumes a 2-space indent step. When a block uses
          // an irregular step (e.g. children at +4), the structured parse
          // recognizes nothing and `endLine` collapses to the header line,
          // dropping the children. Fall back to the indentation-based block
          // extent so the whole block is captured verbatim and round-trips.
          // (JA-2927; well-formed +2 blocks give blockEnd === endLine.)
          const blockEnd = this.findBlockEndLine(fieldStartLine, indent);
          const spanEnd = Math.max(endLine, blockEnd);

          result[fieldName] = {
            _meta: {
              startLine: fieldStartLine,
              endLine: spanEnd,
              originalLines: this.lines.slice(fieldStartLine, spanEnd + 1),
              modified: false,
              fillerBefore: pendingFiller,
            },
            value: value,
          };

          lastEndLine = spanEnd;
          pendingFiller = [];
          i = spanEnd + 1;
          continue;
        } else {
          // Either a nested map (additionalProperties, e.g.
          // litellm.service_accounts) or a field the schema doesn't model.
          // The form UI can't render these yet, but they must survive the
          // round-trip, so capture the whole indented block verbatim. The
          // serializer re-emits _meta.originalLines unchanged while
          // modified === false. This is the JA-2926 data-loss fix.
          const endLine = this.findBlockEndLine(fieldStartLine, indent);

          result[fieldName] = {
            _meta: {
              startLine: fieldStartLine,
              endLine: endLine,
              originalLines: this.lines.slice(fieldStartLine, endLine + 1),
              modified: false,
              fillerBefore: pendingFiller,
            },
            // No structured value: this block is preserved verbatim, not edited.
            value: null,
          };

          lastEndLine = endLine;
          pendingFiller = [];
          i = endLine + 1;
          continue;
        }
      }

      i++;
    }

    return { value: result, endLine: lastEndLine };
  }

  /**
   * Find the last line belonging to an indented block whose header is at
   * `headerLine` with indentation `headerIndent`. Interior blank lines are
   * spanned; trailing blank lines are excluded (they belong between fields).
   */
  private findBlockEndLine(headerLine: number, headerIndent: number): number {
    let endLine = headerLine;
    for (let i = headerLine + 1; i < this.lines.length; i++) {
      const line = this.lines[i];
      const trimmed = line.trim();
      if (trimmed === '') continue;
      const indent = line.length - line.trimStart().length;
      if (indent <= headerIndent) break;
      endLine = i;
    }
    return endLine;
  }

  /**
   * Parse a field based on its schema type
   */
  private parseFieldBySchema(
    startLine: number,
    baseIndent: number,
    fieldSchema: ResolvedProperty
  ): { value: SchemaValue; endLine: number } {
    const metadata = this.schemaParser.getFieldMetadata(fieldSchema);

    switch (metadata.type) {
      case 'array-of-objects':
        return this.parseArrayOfObjects(startLine, baseIndent, fieldSchema.items!);
      case 'array':
      case 'array-of-enums':
        return this.parseSimpleArray(startLine, baseIndent);
      case 'object':
        return this.parseObjectContent(startLine, baseIndent, fieldSchema);
      default:
        // Shouldn't reach here for multi-line content
        return { value: null, endLine: startLine - 1 };
    }
  }

  /**
   * Parse a scalar value, handling booleans and numbers
   */
  private parseScalarValue(value: string, fieldSchema?: ResolvedProperty): SchemaValue {
    // Remove quotes
    const cleaned = value.replace(/^["']|["']$/g, '').replace(/#.*$/, '').trim();

    if (!fieldSchema) return cleaned;

    if (fieldSchema.type === 'boolean') {
      return cleaned.toLowerCase() === 'true';
    }

    if (fieldSchema.type === 'integer' || fieldSchema.type === 'number') {
      const num = parseInt(cleaned, 10);
      return isNaN(num) ? cleaned : num;
    }

    return cleaned;
  }

  /**
   * Parse inline array notation [a, b, c]
   */
  private parseInlineArray(value: string): string[] {
    const match = value.match(/^\[(.*)\]$/);
    if (!match) return [];

    return match[1]
      .split(',')
      .map(item => item.trim().replace(/^["']|["']$/g, ''))
      .filter(item => item !== '');
  }

  /**
   * Parse an array of objects
   */
  private parseArrayOfObjects(
    startLine: number,
    baseIndent: number,
    itemSchema: ResolvedProperty
  ): { value: SchemaValue[]; endLine: number } {
    const items: SchemaValue[] = [];
    let i = startLine;
    let lastEndLine = startLine - 1;

    while (i < this.lines.length) {
      const line = this.lines[i];
      const indent = line.length - line.trimStart().length;
      const trimmed = line.trim();

      // Exit array when we hit same or lower indent with content
      if (indent <= baseIndent && trimmed !== '') {
        return { value: items, endLine: lastEndLine };
      }

      // Skip empty lines
      if (trimmed === '') {
        i++;
        continue;
      }

      // Array item start
      if (indent === baseIndent + 2 && trimmed.startsWith('-')) {
        const itemStartLine = i;
        const { value: itemValue, endLine } = this.parseArrayItem(
          i,
          baseIndent + 2,
          itemSchema
        );

        items.push({
          _meta: {
            startLine: itemStartLine,
            endLine: endLine,
            originalLines: this.lines.slice(itemStartLine, endLine + 1),
            modified: false,
          },
          ...itemValue,
        });

        lastEndLine = endLine;
        i = endLine + 1;
        continue;
      }

      i++;
    }

    return { value: items, endLine: lastEndLine };
  }

  /**
   * Parse a single array item (object)
   */
  private parseArrayItem(
    startLine: number,
    baseIndent: number,
    itemSchema: ResolvedProperty
  ): { value: SchemaValue; endLine: number } {
    const line = this.lines[startLine];
    const trimmed = line.trim();
    const afterDash = trimmed.substring(1).trim();

    const item: SchemaValue = {};

    // Parse first property from the dash line
    if (afterDash.includes(':')) {
      const colonIndex = afterDash.indexOf(':');
      const key = afterDash.substring(0, colonIndex).trim();
      const valueStr = afterDash.substring(colonIndex + 1).trim();
      const fieldSchema = itemSchema.properties?.[key];
      item[key] = this.parseScalarValue(valueStr, fieldSchema);
    }

    // Parse remaining properties
    let i = startLine + 1;
    while (i < this.lines.length) {
      const line = this.lines[i];
      const indent = line.length - line.trimStart().length;
      const trimmed = line.trim();

      // Exit if we hit another array item or lower indent
      if ((indent === baseIndent && trimmed.startsWith('-')) || indent < baseIndent) {
        return { value: item, endLine: i - 1 };
      }

      // Skip empty lines
      if (trimmed === '') {
        i++;
        continue;
      }

      // Property within the object
      if (indent === baseIndent + 2 && trimmed.includes(':') && !trimmed.startsWith('-')) {
        const colonIndex = trimmed.indexOf(':');
        const key = trimmed.substring(0, colonIndex).trim();
        const valueStr = trimmed.substring(colonIndex + 1).trim();

        // Check if this is a nested array
        if (valueStr === '' || valueStr === '[]') {
          // Check schema for nested arrays
          const fieldSchema = itemSchema.properties?.[key];
          if (fieldSchema && fieldSchema.type === 'array') {
            const { value: arrayValue, endLine } = this.parseSimpleArray(i + 1, baseIndent + 2);
            item[key] = arrayValue;
            i = endLine + 1;
            continue;
          }
        } else if (valueStr.startsWith('[')) {
          // Inline array
          item[key] = this.parseInlineArray(valueStr);
        } else {
          const fieldSchema = itemSchema.properties?.[key];
          item[key] = this.parseScalarValue(valueStr, fieldSchema);
        }
      }

      i++;
    }

    return { value: item, endLine: i - 1 };
  }

  /**
   * Parse a simple array (strings, numbers)
   */
  private parseSimpleArray(
    startLine: number,
    baseIndent: number
  ): { value: string[]; endLine: number } {
    const items: string[] = [];
    let i = startLine;
    let lastEndLine = startLine - 1;

    while (i < this.lines.length) {
      const line = this.lines[i];
      const indent = line.length - line.trimStart().length;
      const trimmed = line.trim();

      // Exit array when we hit same or lower indent with content
      if (indent <= baseIndent && trimmed !== '') {
        return { value: items, endLine: lastEndLine };
      }

      // Skip empty lines
      if (trimmed === '') {
        i++;
        continue;
      }

      // Array item
      if (indent === baseIndent + 2 && trimmed.startsWith('-')) {
        const value = trimmed.substring(1).trim().replace(/^["']|["']$/g, '');
        items.push(value);
        lastEndLine = i;
      }

      i++;
    }

    return { value: items, endLine: lastEndLine };
  }
}
