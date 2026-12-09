"use client";

import React, { useEffect, useState } from "react";
import { Loader2, RefreshCw } from "lucide-react";
import { Alert } from "@/components/ui";
import type { AppStatusResponse, Release } from "@/lib/types/app.types";
import {
  fetchAppStatus,
  fetchReleases,
  syncApplication,
} from "../actions";

interface OverviewTabProps {
  provider?: string;
  cluster: string;
  project_id: string;
  app_name: string;
  canWrite: boolean;
}

type SyncStatus = "Synced" | "OutOfSync" | "Unknown" | string;
type HealthStatus = "Healthy" | "Degraded" | "Progressing" | "Missing" | string;

function SyncStatusBadge({ status }: { status: SyncStatus }) {
  const styles: Record<string, string> = {
    Synced: "bg-green-100 text-green-800 border-green-200",
    OutOfSync: "bg-yellow-100 text-yellow-800 border-yellow-200",
    Unknown: "bg-gray-100 text-gray-600 border-gray-200",
  };
  const cls = styles[status] ?? styles.Unknown;
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${cls}`}
    >
      {status}
    </span>
  );
}

function HealthStatusBadge({ status }: { status: HealthStatus }) {
  const styles: Record<string, string> = {
    Healthy: "bg-green-100 text-green-800 border-green-200",
    Degraded: "bg-red-100 text-red-800 border-red-200",
    Progressing: "bg-blue-100 text-blue-800 border-blue-200",
    Missing: "bg-gray-100 text-gray-600 border-gray-200",
  };
  const cls = styles[status] ?? "bg-gray-100 text-gray-600 border-gray-200";
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${cls}`}
    >
      {status}
    </span>
  );
}

function truncateSha(sha: string): string {
  if (!sha) return "—";
  return sha.length > 8 ? sha.slice(0, 8) : sha;
}

