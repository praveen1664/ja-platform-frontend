/**
 * App types
 *
 * The JSON schema is the single source of truth for validation.
 * Schema-driven properties are accessed dynamically at runtime.
 */

/**
 * App structure (from /deploy/apps endpoint)
 *
 * Backend metadata fields are typed explicitly.
 * Schema-driven data is accessed dynamically.
 */
export interface App {
  name: string;
  cluster: string;
  provider: string;
  project_id: string;
  group: string;
  releases?: Release[];
  [key: string]: unknown;
}

export interface Release {
  name: string;
  chart_name: string;
  chart_repo: string;
  chart_version: string;
  values_file: string;
}

export interface PRResult {
  pr_number: number;
  pr_url: string;
  branch_name: string;
  base_branch: string;
}

export interface ListAppsResponse {
  data: {
    apps: App[];
    total: number;
  };
}

export interface GetAppDetailResponse {
  data: App;
}

export interface AppStatusResponse {
  data: {
    sync_status: string;
    health_status: string;
    revision: string;
  };
}

export interface ListReleasesResponse {
  data: {
    releases: Release[];
  };
}

export interface ReleaseValuesResponse {
  data: {
    release: string;
    chart_name: string;
    chart_version: string;
    defaults_available: boolean;
    values: Array<{
      path: string;
      value: unknown;
      source: string;
    }>;
  };
}

export interface AppFile {
  path: string;
  content?: string;
}

export interface GetFilesResponse {
  data: {
    files: AppFile[];
  };
}

export interface PodInfo {
  name: string;
  namespace: string;
  status: string;
  ready: string;
  restarts: number;
  age: string;
  node: string;
  ip: string;
  release: string;
}

export interface ListPodsResponse {
  data: {
    pods: PodInfo[];
    total: number;
  };
}

export interface EventInfo {
  type: string;
  reason: string;
  object: string;
  message: string;
  count: number;
  first_seen: string;
  last_seen: string;
}

export interface ListEventsResponse {
  data: {
    events: EventInfo[];
    total: number;
  };
}

export interface ManifestInfo {
  kind: string;
  name: string;
  namespace: string;
  values: unknown[];
}

export interface InspectManifestsResponse {
  data: {
    manifests: ManifestInfo[];
  };
}

export interface AppQueryParams {
  provider?: string;
  cluster: string;
  project_id: string;
  app_name: string;
}

export interface ListAppsQueryParams {
  group?: string;
  cluster?: string;
  project_id?: string;
  provider?: string;
}

export interface PullRequestInfo {
  number: number;
  title: string;
  url: string;
}

export interface ListPullRequestsResponse {
  data: {
    pull_requests: PullRequestInfo[];
    total: number;
  };
}
