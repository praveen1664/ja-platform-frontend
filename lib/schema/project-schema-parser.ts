/**
 * Schema-driven parser and generator for projects
 * Reads the JSON schema and generates parsers, serializers, and UI components
 */

export interface SchemaDefinition {
  $defs: Record<string, SchemaObject>;
  properties: Record<string, SchemaProperty>;
  required?: string[];
}

export interface SchemaObject {
  type: string;
  title?: string;
  description?: string;
  properties?: Record<string, SchemaProperty>;
  required?: string[];
  items?: SchemaProperty;
  additionalProperties?: SchemaProperty | boolean;
  $ref?: string;
  enum?: string[];
  minimum?: number;
  maximum?: number;
}

export interface SchemaProperty {
  type?: string | string[];
  $ref?: string;
  title?: string;
  description?: string;
  items?: SchemaProperty;
  properties?: Record<string, SchemaProperty>;
  required?: string[];
  additionalProperties?: SchemaProperty | boolean;
  enum?: string[];
  minimum?: number;
  maximum?: number;
  // UI extension properties (optional)
  "x-ui-color"?: string;
  "x-ui-title"?: string;
}

export interface ResolvedProperty {
  type: string;
  title?: string;
  description?: string;
  properties?: Record<string, ResolvedProperty>;
  required?: string[];
  items?: ResolvedProperty;
  additionalProperties?: ResolvedProperty | boolean;
  enum?: string[];
  minimum?: number;
  maximum?: number;
}

export class ProjectSchemaParser {
  private schema: SchemaDefinition;
  private resolvedTypes: Map<string, ResolvedProperty> = new Map();

  constructor(schema: SchemaDefinition) {
    this.schema = schema;
  }

  /**
   * Get all top-level section names from the schema
   */
  getTopLevelSections(): string[] {
    return Object.keys(this.schema.properties || {});
  }

  /**
   * Get the display title for a section from the schema.
   * Checks: x-ui-title extension > title property > resolved $ref title > formatted section name
   */
  getSectionTitle(sectionName: string): string {
    const sectionProp = this.schema.properties[sectionName];
    if (!sectionProp) {
      return this.formatSectionName(sectionName);
    }

    // Check for x-ui-title extension first (highest priority)
    if (sectionProp["x-ui-title"]) {
      return sectionProp["x-ui-title"];
    }

    // Check for title on the property itself
    if (sectionProp.title && sectionProp.title !== sectionName) {
      return sectionProp.title;
    }

    // If there's a $ref, resolve it and get the title from the definition
    if (sectionProp.$ref) {
      const defName = sectionProp.$ref.replace("#/$defs/", "");
      const def = this.schema.$defs[defName];
      if (def?.title) {
        return def.title;
      }
    }

    // Fall back to formatting the section name
    return this.formatSectionName(sectionName);
  }

  /**
   * Get the UI color for a section from the schema.
   * Checks: x-ui-color extension > resolved $ref x-ui-color > deterministic color from palette
   */
  getSectionColor(sectionName: string): string {
    const sectionProp = this.schema.properties[sectionName];

    // Check for x-ui-color extension on the property
    if (sectionProp?.["x-ui-color"]) {
      return sectionProp["x-ui-color"];
    }

    // If there's a $ref, check the definition for x-ui-color
    if (sectionProp?.$ref) {
      const defName = sectionProp.$ref.replace("#/$defs/", "");
      const def = this.schema.$defs[defName] as SchemaProperty | undefined;
      if (def?.["x-ui-color"]) {
        return def["x-ui-color"];
      }
    }

    // Fall back to deterministic color based on section index
    const sections = this.getTopLevelSections();
    const index = sections.indexOf(sectionName);
    return this.getColorFromPalette(index >= 0 ? index : 0);
  }

  /**
   * Format a section name into a human-readable title
   * e.g., "my_section_name" -> "My Section Name"
   */
  private formatSectionName(sectionName: string): string {
    return sectionName
      .split("_")
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(" ");
  }

  /**
   * Get a color from a predefined palette based on index
   */
  private getColorFromPalette(index: number): string {
    const palette = [
      "cyan",
      "green",
      "orange",
      "purple",
      "blue",
      "pink",
      "yellow",
      "red",
    ];
    return palette[index % palette.length];
  }

  /**
   * Check if a section uses additionalProperties (like roles with dynamic keys)
   */
  isMapSection(sectionName: string): boolean {
    const sectionSchema = this.schema.properties[sectionName];
    return !!sectionSchema?.additionalProperties;
  }

  /**
   * Get the schema for any top-level section
   */
  getSectionSchema(sectionName: string): ResolvedProperty | null {
    const sectionProp = this.schema.properties[sectionName];
    if (!sectionProp) return null;

    // Handle $ref directly on the section (like infisical, artifactory)
    if (sectionProp.$ref) {
      return this.resolveType(sectionProp.$ref.replace("#/$defs/", ""));
    }

    // Handle additionalProperties (like roles with dynamic keys)
    if (sectionProp.additionalProperties) {
      const valueRef = sectionProp.additionalProperties as SchemaProperty;
      if (valueRef.$ref) {
        return this.resolveType(valueRef.$ref.replace("#/$defs/", ""));
      }
      return this.resolveProperty(valueRef);
    }

    // Handle inline object definition
    if (sectionProp.properties) {
      return this.resolveProperty(sectionProp);
    }

    return null;
  }

  /**
   * Resolve a $ref to its actual schema definition
   */
  private resolveRef(ref: string): SchemaObject | null {
    if (!ref.startsWith("#/$defs/")) return null;
    const defName = ref.replace("#/$defs/", "");
    return this.schema.$defs[defName] || null;
  }

