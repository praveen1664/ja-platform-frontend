"use server";

import type { UpdateProjectRequest, UpdateProjectResponse } from "@/lib/types";
import { getProjectService } from "@/lib/services";

/**
 * Server action to create a pull request for project configuration changes
 * This keeps tokens on the server and leverages NextAuth's automatic session refresh
 */
export async function createPullRequest(
  projectId: string,
  request: UpdateProjectRequest
): Promise<UpdateProjectResponse> {
  const projectService = await getProjectService();
  return await projectService.updateProject(projectId, request);
}
