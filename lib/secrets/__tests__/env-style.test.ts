import { describe, it, expect } from "vitest";
import { envChipClasses, envDotClasses } from "../env-style";

describe("envChipClasses", () => {
  it("returns blue classes for dev", () => {
    const cls = envChipClasses("dev");
    expect(cls).toContain("blue");
  });

  it("returns amber classes for staging", () => {
    const cls = envChipClasses("staging");
    expect(cls).toContain("amber");
  });

  it("returns rose classes for prod", () => {
    const cls = envChipClasses("prod");
    expect(cls).toContain("rose");
  });

  it("returns slate classes for unknown env", () => {
    const cls = envChipClasses("canary");
    expect(cls).toContain("slate");
  });
});

describe("envDotClasses", () => {
  it("returns blue dot for dev", () => {
    expect(envDotClasses("dev")).toContain("blue");
  });

  it("returns slate dot for unknown env", () => {
    expect(envDotClasses("unknown")).toContain("slate");
  });
});
