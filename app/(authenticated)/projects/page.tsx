import { getProjectService, getSchemaService } from "@/lib/services";
import { ProjectsListView } from "./_components/projects-list-view";
import { RoleStatsOverview } from "./_components/role-stats-overview";
import { FolderPlus } from "lucide-react";
import { SchemaDefinition } from "@/lib/schema/project-schema-parser";
import { Alert } from "@/components/ui";

export default async function ProjectsPage() {
  // Get authenticated services
  const projectService = await getProjectService();
  const schemaService = await getSchemaService();

  // Fetch projects and schema from the API in parallel
  let response;
  let schema: SchemaDefinition | null = null;
  let error;

  // Parallelize independent API calls for better performance
  const [projectsResult, schemaResult] = await Promise.allSettled([
    projectService.getAllProjects(),
    schemaService.getProjectSchema(),
  ]);

  // Handle projects result
  if (projectsResult.status === "fulfilled") {
    response = projectsResult.value;
  } else {
    console.error("Error fetching projects:", projectsResult.reason);
    error =
      projectsResult.reason instanceof Error
        ? projectsResult.reason.message
        : "Failed to load projects";
    response = null;
  }

  // Handle schema result (optional - UI works without it)
  if (schemaResult.status === "fulfilled") {
    schema = schemaResult.value as unknown as SchemaDefinition;
  } else {
    console.error("Error fetching schema:", schemaResult.reason);
    // Schema is optional - UI falls back to basic display
  }

  // Extract the projects from the response
  const projects = response?.data.projects || [];

  // Sort projects by name
  const sortedProjects = [...projects].sort((a, b) =>
    a.name.localeCompare(b.name)
  );

  // Group projects by their group
  const projectsByGroup = sortedProjects.reduce((acc, project) => {
    if (!acc[project.group]) {
      acc[project.group] = [];
    }
    acc[project.group].push(project);
    return acc;
  }, {} as Record<string, typeof sortedProjects>);

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-8">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Projects</h1>
            <p className="mt-2 text-gray-600">
              Manage your projects and role configurations
            </p>
          </div>
        </div>
      </div>

      {error && (
        <Alert
          type="error"
          title="Error loading projects"
          message={error}
          className="mb-6"
        />
      )}

      {projects.length === 0 && !error ? (
        <div className="rounded-lg border-2 border-dashed border-gray-300 bg-gray-50 p-12 text-center">
          <FolderPlus className="mx-auto h-12 w-12 text-gray-400" />
          <h3 className="mt-4 text-lg font-medium text-gray-900">
            No projects yet
          </h3>
          <p className="mt-2 text-sm text-gray-600">
            No projects found in the repository.
          </p>
        </div>
      ) : projects.length > 0 && schema ? (
        <>
          <RoleStatsOverview projects={sortedProjects} schema={schema} />
          <ProjectsListView projectsByGroup={projectsByGroup} schema={schema} />
        </>
      ) : null}
    </main>
  );
}
