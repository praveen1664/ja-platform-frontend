"use client";

import { useState, useMemo, useEffect, useCallback, useTransition } from "react";
import Link from "next/link";
import {
  LayoutGrid,
  Cloud,
  Server,
  ChevronDown,
  ChevronRight,
  Plus,
} from "lucide-react";
import { SearchInput } from "@/components/ui";
import { refreshApps } from "../actions";
import type { App } from "@/lib/types/app.types";

interface AppListProps {
  apps: App[];
}

interface GroupInfo {
  name: string;
  apps: App[];
  providers: string[];
  clusters: string[];
}

const REFRESH_INTERVAL_MS = 60_000;

function getProviderColor(provider: string) {
  const colors: Record<string, string> = {
    aws: "bg-orange-100 text-orange-800 border-orange-300",
    gcp: "bg-blue-100 text-blue-800 border-blue-300",
    azure: "bg-cyan-100 text-cyan-800 border-cyan-300",
    ovh: "bg-blue-100 text-blue-800 border-blue-300",
  };
  return (
    colors[provider.toLowerCase()] ||
    "bg-gray-100 text-gray-800 border-gray-300"
  );
}

export function AppList({ apps: initialApps }: AppListProps) {
  const [apps, setApps] = useState(initialApps);
  const [search, setSearch] = useState("");
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set());
  const [, startTransition] = useTransition();

  // Sync with server-provided props on navigation
  useEffect(() => {
    setApps(initialApps);
  }, [initialApps]);

  // Background refresh every 60s
  useEffect(() => {
    const id = setInterval(() => {
      startTransition(async () => {
        try {
          const freshApps = await refreshApps();
          const sorted = [...freshApps].sort((a, b) =>
            a.name.localeCompare(b.name)
          );
          setApps(sorted);
        } catch {
          // Silently ignore refresh failures; stale data is acceptable
        }
      });
    }, REFRESH_INTERVAL_MS);
    return () => clearInterval(id);
  }, []);

  // Build groups from current apps
  const groups: GroupInfo[] = useMemo(() => {
    const map = new Map<string, App[]>();
    for (const app of apps) {
      const key = app.group || "ungrouped";
      const list = map.get(key);
      if (list) {
        list.push(app);
      } else {
        map.set(key, [app]);
      }
    }
    return Array.from(map.entries())
      .map(([name, groupApps]) => ({
        name,
        apps: groupApps,
        providers: Array.from(new Set(groupApps.map((a) => a.provider))).sort(),
        clusters: Array.from(new Set(groupApps.map((a) => a.cluster))).sort(),
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [apps]);

  // Client-side search across all apps
  const searchResults = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return null;
    return apps.filter(
      (app) =>
        app.name.toLowerCase().includes(q) ||
        app.group.toLowerCase().includes(q) ||
        app.cluster.toLowerCase().includes(q) ||
        app.provider.toLowerCase().includes(q)
    );
  }, [apps, search]);

  const isSearching = search.trim().length > 0;

  const toggleGroup = useCallback((groupName: string) => {
    setExpandedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(groupName)) {
        next.delete(groupName);
      } else {
        next.add(groupName);
      }
      return next;
    });
  }, []);

  // Empty state
  if (apps.length === 0) {
    return (
      <div className="rounded-lg border-2 border-dashed border-gray-300 bg-gray-50 p-12 text-center">
        <LayoutGrid className="mx-auto h-12 w-12 text-gray-400" />
        <h3 className="mt-4 text-lg font-medium text-gray-900">No apps yet</h3>
        <p className="mt-2 text-sm text-gray-600">
          No applications have been deployed yet.
        </p>
        <Link
          href="/apps/new"
          className="mt-4 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
        >
          <Plus className="h-4 w-4" />
          Create your first app
        </Link>
      </div>
    );
  }

  return (
    <>
      {/* Search */}
      <div className="mb-6">
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search apps by name, group, cluster, or provider..."
        />
      </div>

      {/* Summary */}
      <div className="mb-4">
        <p className="text-sm text-gray-600">
          {isSearching
            ? `${searchResults?.length ?? 0} result${(searchResults?.length ?? 0) !== 1 ? "s" : ""} for "${search.trim()}"`
            : `${apps.length} app${apps.length !== 1 ? "s" : ""} in ${groups.length} group${groups.length !== 1 ? "s" : ""}`}
        </p>
      </div>

      {isSearching ? (
        /* Flat filtered list when searching */
        searchResults && searchResults.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {searchResults.map((app) => (
              <AppCard key={appKey(app)} app={app} />
            ))}
          </div>
        ) : (
          <div className="rounded-lg border-2 border-dashed border-gray-300 bg-gray-50 p-12 text-center">
            <LayoutGrid className="mx-auto h-12 w-12 text-gray-400" />
            <h3 className="mt-4 text-lg font-medium text-gray-900">
              No apps found
            </h3>
            <p className="mt-2 text-sm text-gray-600">
              No apps match &ldquo;{search.trim()}&rdquo;.
            </p>
            <button
              onClick={() => setSearch("")}
              className="mt-4 inline-flex items-center rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 shadow-sm hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
            >
              Clear search
            </button>
          </div>
        )
      ) : (
        /* Group cards when not searching */
        <div className="space-y-4">
          {groups.map((group) => {
            const isExpanded = expandedGroups.has(group.name);
            return (
              <div
                key={group.name}
                className="rounded-lg border border-gray-200 bg-white shadow-sm"
              >
                {/* Group header */}
                <button
                  onClick={() => toggleGroup(group.name)}
                  className="flex w-full items-center justify-between p-5 text-left transition-colors hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-blue-500"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-3">
                      {isExpanded ? (
                        <ChevronDown className="h-5 w-5 shrink-0 text-gray-400" />
                      ) : (
                        <ChevronRight className="h-5 w-5 shrink-0 text-gray-400" />
                      )}
                      <h3 className="truncate text-lg font-semibold text-gray-900">
                        {group.name}
                      </h3>
                      <span className="shrink-0 rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-medium text-gray-600">
                        {group.apps.length} app
                        {group.apps.length !== 1 ? "s" : ""}
                      </span>
                    </div>
                    <div className="ml-8 mt-2 flex flex-wrap items-center gap-2">
                      {group.providers.map((p) => (
                        <span
                          key={p}
                          className={`inline-flex items-center rounded border px-2 py-0.5 text-xs font-semibold uppercase ${getProviderColor(p)}`}
                        >
                          <Cloud className="mr-1 h-3 w-3" />
                          {p}
                        </span>
                      ))}
                      <span className="inline-flex items-center text-xs text-gray-500">
                        <Server className="mr-1 h-3 w-3" />
                        {group.clusters.length} cluster
                        {group.clusters.length !== 1 ? "s" : ""}
                      </span>
                    </div>
                  </div>
                </button>

                {/* Expanded app list */}
                {isExpanded && (
                  <div className="border-t border-gray-200 bg-gray-50 p-5">
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                      {group.apps.map((app) => (
                        <AppCard key={appKey(app)} app={app} />
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}

/* ------------------------------------------------------------------ */
/*  Helpers                                                           */
/* ------------------------------------------------------------------ */

function appKey(app: App) {
  return `${app.name}-${app.project_id}-${app.cluster}-${app.provider}`;
}

function AppCard({ app }: { app: App }) {
  const href = `/apps/${encodeURIComponent(app.name)}?provider=${encodeURIComponent(app.provider)}&cluster=${encodeURIComponent(app.cluster)}&project_id=${encodeURIComponent(app.project_id)}`;

  return (
    <Link
      href={href}
      className="group block rounded-lg border border-gray-200 bg-white p-5 shadow-sm transition-all hover:border-blue-300 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
    >
      <div className="flex items-start justify-between">
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-base font-semibold text-gray-900 group-hover:text-blue-700">
            {app.name}
          </h3>
          <p className="mt-0.5 truncate text-sm text-gray-500">{app.project_id}</p>
        </div>
        <span
          className={`ml-3 shrink-0 rounded border px-2 py-0.5 text-xs font-semibold uppercase ${getProviderColor(app.provider)}`}
        >
          {app.provider}
        </span>
      </div>

      <div className="mt-3 flex items-center gap-2 text-xs text-gray-500">
        <Server className="h-3.5 w-3.5 shrink-0" />
        <span className="truncate">{app.cluster}</span>
      </div>

      {app.releases && app.releases.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1">
          {app.releases.map((release) => (
            <span
              key={release.name}
              className="inline-block rounded bg-gray-100 px-1.5 py-0.5 text-xs text-gray-600"
            >
              {release.chart_name}
            </span>
          ))}
        </div>
      )}
    </Link>
  );
}
