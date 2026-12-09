// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { PathTree, parentPath, joinPath, lastSegment } from "../path-tree";

afterEach(cleanup);

// --- pure helper unit tests ---

describe("parentPath", () => {
  it("returns / for /apps", () => expect(parentPath("/apps")).toBe("/"));
  it("returns /apps for /apps/myapp", () => expect(parentPath("/apps/myapp")).toBe("/apps"));
  it("returns / for / (no-op)", () => expect(parentPath("/")).toBe("/"));
  it("handles trailing slashes", () => expect(parentPath("/apps/myapp/")).toBe("/apps"));
});

describe("lastSegment", () => {
  it("returns the bare name as-is", () => expect(lastSegment("backend")).toBe("backend"));
  it("returns the last segment of a path-like name", () =>
    expect(lastSegment("/apps/myapp/backend/")).toBe("backend"));
  it("returns empty string for empty or all-slash input", () => {
    expect(lastSegment("")).toBe("");
    expect(lastSegment("///")).toBe("");
  });
});

describe("joinPath", () => {
  it("appends bare segment onto /", () => expect(joinPath("/", "backend")).toBe("/backend"));
  it("appends bare segment onto /apps/myapp", () =>
    expect(joinPath("/apps/myapp", "backend")).toBe("/apps/myapp/backend"));
  it("normalises path-like folder.name", () =>
    expect(joinPath("/apps/myapp", "/apps/myapp/backend/")).toBe("/apps/myapp/backend"));
  it("returns base unchanged for an unusable segment", () => {
    expect(joinPath("/apps", "")).toBe("/apps");
    expect(joinPath("/apps", "///")).toBe("/apps");
  });
});

// --- component tests ---

describe("PathTree", () => {
  it("shows Up button when currentPath is not /", () => {
    const onNavigate = vi.fn();
    render(
      <PathTree
        currentPath="/apps/myapp"
        folders={[]}
        onNavigate={onNavigate}
      />
    );
    const upBtn = screen.getByRole("button", { name: /up/i });
    expect(upBtn).toBeTruthy();
    fireEvent.click(upBtn);
    expect(onNavigate).toHaveBeenCalledWith("/apps");
  });

  it("does not show Up button when currentPath is /", () => {
    render(
      <PathTree currentPath="/" folders={[]} onNavigate={() => {}} />
    );
    expect(screen.queryByRole("button", { name: /up/i })).toBeNull();
  });

  it("clicking a bare-segment folder navigates to the correct child path", () => {
    const onNavigate = vi.fn();
    render(
      <PathTree
        currentPath="/apps/myapp"
        folders={[{ id: "1", name: "backend" }]}
        onNavigate={onNavigate}
      />
    );
    fireEvent.click(screen.getByText("backend"));
    expect(onNavigate).toHaveBeenCalledWith("/apps/myapp/backend");
  });

  it("renders only the last segment as the label for a path-like folder name", () => {
    const onNavigate = vi.fn();
    render(
      <PathTree
        currentPath="/apps/myapp"
        folders={[{ id: "2", name: "/apps/myapp/backend/" }]}
        onNavigate={onNavigate}
      />
    );
    // Label is normalised to the last segment, not the raw path-like string.
    expect(screen.queryByText("/apps/myapp/backend/")).toBeNull();
    fireEvent.click(screen.getByText("backend"));
    expect(onNavigate).toHaveBeenCalledWith("/apps/myapp/backend");
  });

  it("does not render a delete control when onDeleteFolder is not provided", () => {
    render(
      <PathTree
        currentPath="/"
        folders={[{ id: "3", name: "logs" }]}
        onNavigate={() => {}}
      />
    );
    // No delete button should be present
    expect(screen.queryByRole("button", { name: /delete folder|✕/i })).toBeNull();
  });

  it("renders a delete control per folder when onDeleteFolder is provided and calls it without navigating", () => {
    const onNavigate = vi.fn();
    const onDeleteFolder = vi.fn();
    render(
      <PathTree
        currentPath="/"
        folders={[{ id: "4", name: "logs" }]}
        onNavigate={onNavigate}
        onDeleteFolder={onDeleteFolder}
      />
    );
    const deleteBtn = screen.getByRole("button", { name: /delete folder/i });
    expect(deleteBtn).toBeTruthy();
    fireEvent.click(deleteBtn);
    // onDeleteFolder called with the folder object
    expect(onDeleteFolder).toHaveBeenCalledWith({ id: "4", name: "logs" });
    // onNavigate must NOT have been called (click was stopped from propagating)
    expect(onNavigate).not.toHaveBeenCalled();
  });
});
