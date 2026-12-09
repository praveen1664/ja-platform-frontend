import Ajv, { type ErrorObject } from "ajv";
import type { JSONSchema } from "@/lib/services/schema-service";

export function validateAgainstSchema(
  schema: JSONSchema,
  data: unknown,
): { valid: boolean; errors: string[] } {
  // strict off + allErrors so backend draft-07 schemas validate verbatim and
  // we collect every error.
  const ajv = new Ajv({ allErrors: true, strict: false });
  const validate = ajv.compile(schema as object);
  const valid = validate(data) as boolean;
  const errors = (validate.errors ?? []).map(formatError);
  return { valid, errors };
}

function formatError(e: ErrorObject): string {
  const path = e.instancePath || "(root)";
  if (e.keyword === "required") {
    return `${path}: missing required property "${(e.params as { missingProperty: string }).missingProperty}"`;
  }
  return `${path}: ${e.message ?? "invalid"}`;
}
