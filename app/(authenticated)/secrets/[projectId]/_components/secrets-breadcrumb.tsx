"use client";

import React, { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { fetchSecretsProjects, fetchFolderSiblings } from "../../actions";

interface SecretsBreadcrumbProps {
  projectId: string;
  projectName?: string;
  currentPath: string;
  envColumns: string[];
  onNavigateProject: (slug: string) => void;
  onNavigatePath: (path: string) => void;
}

type DropdownState = {
  index: number;
  items: { label: string; slug?: string; isCurrent: boolean }[];
  loading: boolean;
} | null;

export function SecretsBreadcrumb({
  projectId,
  projectName,
  currentPath,
  envColumns,
  onNavigateProject,
  onNavigatePath,
}: SecretsBreadcrumbProps): React.JSX.Element {
  const [dropdown, setDropdown] = useState<DropdownState>(null);
  // Cache: key is "project" | "path:{parentPath}" → items
  const cache = useRef<Map<string, { label: string; slug?: string; isCurrent: boolean }[]>>(
    new Map(),
  );
  const containerRef = useRef<HTMLElement>(null);

  // Build segment list: [projectSegment, ...pathSegments]
  const pathSegments = useMemo(
    () => (currentPath === "/" ? [] : currentPath.split("/").filter(Boolean)),
    [currentPath],
  );

  // Close on outside click or Escape
  useEffect(() => {
    if (!dropdown) return;

    function handleClick(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setDropdown(null);
      }
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") setDropdown(null);
    }
    document.addEventListener("mousedown", handleClick);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleClick);
      document.removeEventListener("keydown", handleKey);
    };
  }, [dropdown]);

  const toggleProjectDropdown = useCallback(async () => {
    // If already open at index 0, close
    if (dropdown?.index === 0) {
      setDropdown(null);
      return;
    }
    const cacheKey = "project";
    const cached = cache.current.get(cacheKey);
    if (cached) {
      setDropdown({ index: 0, items: cached, loading: false });
      return;
    }
    // Show loading, then fetch
    setDropdown({ index: 0, items: [], loading: true });
    try {
      const { projects } = await fetchSecretsProjects();
      const items = projects.map((p) => ({
        label: p.name,
        slug: p.slug,
        isCurrent: p.id === projectId || p.slug === projectId,
      }));
      cache.current.set(cacheKey, items);
      setDropdown({ index: 0, items, loading: false });
    } catch {
      setDropdown({ index: 0, items: [], loading: false });
    }
  }, [dropdown, projectId]);

  const togglePathDropdown = useCallback(
    async (segIndex: number) => {
      // segIndex is 1-based in the overall segments (0 = project)
      // So pathSegments[segIndex - 1] is this segment
      const dropdownIndex = segIndex; // 1..N
      if (dropdown?.index === dropdownIndex) {
        setDropdown(null);
        return;
      }
      // Parent path is the path built from pathSegments[0..segIndex-2]
      // e.g. segIndex=1 (first path seg) → parent is "/"
      //      segIndex=2 (second path seg) → parent is "/pathSegments[0]"
      const parentParts = pathSegments.slice(0, segIndex - 1);
      const parentPath = parentParts.length === 0 ? "/" : "/" + parentParts.join("/");

      const cacheKey = `path:${parentPath}`;
      const cached = cache.current.get(cacheKey);
      if (cached) {
        setDropdown({ index: dropdownIndex, items: cached, loading: false });
        return;
      }
      setDropdown({ index: dropdownIndex, items: [], loading: true });
      try {
        const names = await fetchFolderSiblings(projectId, parentPath, envColumns);
        const currentSegName = pathSegments[segIndex - 1];
        const items = names.map((name) => ({
          label: name,
          isCurrent: name === currentSegName,
        }));
        cache.current.set(cacheKey, items);
        setDropdown({ index: dropdownIndex, items, loading: false });
      } catch {
        setDropdown({ index: dropdownIndex, items: [], loading: false });
      }
    },
    [dropdown, pathSegments, projectId, envColumns],
  );

  function handleProjectItemClick(slug: string) {
    setDropdown(null);
    onNavigateProject(slug);
  }

  function handlePathItemClick(segIndex: number, folderName: string) {
    setDropdown(null);
    // Parent path for this segment
    const parentParts = pathSegments.slice(0, segIndex - 1);
    const parentPath = parentParts.length === 0 ? "/" : "/" + parentParts.join("/");
    const joined =
      parentPath === "/" ? `/${folderName}` : `${parentPath}/${folderName}`;
    onNavigatePath(joined);
  }

  return (
    <nav
      ref={containerRef}
      aria-label="Path"
      className="relative flex items-center gap-0.5 text-sm"
    >
      {/* Project segment */}
      <div className="relative">
        <button
          type="button"
          aria-expanded={dropdown?.index === 0}
          aria-haspopup="listbox"
          className="flex items-center gap-0.5 rounded px-1.5 py-1 font-medium text-slate-900 hover:bg-slate-100 hover:text-blue-600"
          onClick={() => void toggleProjectDropdown()}
        >
          <span>{projectName ?? projectId}</span>
          <ChevronDown className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
        </button>
        {dropdown?.index === 0 && (
          <DropdownMenu
            loading={dropdown.loading}
            items={dropdown.items}
            onSelect={(item) => {
              if (item.slug) handleProjectItemClick(item.slug);
            }}
          />
        )}
      </div>

      {/* Path segments */}
      {pathSegments.map((seg, i) => {
        const segmentDropdownIndex = i + 1;
        return (
          <React.Fragment key={`${seg}-${i}`}>
            <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
            <div className="relative">
              <button
                type="button"
                aria-expanded={dropdown?.index === segmentDropdownIndex}
                aria-haspopup="listbox"
                className="flex items-center gap-0.5 rounded px-1.5 py-1 text-slate-700 hover:bg-slate-100 hover:text-blue-600"
                onClick={() => void togglePathDropdown(segmentDropdownIndex)}
              >
                <span>{seg}</span>
                <ChevronDown className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              </button>
              {dropdown?.index === segmentDropdownIndex && (
                <DropdownMenu
                  loading={dropdown.loading}
                  items={dropdown.items}
                  onSelect={(item) => handlePathItemClick(segmentDropdownIndex, item.label)}
                />
              )}
            </div>
          </React.Fragment>
        );
      })}
    </nav>
  );
}

// --- Internal sub-components ---

interface DropdownItem {
  label: string;
  slug?: string;
  isCurrent: boolean;
}

function DropdownMenu({
  loading,
  items,
  onSelect,
}: {
  loading: boolean;
  items: DropdownItem[];
  onSelect: (item: DropdownItem) => void;
}) {
  return (
    <ul
      role="listbox"
      className="absolute left-0 top-full z-50 mt-1 min-w-[10rem] rounded-lg border border-slate-200 bg-white py-1 shadow-lg"
    >
      {loading && (
        <li className="px-3 py-1.5 text-xs text-slate-400" aria-live="polite">
          Loading…
        </li>
      )}
      {!loading && items.length === 0 && (
        <li className="px-3 py-1.5 text-xs text-slate-400">No items</li>
      )}
      {!loading &&
        items.map((item) => (
          <li key={item.slug ?? item.label} role="option" aria-selected={item.isCurrent}>
            <button
              type="button"
              className={`w-full px-3 py-1.5 text-left text-sm hover:bg-slate-50 ${
                item.isCurrent ? "bg-slate-100 font-medium text-blue-600" : "text-slate-700"
              }`}
              onClick={() => onSelect(item)}
            >
              {item.label}
            </button>
          </li>
        ))}
    </ul>
  );
}
