import { HttpClient, httpClient } from "@/lib/http";
import { serviceCall } from "./service-utils";
import type {
  ListAppsResponse,
  GetAppDetailResponse,
  AppStatusResponse,
  ListReleasesResponse,
  ReleaseValuesResponse,
  GetFilesResponse,
  ListPodsResponse,
  ListEventsResponse,
  InspectManifestsResponse,
  ListPullRequestsResponse,
  PRResult,
  AppQueryParams,
  ListAppsQueryParams,
} from "@/lib/types/app.types";

function buildAppParams(params: AppQueryParams): Record<string, string> {
  return {
    ...(params.provider && { provider: params.provider }),
    cluster: params.cluster,
    project_id: params.project_id,
    app_name: params.app_name,
  };
}

/**
 * App Service
 * Handles all app-related API calls against the deploy API
 */
export class AppService {
  private readonly endpoints = {
    APPS: "/api/v1/deploy/apps",
    APP_DETAIL: "/api/v1/deploy/apps/detail",
    APP_VALUES: "/api/v1/deploy/apps/values",
    APP_SYNC: "/api/v1/deploy/apps/sync",
    APP_STATUS: "/api/v1/deploy/apps/status",
    APP_FILES: "/api/v1/deploy/apps/files",
    APP_RELEASES: "/api/v1/deploy/apps/releases",
    APP_RELEASE_VALUES: "/api/v1/deploy/apps/releases/values",
    APP_INSPECT: "/api/v1/deploy/apps/inspect",
    APP_PODS: "/api/v1/deploy/apps/pods",
    APP_DESCRIBE: "/api/v1/deploy/apps/describe",
    APP_LOGS: "/api/v1/deploy/apps/logs",
    APP_EVENTS: "/api/v1/deploy/apps/events",
    APP_PULL_REQUESTS: "/api/v1/k8s/apps/pull-requests",
  } as const;

  private client: HttpClient;

  constructor(client?: HttpClient) {
    this.client = client || httpClient;
  }

  /**
   * Fetch all apps, optionally filtered
   */
  async listApps(params?: ListAppsQueryParams): Promise<ListAppsResponse> {
    return serviceCall("fetch apps", async () => {
      const queryParams: Record<string, string> = {};
      if (params?.group) queryParams.group = params.group;
      if (params?.cluster) queryParams.cluster = params.cluster;
      if (params?.project_id) queryParams.project_id = params.project_id;
      if (params?.provider) queryParams.provider = params.provider;
      return this.client.get<ListAppsResponse>(this.endpoints.APPS, {
        params: queryParams,
        revalidate: 60,
      });
    });
  }

  /**
   * Fetch detail for a single app
   */
  async getAppDetail(params: AppQueryParams): Promise<GetAppDetailResponse> {
    return serviceCall("fetch app detail", async () => {
      return this.client.get<GetAppDetailResponse>(this.endpoints.APP_DETAIL, {
        params: buildAppParams(params),
        revalidate: 30,
      });
    });
  }

  /**
   * Fetch live sync/health status for an app (no cache)
   */
  async getAppStatus(params: AppQueryParams): Promise<AppStatusResponse> {
    return serviceCall("fetch app status", async () => {
      return this.client.get<AppStatusResponse>(this.endpoints.APP_STATUS, {
        params: buildAppParams(params),
        revalidate: 0,
      });
    });
  }

  /**
   * Trigger an ArgoCD sync for an app
   */
  async syncApp(
    params: AppQueryParams,
    dryRun = false
  ): Promise<{ data: { status: string; message: string; revision: string } }> {
    return serviceCall("sync app", async () => {
      return this.client.post(this.endpoints.APP_SYNC, {
        ...buildAppParams(params),
        dry_run: dryRun,
      });
    });
  }

  /**
   * Fetch files for an app (all files or a specific subset)
   */
  async getFiles(
    params: AppQueryParams,
    files?: string[]
  ): Promise<GetFilesResponse> {
    return serviceCall("fetch app files", async () => {
      const queryParams: Record<string, string> = {
        ...buildAppParams(params),
        ...(files ? { file: files.join(",") } : { all: "true" }),
        // Request raw file text: the config editor renders `content`, but the
        // API returns flattened `values[]` (empty content) for structured files
        // unless raw is set. See JA-2893.
        raw: "true",
      };
      return this.client.get<GetFilesResponse>(this.endpoints.APP_FILES, {
        params: queryParams,
        revalidate: 30,
      });
    });
  }

  /**
   * Update a file via PR
   */
  async updateFile(body: {
    provider?: string;
    cluster: string;
    project_id: string;
    app_name: string;
    file: string;
    content?: string;
    set?: Array<{ path: string; value: unknown }>;
    delete?: string[];
    title: string;
    auto_merge?: boolean;
  }): Promise<{ data: PRResult }> {
    return serviceCall("update file", async () => {
      return this.client.put(this.endpoints.APP_FILES, body);
    });
  }

