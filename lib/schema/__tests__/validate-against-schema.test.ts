import { describe, it, expect } from "vitest";
import { validateAgainstSchema } from "../validate-against-schema";

const schema = {
  $schema: "http://json-schema.org/draft-07/schema#",
  type: "object",
  required: ["name", "value"],
  properties: {
    name: { type: "string", minLength: 1 },
    value: { type: "string" },
  },
  additionalProperties: true,
};

describe("validateAgainstSchema", () => {
  it("returns valid for a conforming object", () => {
    const res = validateAgainstSchema(schema, { name: "K", value: "v" });
    expect(res.valid).toBe(true);
    expect(res.errors).toEqual([]);
  });

  it("returns readable errors for a missing required field", () => {
    const res = validateAgainstSchema(schema, { value: "v" });
    expect(res.valid).toBe(false);
    expect(res.errors.join(" ")).toContain("name");
  });
});
