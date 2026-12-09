import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getAppService } from "@/lib/services/factory";
import { Alert } from "@/components/ui";
import type { PullRequestInfo } from "@/lib/types/app.types";
import { ExternalLink } from "lucide-react";

interface PullRequestsPageProps {
  params: Promise<{ appName: string }>;
  searchParams: Promise<{
    provider?: string;
    cluster?: string;
    project_id?: string;
  }>;
}

export default async function PullRequestsPage({
  params,
  searchParams,
}: PullRequestsPageProps) {
  const { appName } = await params;
  const { provider, cluster, project_id } = await searchParams;

  const decodedAppName = decodeURIComponent(appName);
  const decodedCluster = cluster ? decodeURIComponent(cluster) : undefined;
  const decodedProvider = provider ? decodeURIComponent(provider) : undefined;
  const decodedProjectId = project_id
    ? decodeURIComponent(project_id)
    : undefined;

  // Build back link preserving the same query params
  const backParams = new URLSearchParams();
  if (decodedProvider) backParams.set("provider", decodedProvider);
  if (decodedCluster) backParams.set("cluster", decodedCluster);
  if (decodedProjectId) backParams.set("project_id", decodedProjectId);
  const backHref = `/apps/${encodeURIComponent(decodedAppName)}?${backParams.toString()}`;

  if (!decodedCluster || !decodedProjectId) {
    return (
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <Alert
          type="error"
          title="Missing required parameters"
          message="Both 'cluster' and 'project_id' query parameters are required to load this page."
          className="mb-6"
        />
      </main>
    );
  }

  let pullRequests: PullRequestInfo[] = [];
  let error: string | undefined;

  try {
    const appService = await getAppService();
    const response = await appService.listPullRequests({
      provider: decodedProvider,
      cluster: decodedCluster,
      project_id: decodedProjectId,
      app_name: decodedAppName,
    });
    pullRequests = response?.data?.pull_requests ?? [];
  } catch (err) {
    console.error("[PullRequestsPage] Error fetching pull requests:", err);
    error =
      err instanceof Error ? err.message : "Failed to load pull requests";
  }

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Back link */}
      <div className="mb-6">
        <Link
          href={backHref}
          className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to {decodedAppName}
        </Link>
      </div>

      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">Pull Requests</h1>
        <p className="mt-1 text-sm text-gray-500">
          {decodedProjectId} &middot; {decodedCluster}
          {decodedProvider ? ` · ${decodedProvider}` : ""}
        </p>
      </div>

      {/* Error state */}
      {error && (
        <Alert
          type="error"
          title="Failed to load pull requests"
          message={error}
          className="mb-6"
        />
      )}

      {/* PR list */}
      {!error && pullRequests.length === 0 && (
        <div className="py-8 text-center text-gray-500">
          No open pull requests
        </div>
      )}

      {!error && pullRequests.length > 0 && (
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
                <tr
                  key={pr.number}
                  className="hover:bg-gray-50 transition-colors"
                >
                  <td className="px-4 py-3 text-sm font-mono text-gray-500 whitespace-nowrap">
                    #{pr.number}
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-900">
                    {pr.title}
                  </td>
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
      )}
    </main>
  );
}
