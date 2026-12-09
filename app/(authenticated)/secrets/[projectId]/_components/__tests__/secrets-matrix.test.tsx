// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { SecretsMatrix } from "../secrets-matrix";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/auth", () => ({ auth: vi.fn() }));
vi.mock("@/lib/services/factory", () => ({
  getSecretsService: vi.fn(),
  getHttpClient: vi.fn(),
  getSchemaService: vi.fn(),
}));

afterEach(cleanup);

const baseProps = {
  envColumns: ["dev", "staging", "prod"],
  folderRows: [{ name: "infra", presentIn: ["dev", "prod"] }],
  secretRows: [
    { key: "API_KEY", presentIn: ["dev", "staging"], metaByEnv: {} },
    { key: "DB_PASS", presentIn: ["prod"], metaByEnv: {} },
  ],
  currentPath: "/",
  onNavigate: vi.fn(),
  onOpenCell: vi.fn(),
  onOpenSecret: vi.fn(),
};

describe("SecretsMatrix — header", () => {
  it("renders a column header for each env", () => {
    render(<SecretsMatrix {...baseProps} />);
    expect(screen.getByText("dev")).toBeTruthy();
    expect(screen.getByText("staging")).toBeTruthy();
    expect(screen.getByText("prod")).toBeTruthy();
  });

  it("renders the Name column header", () => {
    render(<SecretsMatrix {...baseProps} />);
    expect(screen.getByText(/name/i)).toBeTruthy();
  });
});

describe("SecretsMatrix — folder rows", () => {
  it("renders folder name as a button", () => {
    render(<SecretsMatrix {...baseProps} />);
    expect(screen.getByRole("button", { name: /infra/i })).toBeTruthy();
  });

  it("clicking a folder name calls onNavigate with the child path", () => {
    const onNavigate = vi.fn();
    render(<SecretsMatrix {...baseProps} onNavigate={onNavigate} currentPath="/" />);
    fireEvent.click(screen.getByRole("button", { name: /infra/i }));
    expect(onNavigate).toHaveBeenCalledWith("/infra");
  });

  it("shows presence icons in envs where folder is present", () => {
    render(<SecretsMatrix {...baseProps} />);
    // infra is present in dev and prod — Check icons with aria-label="present"
    const presentIcons = screen.getAllByLabelText("present");
    // At least 2 present icons for the infra folder (dev + prod)
    expect(presentIcons.length).toBeGreaterThanOrEqual(2);
  });

  it("shows absent icons for envs where folder is not present", () => {
    render(<SecretsMatrix {...baseProps} />);
    // infra is NOT in staging
    const absentIcons = screen.getAllByLabelText("absent");
    expect(absentIcons.length).toBeGreaterThanOrEqual(1);
  });
});

describe("SecretsMatrix — secret rows", () => {
  it("renders secret key as a button in the Name column", () => {
    render(<SecretsMatrix {...baseProps} />);
    expect(screen.getByRole("button", { name: /open api_key/i })).toBeTruthy();
    expect(screen.getByRole("button", { name: /open db_pass/i })).toBeTruthy();
  });

  it("clicking a secret key button calls onOpenSecret with the key", () => {
    const onOpenSecret = vi.fn();
    render(<SecretsMatrix {...baseProps} onOpenSecret={onOpenSecret} />);
    fireEvent.click(screen.getByRole("button", { name: /open api_key/i }));
    expect(onOpenSecret).toHaveBeenCalledWith("API_KEY");
  });

  it("clicking a present secret cell calls onOpenCell with (key, env)", () => {
    const onOpenCell = vi.fn();
    render(<SecretsMatrix {...baseProps} onOpenCell={onOpenCell} />);
    const btn = screen.getByRole("button", { name: /view api_key in dev/i });
    fireEvent.click(btn);
    expect(onOpenCell).toHaveBeenCalledWith("API_KEY", "dev");
  });

  it("absent cell renders no button", () => {
    render(<SecretsMatrix {...baseProps} />);
    // API_KEY is absent in prod → no button with that aria-label
    expect(
      screen.queryByRole("button", { name: /view api_key in prod/i }),
    ).toBeNull();
  });
});

describe("SecretsMatrix — Up row", () => {
  it("shows Up button when currentPath is not root", () => {
    render(<SecretsMatrix {...baseProps} currentPath="/apps" />);
    expect(screen.getByRole("button", { name: /up/i })).toBeTruthy();
  });

  it("clicking Up navigates to parent path", () => {
    const onNavigate = vi.fn();
    render(
      <SecretsMatrix {...baseProps} currentPath="/apps/myapp" onNavigate={onNavigate} />,
    );
    fireEvent.click(screen.getByRole("button", { name: /up/i }));
    expect(onNavigate).toHaveBeenCalledWith("/apps");
  });

  it("does NOT show Up button at root", () => {
    render(<SecretsMatrix {...baseProps} currentPath="/" />);
    expect(screen.queryByRole("button", { name: /up/i })).toBeNull();
  });
});

describe("SecretsMatrix — empty state", () => {
  it("shows empty state message when no rows at all", () => {
    render(
      <SecretsMatrix
        envColumns={["dev"]}
        folderRows={[]}
        secretRows={[]}
        currentPath="/"
        onNavigate={vi.fn()}
        onOpenCell={vi.fn()}
        onOpenSecret={vi.fn()}
      />,
    );
    expect(screen.getByText(/no secrets or folders/i)).toBeTruthy();
  });
});
