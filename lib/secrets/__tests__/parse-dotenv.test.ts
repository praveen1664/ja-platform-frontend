import { describe, it, expect } from "vitest";
import { parseDotenv } from "../parse-dotenv";

describe("parseDotenv", () => {
  it("parses KEY=VALUE lines", () => {
    const { rows, errors } = parseDotenv("A=1\nB=two");
    expect(errors).toEqual([]);
    expect(rows).toEqual([
      { key: "A", value: "1", lineNumber: 1 },
      { key: "B", value: "two", lineNumber: 2 },
    ]);
  });

  it("skips blank lines and # comments", () => {
    const { rows } = parseDotenv("# comment\n\nA=1\n");
    expect(rows).toEqual([{ key: "A", value: "1", lineNumber: 3 }]);
  });

  it("strips an optional export prefix and surrounding quotes", () => {
    const { rows } = parseDotenv(`export A="hello world"\nB='x'`);
    expect(rows).toEqual([
      { key: "A", value: "hello world", lineNumber: 1 },
      { key: "B", value: "x", lineNumber: 2 },
    ]);
  });

  it("reports invalid keys and lines without =", () => {
    const { rows, errors } = parseDotenv("1BAD=x\nnoequals");
    expect(rows).toEqual([]);
    expect(errors).toHaveLength(2);
    expect(errors[0]).toContain("line 1");
    expect(errors[1]).toContain("line 2");
  });
});
