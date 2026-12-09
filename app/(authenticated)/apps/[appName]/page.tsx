import { getAppService, getHttpClient } from "@/lib/services/factory";
import { Alert } from "@/components/ui";
import { AppTabs, ConfigurationTab, ManifestsTab, OverviewTab, PullRequestsTab, RuntimeTab } from "./_components";
import type { GetAppDetailResponse } from "@/lib/types/app.types";
import {
  canWriteApp,
  type AppRbacPolicyResponse,
} from "@/lib/rbac/derive-app-write-permission";

interface AppDetailPageProps {
  params: Promise<{ appName: string }>;
  searchParams: Promise<{
    provider?: string;
    cluster?: string;
    project_id?: string;
  }>;
}

export default async function AppDetailPage({
  params,
  searchParams,
}: AppDetailPageProps) {
  const { appName } = await params;
  const { provider, cluster, project_id } = await searchParams;

  // Decode URL parameters
  const decodedAppName = decodeURIComponent(appName);
  const decodedCluster = cluster ? decodeURIComponent(cluster) : undefined;
  const decodedProvider = provider ? decodeURIComponent(provider) : undefined;
  const decodedProjectId = project_id
    ? decodeURIComponent(project_id)
    : undefined;

  // Validate required params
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

  let appDetail: GetAppDetailResponse["data"] | null = null;
  let error: string | undefined;
  let canWrite = false;

  // Fetch app detail
  try {
    const appService = await getAppService();
    const response = await appService.getAppDetail({
      provider: decodedProvider,
      cluster: decodedCluster,
      project_id: decodedProjectId,
      app_name: decodedAppName,
    });
    appDetail = response.data;
  } catch (err) {
    console.error("[AppDetailPage] Error fetching app detail:", err);
    error =
      err instanceof Error ? err.message : "Failed to load application detail";
  }

  // RBAC check — best-effort, defaults to read-only on failure
  try {
    const httpClient = await getHttpClient();
    const rbac = await httpClient.get<AppRbacPolicyResponse>(
      "/api/v1/rbac/policy",
      {
        // rbac/policy filters by the normalized (underscore) project id;
        // the route param is the dashed slug, so normalize for the filter.
        params: { project: decodedProjectId.replace(/-/g, "_") },
        revalidate: 60,
      }
    );
    canWrite = canWriteApp(rbac, decodedProjectId, decodedCluster);
  } catch {
    // Permission check failure defaults to read-only (safe fallback)
  }

  const tabs = [
    {
      id: "overview",
      label: "Overview",
      content: (
        <OverviewTab
          provider={decodedProvider}
          cluster={decodedCluster}
          project_id={decodedProjectId}
          app_name={decodedAppName}
          canWrite={canWrite}
        />
      ),
    },
    {
      id: "configuration",
      label: "Configuration",
      content: (
        <ConfigurationTab
          provider={decodedProvider}
          cluster={decodedCluster}
          project_id={decodedProjectId}
          app_name={decodedAppName}
          canWrite={canWrite}
        />
      ),
    },
    {
      id: "manifests",
      label: "Manifests",
      content: (
        <ManifestsTab
          provider={decodedProvider}
          cluster={decodedCluster}
          project_id={decodedProjectId}
          app_name={decodedAppName}
        />
      ),
    },
    {
      id: "runtime",
      label: "Runtime",
      content: (
        <RuntimeTab
          provider={decodedProvider}
          cluster={decodedCluster}
          project_id={decodedProjectId}
          app_name={decodedAppName}
        />
      ),
    },
    {
      id: "pull-requests",
      label: "Pull Requests",
      content: (
        <PullRequestsTab
          provider={decodedProvider}
          cluster={decodedCluster}
          project_id={decodedProjectId}
          app_name={decodedAppName}
        />
      ),
    },
  ];

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">{decodedAppName}</h1>
        <p className="mt-1 text-sm text-gray-500">
          {decodedProjectId} &middot; {decodedCluster}
          {decodedProvider ? ` · ${decodedProvider}` : ""}
        </p>
        {!canWrite && appDetail && (
          <p className="mt-2 text-sm text-amber-600">
            You have read-only access to this application.
          </p>
        )}
      </div>

      {/* Error state */}
      {error && (
        <Alert
          type="error"
          title="Error loading application"
          message={error}
          className="mb-6"
        />
      )}

      {/* Tabs */}
      {appDetail && (
        <AppTabs tabs={tabs} defaultTab="overview" />
      )}

      {/* If no detail and no error yet, show nothing (edge case guard) */}
    </main>
  );
}