export function OverviewTab({
  provider,
  cluster,
  project_id,
  app_name,
  canWrite,
}: OverviewTabProps) {
  const params = { provider, cluster, project_id, app_name };

  const [statusLoading, setStatusLoading] = useState(true);
  const [releasesLoading, setReleasesLoading] = useState(true);

  const [statusData, setStatusData] = useState<AppStatusResponse["data"] | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [statusUnavailable, setStatusUnavailable] = useState(false);
  const [statusNotDeployed, setStatusNotDeployed] = useState(false);

  const [releases, setReleases] = useState<Release[]>([]);
  const [releasesError, setReleasesError] = useState<string | null>(null);

  const [dryRun, setDryRun] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncResult, setSyncResult] = useState<{
    status: string;
    message: string;
    revision: string;
  } | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [syncNotDeployed, setSyncNotDeployed] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function loadStatus() {
      setStatusLoading(true);
      setStatusError(null);
      setStatusUnavailable(false);
      setStatusNotDeployed(false);
      try {
        const res = await fetchAppStatus(params);
        if (cancelled) return;
        if ("notFound" in res) {
          setStatusNotDeployed(true);
        } else {
          setStatusData(res.data);
        }
      } catch (err) {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : String(err);
        // 501 = feature not available on this backend
        if (msg.includes("501") || msg.toLowerCase().includes("not implemented")) {
          setStatusUnavailable(true);
        } else {
          setStatusError(msg);
        }
      } finally {
        if (!cancelled) setStatusLoading(false);
      }
    }

    async function loadReleases() {
      setReleasesLoading(true);
      setReleasesError(null);
      try {
        const res = await fetchReleases(params);
        if (!cancelled) setReleases(res.data.releases ?? []);
      } catch (err) {
        if (!cancelled) {
          setReleasesError(err instanceof Error ? err.message : String(err));
        }
      } finally {
        if (!cancelled) setReleasesLoading(false);
      }
    }

    loadStatus();
    loadReleases();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [provider, cluster, project_id, app_name]);

  async function handleSync() {
    setSyncing(true);
    setSyncResult(null);
    setSyncError(null);
    setSyncNotDeployed(false);
    try {
      const res = await syncApplication(params, dryRun);
      if ("notFound" in res) {
        setSyncNotDeployed(true);
      } else {
        setSyncResult(res.data);
      }
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : String(err));
    } finally {
      setSyncing(false);
    }
  }

  return (
    <div className="space-y-8">
      {/* Status section */}
      <section>
        <h2 className="mb-4 text-base font-semibold text-gray-900">Status</h2>

        {statusLoading && (
          <div className="flex items-center gap-2 text-sm text-gray-500">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading status…
          </div>
        )}

        {!statusLoading && statusUnavailable && (
          <div className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-700">
            Status information is not available for this application.
          </div>
        )}

        {!statusLoading && statusNotDeployed && (
          <div className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-700">
            This application has no active ArgoCD-managed release, so there is
            no deployment status to show. It may hold only static resources or
            have been decommissioned.
          </div>
        )}

        {!statusLoading && statusError && (
          <Alert
            type="error"
            title="Failed to load status"
            message={statusError}
          />
        )}

        {!statusLoading && !statusUnavailable && !statusNotDeployed && !statusError && statusData && (
          <div className="rounded-lg border border-gray-200 bg-white shadow-sm overflow-hidden">
            <dl className="divide-y divide-gray-100">
              <div className="flex items-center justify-between px-6 py-4">
                <dt className="text-sm font-medium text-gray-500">Sync status</dt>
                <dd>
                  <SyncStatusBadge status={statusData.sync_status} />
                </dd>
              </div>
              <div className="flex items-center justify-between px-6 py-4">
                <dt className="text-sm font-medium text-gray-500">Health</dt>
                <dd>
                  <HealthStatusBadge status={statusData.health_status} />
                </dd>
              </div>
              <div className="flex items-center justify-between px-6 py-4">
                <dt className="text-sm font-medium text-gray-500">Revision</dt>
                <dd>
                  <code className="rounded bg-gray-100 px-2 py-0.5 text-xs font-mono text-gray-800">
                    {truncateSha(statusData.revision)}
                  </code>
                </dd>
              </div>
            </dl>
          </div>
        )}
      </section>

      {/* Releases section */}
      <section>
        <h2 className="mb-4 text-base font-semibold text-gray-900">Helm Releases</h2>

        {releasesLoading && (
          <div className="flex items-center gap-2 text-sm text-gray-500">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading releases…
          </div>
        )}

        {!releasesLoading && releasesError && (
          <Alert
            type="error"
            title="Failed to load releases"
            message={releasesError}
          />
        )}

        {!releasesLoading && !releasesError && releases.length === 0 && (
          <p className="text-sm text-gray-500">No Helm releases found.</p>
        )}

        {!releasesLoading && !releasesError && releases.length > 0 && (
          <div className="overflow-hidden rounded-lg border border-gray-200 bg-white shadow-sm">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                    Release
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                    Chart
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                    Version
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 bg-white">
                {releases.map((release) => (
                  <tr key={release.name} className="hover:bg-gray-50 transition-colors">
                    <td className="whitespace-nowrap px-6 py-4 text-sm font-medium text-gray-900">
                      {release.name}
                    </td>
                    <td className="whitespace-nowrap px-6 py-4 text-sm text-gray-600">
                      {release.chart_name}
                    </td>
                    <td className="whitespace-nowrap px-6 py-4 text-sm text-gray-600">
                      <code className="rounded bg-gray-100 px-2 py-0.5 text-xs font-mono">
                        {release.chart_version}
                      </code>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Actions section — write-only */}
      {canWrite && (
        <section>
          <h2 className="mb-4 text-base font-semibold text-gray-900">Actions</h2>

          <div className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm">
            <div className="flex items-center gap-6">
              <button
                onClick={handleSync}
                disabled={syncing}
                className="inline-flex items-center gap-2 rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 transition-colors"
              >
                {syncing ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <RefreshCw className="h-4 w-4" />
                )}
                {syncing ? "Syncing…" : dryRun ? "Dry Run" : "Sync"}
              </button>

              <label className="flex cursor-pointer items-center gap-2 text-sm text-gray-700">
                <input
                  type="checkbox"
                  checked={dryRun}
                  onChange={(e) => setDryRun(e.target.checked)}
                  className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                />
                Dry run
              </label>
            </div>

            {/* Sync feedback */}
            {syncError && (
              <div className="mt-4">
                <Alert type="error" title="Sync failed" message={syncError} />
              </div>
            )}

            {syncNotDeployed && !syncError && (
              <div className="mt-4 rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-700">
                This application has no active ArgoCD-managed release, so there
                is nothing to sync.
              </div>
            )}

            {syncResult && !syncError && (
              <div className="mt-4 rounded-lg border border-green-200 bg-green-50 px-4 py-3">
                <p className="text-sm font-medium text-green-800">
                  {syncResult.status}
                  {syncResult.revision && (
                    <span className="ml-2 font-mono text-xs">
                      @ {truncateSha(syncResult.revision)}
                    </span>
                  )}
                </p>
                {syncResult.message && (
                  <p className="mt-1 text-sm text-green-700">{syncResult.message}</p>
                )}
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