  /**
   * Get the full structure of a type by resolving all $refs
   */
  resolveType(typeName: string): ResolvedProperty {
    if (this.resolvedTypes.has(typeName)) {
      return this.resolvedTypes.get(typeName)!;
    }

    const def = this.schema.$defs[typeName];
    if (!def) {
      return { type: "unknown" };
    }

    const resolved: ResolvedProperty = {
      type: def.type,
      title: def.title || typeName,
      description: def.description,
      properties: {},
      required: def.required || [],
    };

    if (def.enum) {
      resolved.enum = def.enum;
    }

    if (def.minimum !== undefined) {
      resolved.minimum = def.minimum;
    }

    if (def.maximum !== undefined) {
      resolved.maximum = def.maximum;
    }

    if (def.properties) {
      for (const [propName, propDef] of Object.entries(def.properties)) {
        resolved.properties![propName] = this.resolveProperty(propDef);
      }
    }

    if (def.additionalProperties) {
      resolved.additionalProperties =
        typeof def.additionalProperties === "boolean"
          ? def.additionalProperties
          : this.resolveProperty(def.additionalProperties);
    }

    this.resolvedTypes.set(typeName, resolved);
    return resolved;
  }

  /**
   * Resolve a property definition, following $refs and nested structures
   */
  private resolveProperty(prop: SchemaProperty): ResolvedProperty {
    // Handle $ref
    if (prop.$ref) {
      const refDef = this.resolveRef(prop.$ref);
      if (refDef) {
        return this.resolveType(prop.$ref.replace("#/$defs/", ""));
      }
    }

    // Handle array type
    if (prop.type === "array" && prop.items) {
      return {
        type: "array",
        description: prop.description,
        items: this.resolveProperty(prop.items),
      };
    }

    // Handle object type with properties
    if (prop.type === "object" && prop.properties) {
      const resolved: ResolvedProperty = {
        type: "object",
        description: prop.description,
        properties: {},
        required: prop.required || [],
      };

      for (const [propName, propDef] of Object.entries(prop.properties)) {
        resolved.properties![propName] = this.resolveProperty(propDef);
      }

      return resolved;
    }

    // Simple type with possible enum
    const result: ResolvedProperty = {
      type: (prop.type as string) || "string",
      title: prop.title,
      description: prop.description,
    };

    if (prop.enum) {
      result.enum = prop.enum;
    }

    if (prop.minimum !== undefined) {
      result.minimum = prop.minimum;
    }

    if (prop.maximum !== undefined) {
      result.maximum = prop.maximum;
    }

    return result;
  }

  /**
   * Check if a property type is an array of objects
   */
  isArrayOfObjects(propDef: ResolvedProperty | null): boolean {
    if (!propDef) return false;
    return (
      propDef.type === "array" &&
      !!propDef.items &&
      (propDef.items.type === "object" || !!propDef.items.properties)
    );
  }

  /**
   * Check if a property type is a simple array (strings, numbers)
   */
  isSimpleArray(propDef: ResolvedProperty | null): boolean {
    if (!propDef) return false;
    return (
      propDef.type === "array" &&
      !!propDef.items &&
      !!propDef.items.type &&
      !propDef.items.properties &&
      propDef.items.type !== "object"
    );
  }

  /**
   * Check if a property has an enum constraint
   */
  hasEnum(propDef: ResolvedProperty | null): boolean {
    if (!propDef) return false;
    return !!propDef.enum && propDef.enum.length > 0;
  }

  /**
   * Check if an array's items have enum constraints
   */
  hasArrayItemEnum(propDef: ResolvedProperty | null): boolean {
    if (!propDef || propDef.type !== "array" || !propDef.items) return false;
    return this.hasEnum(propDef.items);
  }

  /**
   * Get field metadata for UI generation
   */
  getFieldMetadata(propDef: ResolvedProperty | null): {
    type:
      | "string"
      | "integer"
      | "number"
      | "boolean"
      | "object"
      | "array"
      | "array-of-objects"
      | "enum"
      | "array-of-enums";
    required: boolean;
    itemProperties?: Record<string, ResolvedProperty>;
    enum?: string[];
    description?: string;
    minimum?: number;
    maximum?: number;
  } {
    if (!propDef) {
      return { type: "string", required: false };
    }

    // Handle enum type
    if (this.hasEnum(propDef)) {
      return {
        type: "enum",
        required: false,
        enum: propDef.enum,
        description: propDef.description,
      };
    }

    // Handle array of objects
    if (this.isArrayOfObjects(propDef)) {
      return {
        type: "array-of-objects",
        required: false,
        itemProperties: propDef.items?.properties,
        description: propDef.description,
      };
    }

    // Handle array with enum items
    if (this.hasArrayItemEnum(propDef)) {
      return {
        type: "array-of-enums",
        required: false,
        enum: propDef.items?.enum,
        description: propDef.description,
      };
    }

    // Handle simple array
    if (this.isSimpleArray(propDef)) {
      return {
        type: "array",
        required: false,
        description: propDef.description,
      };
    }

    // Handle integer type
    if (propDef.type === "integer") {
      return {
        type: "integer",
        required: false,
        description: propDef.description,
        minimum: propDef.minimum,
        maximum: propDef.maximum,
      };
    }

    // Handle boolean type
    if (propDef.type === "boolean") {
      return {
        type: "boolean",
        required: false,
        description: propDef.description,
      };
    }

    return {
      type:
        (propDef.type as "string" | "number" | "boolean" | "object") ||
        "string",
      required: false,
      description: propDef.description,
    };
  }
}
