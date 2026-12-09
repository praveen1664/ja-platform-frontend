/**
 * Project types
 *
 * The JSON schema is the single source of truth for validation.
 * Schema-driven properties are accessed dynamically at runtime.
 */

/**
 * Project structure (from /projects endpoint)
 *
 * Backend metadata fields (id, name, group, file_path) are typed explicitly.
 * Schema-driven data is accessed dynamically via utility functions.
 */
export interface Project {
  // Backend-computed metadata (not part of JSON schema)
  id: string; // Project ID extracted from filename (e.g., "ja")
  name: string; // Display name (e.g., "Ja")
  group: string; // Group for categorization (e.g., "ja")
  file_path: string; // Path to YAML file in repository

  // Schema-driven data - accessed dynamically
  // Use schema utility functions for type-safe access
  [key: string]: unknown;
}

/**
 * List Projects Response (GET /projects)
 * Backend returns projects array wrapped in a "data" object
 */
export interface ListProjectsResponse {
  data: {
    projects: Project[];
    total: number;
  };
}

/**
 * Get Single Project Response (GET /projects/{id})
 * Backend returns project wrapped in a "data" object
 */
export interface GetProjectResponse {
  data: Project;
}

/**
 * Get Project Config Response (GET /projects/{id}/config)
 * Returns the raw YAML file content
 */
export interface GetProjectConfigResponse {
  data: {
    file_path: string;
    content: string;
  };
}

/**
 * Update Project Request (PUT /projects/{id}/config)
 * Request to update project configuration via PR
 */
export interface UpdateProjectRequest {
  file_path: string;
  content: string;
  title: string;
  description?: string;
}

/**
 * Update Project Response (PUT /projects/{id}/config)
 * Returns PR details
 */
export interface UpdateProjectResponse {
  data: {
    pr_number: number;
    pr_url: string;
  };
}
