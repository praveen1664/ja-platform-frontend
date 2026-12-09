"use client";

import { useEffect, useState } from "react";
import { Loader2, ExternalLink } from "lucide-react";
import { Alert } from "@/components/ui";
import type { PullRequestInfo } from "@/lib/types/app.types";
import { fetchPullRequests } from "../actions";

interface PullRequestsTabProps {
  provider?: string;
  cluster: string;
  project_id: string;
  app_name: string;
}

export function PullRequestsTab({
  provider,
  cluster,
  project_id,
  app_name,
}: PullRequestsTabProps) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pullRequests, setPullRequests] = useState<PullRequestInfo[]>([]);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError(null);
      try {
        const res = await fetchPullRequests({
          provider,
          cluster,
          project_id,
          app_name,
        });
        if (!cancelled) {
          setPullRequests(res?.data?.pull_requests ?? []);
        }
      } catch (err) {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : String(err));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [provider, cluster, project_id, app_name]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="h-8 w-8 animate-spin text-gray-400" />
        <span className="ml-3 text-sm text-gray-500">
          Loading pull requests...
        </span>
      </div>
    );
  }

  if (error) {
    return (
      <Alert
        type="error"
        title="Failed to load pull requests"
        message={error}
        className="my-6"
      />
    );
  }

  if (pullRequests.length === 0) {
    return (
      <div className="py-8 text-center text-gray-500">
        No open pull requests
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-gray-200 bg-white shadow-sm overflow-hidden">
      <table className="min-w-full divide-y divide-gray-200">
        <thead className="bg-gray-50">
          <tr>
            <th
              scope="col"
              className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500 w-24"
            >
              #
            </th>
            <th
              scope="col"
              className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500"
            >
              Title
            </th>
            <th scope="col" className="w-10" />
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100 bg-white">
          {pullRequests.map((pr) => (
            <tr key={pr.number} className="hover:bg-gray-50 transition-colors">
              <td className="px-4 py-3 text-sm font-mono text-gray-500 whitespace-nowrap">
                #{pr.number}
              </td>
              <td className="px-4 py-3 text-sm text-gray-900">{pr.title}</td>
              <td className="px-4 py-3 text-right">
                <a
                  href={pr.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center text-blue-600 hover:text-blue-800"
                  aria-label={`Open PR #${pr.number} on GitHub`}
                >
                  <ExternalLink className="h-4 w-4" />
                </a>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
