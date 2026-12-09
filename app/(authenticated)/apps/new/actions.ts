"use server";

import { getArgoCDProjectService } from "@/lib/services/factory";
import { CreateArgoCDProjectRequest, CreateArgoCDProjectResponse } from "@/lib/types";

export async function createArgoCDProject(
  request: CreateArgoCDProjectRequest
): Promise<CreateArgoCDProjectResponse> {
  const service = await getArgoCDProjectService();
  return service.createProject(request);
}
