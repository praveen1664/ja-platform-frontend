/**
 * Round-trip safety check for the schema-driven config editor.
 *
 * The editor parses a YAML config into schema-shaped sections and re-serializes
 * on save. That parse -> serialize pass is not lossless for every construct the
 * parser doesn't fully model (see JA-2926 follow-ups: standalone comments,
 * non-2-space indentation). If we let a user "save" such a file, the generated
 * PR would silently delete the parts the parser dropped.
 *
 * These helpers run the same parse -> serialize the editor does on load, over
 * the ORIGINAL file content, so the coordinator can detect an unsafe file up
 * front and switch to read-only instead of risking data loss.
 */

import { ProjectSchemaParser } from './project-schema-parser';
import { SchemaAwareYAMLParser } from './schema-aware-yaml-parser';
import { SchemaAwareYAMLSerializer } from './schema-aware-yaml-serializer';

/**
 * Run the editor's per-section parse -> serialize over the given content,
 * threading each section's result into the next (mirrors the coordinator).
 */
export function serializeAllSections(
  schemaParser: ProjectSchemaParser,
  fileContent: string
): string {
  let yaml = fileContent;
  for (const section of schemaParser.getTopLevelSections()) {
    const parser = new SchemaAwareYAMLParser(schemaParser, yaml);
    const parsed = parser.parseSection(section);
    if (parsed !== undefined && parsed !== null) {
      const serializer = new SchemaAwareYAMLSerializer(schemaParser, yaml);
      yaml = serializer.serializeSection(section, parsed);
    }
  }
  return yaml;
}

/**
 * True when the editor can round-trip the file with no changes, i.e. loading
 * and re-serializing yields byte-identical content. When false the file must
 * be treated as read-only to avoid dropping unmodeled content on save.
 */
export function isConfigEditable(
  schemaParser: ProjectSchemaParser,
  fileContent: string
): boolean {
  return serializeAllSections(schemaParser, fileContent) === fileContent;
}
