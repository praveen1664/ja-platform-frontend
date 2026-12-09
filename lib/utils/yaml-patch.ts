/**
 * Utilities for in-place YAML patching and JSON Schema $ref resolution.
 * These preserve comments, ordering, and formatting when modifying YAML values.
 */

/**
 * Resolve all $ref pointers in a JSON Schema against its $defs/definitions.
 * Returns a new schema with all $ref replaced by their resolved values.
 * Handles circular references by returning a fallback on re-entry.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function resolveSchemaRefs(schema: any): any {
  const defs = schema?.$defs || schema?.definitions || {};
  const seen = new Set<string>();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  function resolve(node: any): any {
    if (!node || typeof node !== 'object') return node;

    if (Array.isArray(node)) {
      return node.map(resolve);
    }

    // Handle $ref
    if (node.$ref && typeof node.$ref === 'string') {
      const ref = node.$ref as string;
      // Only handle internal refs (#/$defs/X or #/definitions/X)
      const match = ref.match(/^#\/(\$defs|definitions)\/(.+)$/);
      if (match) {
        const defName = match[2];
        if (seen.has(defName)) {
          // Circular reference — return a simple object schema as fallback
          return { type: 'object', description: `(circular ref: ${defName})` };
        }
        const def = defs[defName];
        if (def) {
          seen.add(defName);
          const resolved = resolve(def);
          seen.delete(defName);
          // Merge any sibling properties (e.g., description override alongside $ref)
          // eslint-disable-next-line @typescript-eslint/no-unused-vars
          const { $ref: _ref, ...siblings } = node;
          if (Object.keys(siblings).length > 0) {
            return { ...resolved, ...siblings };
          }
          return resolved;
        }
      }
      return node;
    }

    // Recursively resolve all object properties
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const resolved: any = {};
    for (const [key, value] of Object.entries(node)) {
      if (key === '$defs' || key === 'definitions') {
        // Skip defs in output — they've been inlined
        continue;
      }
      resolved[key] = resolve(value);
    }
    return resolved;
  }

  return resolve(schema);
}

/**
 * Format a scalar value for YAML output.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function formatYamlScalar(value: any): string {
  if (value === null || value === undefined) return 'null';
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  if (typeof value === 'number') return String(value);
  // String: quote if it contains special characters
  const str = String(value);
  if (str === '' || /[:#{}[\],&*?|>!%@`]/.test(str) || str.includes('\n')) {
    return JSON.stringify(str);
  }
  return str;
}

/**
 * Patch a single scalar value in a YAML string without full round-trip.
 * Preserves comments, ordering, and formatting.
 * If the key path doesn't exist, appends it at the correct location.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function patchYamlValue(yamlStr: string, path: string[], value: any): string {
  const lines = yamlStr.split('\n');

  // Track position: for each depth, find the key and its indent level
  let searchFrom = 0;
  let parentIndent = -1; // indent of the parent key (-1 for root)
  let parentLineIdx = -1;

  for (let depth = 0; depth < path.length; depth++) {
    const key = path[depth];
    const isLast = depth === path.length - 1;
    // Expected child indent: either detect from first child, or parentIndent + step
    const expectedIndent = parentIndent < 0 ? 0 : undefined; // only know for top-level
    let found = false;

    for (let i = searchFrom; i < lines.length; i++) {
      const line = lines[i];
      const trimmed = line.trimStart();
      if (trimmed === '' || trimmed.startsWith('#')) continue;

      const indent = line.length - trimmed.length;

      // If we're inside a parent scope and this line is at or before parent indent, we've left the scope
      if (parentIndent >= 0 && indent <= parentIndent) break;

      // For top-level, match indent 0. For nested, match anything deeper than parent.
      if (expectedIndent !== undefined && indent !== expectedIndent) continue;

      // Check if this line defines our key
      const keyMatch = trimmed.match(/^([a-zA-Z0-9_-]+)\s*:/);
      if (!keyMatch || keyMatch[1] !== key) continue;

      if (isLast) {
        // Replace the value portion of this line
        const colonIdx = line.indexOf(':');
        const beforeColon = line.substring(0, colonIdx + 1);
        const afterColon = line.substring(colonIdx + 1);
        const commentMatch = afterColon.match(/(\s+#.*)$/);
        const inlineComment = commentMatch ? commentMatch[1] : '';
        lines[i] = `${beforeColon} ${formatYamlScalar(value)}${inlineComment}`;
        return lines.join('\n');
      } else {
        parentIndent = indent;
        parentLineIdx = i;
        searchFrom = i + 1;
        found = true;
        break;
      }
    }

    if (!found) {
      if (isLast) {
        // Key doesn't exist — append it under the parent
        const childIndent = parentIndent < 0 ? 0 : parentIndent + 2;
        const newLine = `${' '.repeat(childIndent)}${key}: ${formatYamlScalar(value)}`;

        if (parentLineIdx < 0) {
          // Top-level key missing — append at end
          lines.push(newLine);
        } else {
          // Find the end of the parent's children block
          let insertAt = parentLineIdx + 1;
          for (let i = parentLineIdx + 1; i < lines.length; i++) {
            const trimmed = lines[i].trimStart();
            if (trimmed === '' || trimmed.startsWith('#')) {
              insertAt = i + 1;
              continue;
            }
            const indent = lines[i].length - trimmed.length;
            if (indent <= parentIndent) break;
            insertAt = i + 1;
          }
          lines.splice(insertAt, 0, newLine);
        }
        return lines.join('\n');
      } else {
        // Parent key doesn't exist — create it and continue
        const keyIndent = parentIndent < 0 ? 0 : parentIndent + 2;
        const newLine = `${' '.repeat(keyIndent)}${key}:`;

        if (parentLineIdx < 0) {
          lines.push(newLine);
          parentLineIdx = lines.length - 1;
        } else {
          let insertAt = parentLineIdx + 1;
          for (let i = parentLineIdx + 1; i < lines.length; i++) {
            const trimmed = lines[i].trimStart();
            if (trimmed === '' || trimmed.startsWith('#')) {
              insertAt = i + 1;
              continue;
            }
            const indent = lines[i].length - trimmed.length;
            if (indent <= parentIndent) break;
            insertAt = i + 1;
          }
          lines.splice(insertAt, 0, newLine);
          parentLineIdx = insertAt;
        }
        parentIndent = keyIndent;
        searchFrom = parentLineIdx + 1;
      }
    }
  }

  return lines.join('\n');
}