  /**
   * Create a new file via PR
   */
  async createFile(body: {
    provider?: string;
    cluster: string;
    project_id: string;
    app_name: string;
    file: string;
    content: string;
    type?: string;
    title: string;
    auto_merge?: boolean;
  }): Promise<{ data: PRResult }> {
    return serviceCall("create file", async () => {
      return this.client.post(this.endpoints.APP_FILES, body);
    });
  }

  /**
   * Delete one or more files via PR
   */
  async deleteFiles(body: {
    provider?: string;
    cluster: string;
    project_id: string;
    app_name: string;
    files: string[];
    title: string;
    auto_merge?: boolean;
  }): Promise<{ data: PRResult }> {
    return serviceCall("delete files", async () => {
      return this.client.delete(this.endpoints.APP_FILES, {
        body: JSON.stringify(body),
      });
    });
  }

  /**
   * List Helm releases for an app
   */
  async listReleases(params: AppQueryParams): Promise<ListReleasesResponse> {
    return serviceCall("fetch releases", async () => {
      return this.client.get<ListReleasesResponse>(this.endpoints.APP_RELEASES, {
        params: buildAppParams(params),
        revalidate: 30,
      });
    });
  }

  /**
   * Fetch values for a specific Helm release
   */
  async getReleaseValues(
    params: AppQueryParams & { release: string }
  ): Promise<ReleaseValuesResponse> {
    return serviceCall("fetch release values", async () => {
      return this.client.get<ReleaseValuesResponse>(
        this.endpoints.APP_RELEASE_VALUES,
        {
          params: { ...buildAppParams(params), release: params.release },
          revalidate: 30,
        }
      );
    });
  }

  /**
   * Inspect rendered K8s manifests for an app (no cache)
   */
  async inspectManifests(
    params: AppQueryParams
  ): Promise<InspectManifestsResponse> {
    return serviceCall("inspect manifests", async () => {
      return this.client.get<InspectManifestsResponse>(
        this.endpoints.APP_INSPECT,
        {
          params: buildAppParams(params),
          revalidate: 0,
        }
      );
    });
  }

  /**
   * List pods for an app (no cache)
   */
  async listPods(params: AppQueryParams): Promise<ListPodsResponse> {
    return serviceCall("fetch pods", async () => {
      return this.client.get<ListPodsResponse>(this.endpoints.APP_PODS, {
        params: buildAppParams(params),
        revalidate: 0,
      });
    });
  }

  /**
   * Describe a specific pod (no cache)
   */
  async describePod(
    params: AppQueryParams & { pod: string; container?: string }
  ): Promise<{ data: unknown }> {
    return serviceCall("describe pod", async () => {
      return this.client.get(this.endpoints.APP_DESCRIBE, {
        params: {
          ...buildAppParams(params),
          pod: params.pod,
          ...(params.container && { container: params.container }),
        },
        revalidate: 0,
      });
    });
  }

  /**
   * Fetch logs for a specific pod (no cache)
   */
  async getLogs(
    params: AppQueryParams & { pod: string; container?: string; tail?: number }
  ): Promise<{ data: { lines: string[] } }> {
    return serviceCall("fetch logs", async () => {
      return this.client.get(this.endpoints.APP_LOGS, {
        params: {
          ...buildAppParams(params),
          pod: params.pod,
          ...(params.container && { container: params.container }),
          ...(params.tail && { tail: String(params.tail) }),
        },
        revalidate: 0,
      });
    });
  }

  /**
   * Fetch K8s events for an app (no cache)
   */
  async getEvents(params: AppQueryParams): Promise<ListEventsResponse> {
    return serviceCall("fetch events", async () => {
      return this.client.get<ListEventsResponse>(this.endpoints.APP_EVENTS, {
        params: buildAppParams(params),
        revalidate: 0,
      });
    });
  }

  /**
   * List open pull requests for an app
   */
  async listPullRequests(
    params: AppQueryParams
  ): Promise<ListPullRequestsResponse> {
    return serviceCall("fetch pull requests", async () => {
      // The k8s pull-requests route keys the app on `app`, not `app_name`.
      const prParams: Record<string, string> = {
        ...(params.provider && { provider: params.provider }),
        cluster: params.cluster,
        project_id: params.project_id,
        app: params.app_name,
      };
      return this.client.get<ListPullRequestsResponse>(
        this.endpoints.APP_PULL_REQUESTS,
        {
          params: prParams,
          revalidate: 30,
        }
      );
    });
  }

  /**
   * Update Helm values via PR
   */
  async updateValues(body: {
    provider?: string;
    cluster: string;
    project_id: string;
    app_name: string;
    release: string;
    set?: Array<{ path: string; value: unknown }>;
    delete?: string[];
    title: string;
    auto_merge?: boolean;
  }): Promise<{ data: PRResult }> {
    return serviceCall("update values", async () => {
      return this.client.put(this.endpoints.APP_VALUES, body);
    });
  }

  /**
   * Create a new app via PR
   */
  async createApp(body: Record<string, unknown>): Promise<{ data: PRResult }> {
    return serviceCall("create app", async () => {
      return this.client.post(this.endpoints.APPS, body);
    });
  }
}
