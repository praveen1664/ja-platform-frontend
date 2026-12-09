"use server";

import { getAppService, getSchemaService } from "@/lib/services/factory";
import { ApiError } from "@/lib/http/client";
import type { AppQueryParams } from "@/lib/types/app.types";

/**
 * Sentinel returned when the backend reports 404 for an app that has no
 * ArgoCD-backed release (e.g. a decommissioned one). Returning this instead of
 * throwing avoids Next.js's production Server Action error redaction, so the
 * client can render a clean "no active deployment" state instead of a generic
 * digest error. Any other failure is rethrown untouched.
 */
export type NotFound = { notFound: true };

async function callOrNotFound<T>(fn: () => Promise<T>): Promise<T | NotFound> {
  try {
    return await fn();
  } catch (err) {
    if (err instanceof ApiError && err.statusCode === 404) {
      return { notFound: true };
    }
    throw err;
  }
}

export async function fetchAppStatus(params: {
  provider?: string;
  cluster: string;
  project_id: string;
  app_name: string;
}) {
  const service = await getAppService();
  return callOrNotFound(() => service.getAppStatus(params));
}

export async function fetchReleases(params: {
  provider?: string;
  cluster: string;
  project_id: string;
  app_name: string;
}) {
  const service = await getAppService();
  return service.listReleases(params);
}

export async function syncApplication(
  params: {
    provider?: string;
    cluster: string;
    project_id: string;
    app_name: string;
  },
  dryRun: boolean
) {
  const service = await getAppService();
  return callOrNotFound(() => service.syncApp(params, dryRun));
}

export async function fetchAppFiles(params: AppQueryParams) {
  const service = await getAppService();
  return service.getFiles(params);
}

export async function updateAppFile(body: {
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
}) {
  const service = await getAppService();
  return service.updateFile(body);
}

export async function fetchHelmChartSchema(
  repo: string,
  name: string,
  version?: string
) {
  const schemaService = await getSchemaService();
  return schemaService.getHelmChartSchema(repo, name, version);
}

export async function fetchManifests(params: AppQueryParams) {
  const service = await getAppService();
  return callOrNotFound(() => service.inspectManifests(params));
}

export async function fetchPods(params: AppQueryParams) {
  const service = await getAppService();
  return service.listPods(params);
}

export async function fetchEvents(params: AppQueryParams) {
  const service = await getAppService();
  return service.getEvents(params);
}

export async function fetchLogs(
  params: AppQueryParams & { pod: string; container?: string; tail?: number }
) {
  const service = await getAppService();
  return service.getLogs(params);
}

export async function fetchPodDescribe(
  params: AppQueryParams & { pod: string; container?: string }
) {
  const service = await getAppService();
  return service.describePod(params);
}

export async function fetchPullRequests(params: AppQueryParams) {
  const service = await getAppService();
  return service.listPullRequests(params);
}
