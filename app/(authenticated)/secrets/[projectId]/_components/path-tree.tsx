"use client";

// NOTE: The exact shape of `folder.name` (bare segment vs. full path string) is
// confirmed against the live API in Task 12. For now we normalise defensively:
// take the last non-empty segment of folder.name, then append onto currentPath.

/** Returns the parent path of `p`, e.g. "/apps/myapp" → "/apps", "/apps" → "/" */
export function parentPath(p: string): string {
  if (p === "/") return "/";
  const trimmed = p.replace(/\/+$/, ""); // strip trailing slashes
  const idx = trimmed.lastIndexOf("/");
  if (idx <= 0) return "/";
  return trimmed.slice(0, idx);
}

/** Last non-empty path segment of `name`, e.g. "/apps/myapp/" → "myapp". */
export function lastSegment(name: string): string {
  const parts = name.split("/").filter(Boolean);
  return parts[parts.length - 1] ?? "";
}

/**
 * Joins `base` with a single path `segment`, producing a clean path with no
 * trailing slash (except root "/").
 *
 * `segment` may be a bare name ("myapp") or a path-like string ("/apps/myapp/");
 * we always use the last non-empty part. If the segment has no usable part
 * (empty or all-slashes), `base` is returned unchanged.
 */
export function joinPath(base: string, segment: string): string {
  const last = lastSegment(segment);
  if (last === "") return base;
  const normalBase = base === "/" ? "" : base.replace(/\/+$/, "");
  return `${normalBase}/${last}`;
}

interface PathTreeProps {
  currentPath: string; // e.g. "/" or "/apps/myapp"
  folders: { id: string; name: string }[];
  onNavigate: (path: string) => void;
  /** When provided, a delete control is rendered next to each folder. */
  onDeleteFolder?: (folder: { id: string; name: string }) => void;
}

export function PathTree({ currentPath, folders, onNavigate, onDeleteFolder }: PathTreeProps) {
  const showUp = currentPath !== "/";

  return (
    <ul className="space-y-0.5 text-sm">
      {showUp && (
        <li>
          <button
            type="button"
            className="flex w-full items-center gap-1 rounded px-2 py-1 text-gray-500 hover:bg-gray-100"
            onClick={() => onNavigate(parentPath(currentPath))}
            aria-label="Up"
          >
            <span aria-hidden>↑</span>
            <span>..</span>
          </button>
        </li>
      )}
      {folders.map((folder) => {
        const childPath = joinPath(currentPath, folder.name);
        // Show only the last segment so path-like names render cleanly.
        const label = lastSegment(folder.name) || folder.name;
        return (
          <li key={folder.id} className="flex items-center gap-1">
            <button
              type="button"
              className="flex flex-1 items-center gap-1 rounded px-2 py-1 text-gray-700 hover:bg-gray-100"
              onClick={() => onNavigate(childPath)}
            >
              <span aria-hidden>📁</span>
              <span>{label}</span>
            </button>
            {onDeleteFolder && (
              <button
                type="button"
                aria-label="Delete folder"
                className="rounded px-1 py-1 text-gray-400 hover:text-red-600"
                onClick={(e) => {
                  e.stopPropagation();
                  onDeleteFolder(folder);
                }}
              >
                ✕
              </button>
            )}
          </li>
        );
      })}
      {folders.length === 0 && (
        <li className="px-2 py-1 text-gray-400">No folders</li>
      )}
    </ul>
  );
}
