import {
  ListProjectsResponse,
  Project,
  GetProjectConfigResponse,
  UpdateProjectRequest,
  UpdateProjectResponse,
} from "@/lib/types";
import { httpClient, HttpClient } from "@/lib/http";
import { serviceCall } from "./service-utils";

/**
 * Query parameters for fetching projects
 */
export interface ProjectsQueryParams {
  group?: string; // Optional filter by business group
}

/**
 * Project Service
 * Handles all project-related API calls
 */
export class ProjectService {
  // API Endpoints for this service
  private readonly endpoints = {
    PROJECTS: "/api/v1/projects",
  } as const;

  private client: HttpClient;

  constructor(client?: HttpClient) {
    this.client = client || httpClient;
  }

  /**
   * Fetch all projects, optionally filtered by business group
   */
  async getAllProjects(
    params?: ProjectsQueryParams
  ): Promise<ListProjectsResponse> {
    return serviceCall("fetch projects", async () => {
      const queryParams: Record<string, string> = {};
      if (params?.group) {
        queryParams.group = params.group;
      }

      return this.client.get<ListProjectsResponse>(
        this.endpoints.PROJECTS,
        {
          params: queryParams,
          revalidate: 60,
        }
      );
    });
  }

  /**
   * Fetch a single project by ID
   */
  async getProject(projectId: string): Promise<Project> {
    return serviceCall(`fetch project ${projectId}`, async () => {
      const data = await this.client.get<{ data: Project }>(
        `${this.endpoints.PROJECTS}/${encodeURIComponent(projectId)}`,
        { revalidate: 60 }
      );
      return data.data;
    });
  }

  /**
   * Fetch the raw configuration file content for a project
   */
  async getProjectConfig(projectId: string): Promise<GetProjectConfigResponse> {
    return serviceCall(`fetch project config ${projectId}`, async () => {
      // raw=true makes the backend return the unflattened file text in
      // `content`; without it the editor gets only flattened values[] and
      // renders "Configuration not available". See JA-2893.
      return this.client.get<GetProjectConfigResponse>(
        `${this.endpoints.PROJECTS}/${encodeURIComponent(projectId)}/config`,
        { params: { raw: "true" }, revalidate: 60 }
      );
    });
  }

  /**
   * Update a project configuration by creating a pull request
   */
  async updateProject(
    projectId: string,
    request: UpdateProjectRequest
  ): Promise<UpdateProjectResponse> {
    return serviceCall(`update project ${projectId}`, async () => {
      return this.client.put<UpdateProjectResponse>(
        `${this.endpoints.PROJECTS}/${encodeURIComponent(projectId)}/config`,
        request
      );
    });
  }
}
