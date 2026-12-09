"use server";

import { getAppService } from "@/lib/services";
import type { App } from "@/lib/types/app.types";

/**
 * Server action for background app list refresh.
 * Called by the client component on a 60s interval.
 */
export async function refreshApps(): Promise<App[]> {
  const appService = await getAppService();
  const response = await appService.listApps();
  return response.data.apps;
}
