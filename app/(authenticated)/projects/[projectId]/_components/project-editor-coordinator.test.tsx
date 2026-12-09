// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { ProjectEditorCoordinator } from "./project-editor-coordinator";
import type { SchemaDefinition } from "@/lib/schema/project-schema-parser";

// Server action used on save; must be mocked in the jsdom environment.
vi.mock("../actions", () => ({
  createPullRequest: vi.fn(),
}));

const schema: SchemaDefinition = {
  $defs: {
    RoleConfig: {
      type: "object",
      properties: {
        aws: {
          type: "object",
          properties: { account_id: { type: "string" } },
        },
      },
    },
    LiteLLMServiceAccount: {
      type: "object",
      properties: {
        service_account_id: { type: "string" },
        infisical_env_slug: { type: "string" },
      },
    },
    LiteLLM: {
      type: "object",
      properties: {
        max_budget: { type: "number" },
        service_accounts: {
          type: "object",
          additionalProperties: { $ref: "#/$defs/LiteLLMServiceAccount" },
        },
      },
    },
  },
  properties: {
    roles: {
      type: "object",
      additionalProperties: { $ref: "#/$defs/RoleConfig" },
    },
    litellm: { $ref: "#/$defs/LiteLLM" },
  },
};

function renderEditor(fileContent: string) {
  return render(
    <ProjectEditorCoordinator
      projectId="ja"
      projectName="Ja"
      filePath="config/project_ja.yaml"
      fileContent={fileContent}
      schema={schema}
    />
  );
}

const READONLY_TITLE = /Read-only: this configuration can't be edited safely yet/i;

afterEach(() => cleanup());

describe("ProjectEditorCoordinator round-trip guard", () => {
  it("does not show the read-only banner for a file that round-trips losslessly", () => {
    const yaml = [
      "roles:",
      "  admin:",
      "    aws:",
      '      account_id: "123456"',
      "",
    ].join("\n");

    renderEditor(yaml);

    expect(screen.queryByText(READONLY_TITLE)).not.toBeInTheDocument();
  });

  it("shows the read-only banner when the file would lose content on save", () => {
    // Map keys indented at an unexpected step (+4 from the section header
    // instead of +2) aren't modeled by the parser, so entries are dropped on
    // round-trip -> not round-trip safe. (Standalone comments and irregular
    // child indentation are now preserved; see JA-2927.)
    const yaml = [
      "roles:",
      "    admin:",
      "      aws:",
      '        account_id: "123456"',
      "",
    ].join("\n");

    renderEditor(yaml);

    expect(screen.getByText(READONLY_TITLE)).toBeInTheDocument();
  });

  it("renders a section with a verbatim-captured nested map without crashing", () => {
    // litellm.service_accounts is a nested map the parser keeps verbatim
    // (value: null). This file round-trips, so the editor renders it fully;
    // guard against the section editor choking on the null value.
    const yaml = [
      "roles:",
      "  admin:",
      "    aws:",
      '      account_id: "123456"',
      "",
      "litellm:",
      "  max_budget: 1500",
      "  service_accounts:",
      "    ja-shared-dev:",
      "      service_account_id: ja-shared-dev",
      "      infisical_env_slug: dev",
      "",
    ].join("\n");

    renderEditor(yaml);

    // Editable (round-trips), so no read-only banner and it rendered fine.
    expect(screen.queryByText(READONLY_TITLE)).not.toBeInTheDocument();
  });
});
