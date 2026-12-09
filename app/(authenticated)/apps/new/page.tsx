import { getProjectService } from "@/lib/services";
import { getArgoCDProjectService } from "@/lib/services/factory";
import { getSchemaService } from "@/lib/services/factory";
import { Project } from "@/lib/types";
import { Alert } from "@/components/ui/feedback/alert";
import { CreateArgoCDForm } from "./_components/init-argocd-form";

export default async function CreateArgoCDProjectPage() {
  const projectService = await getProjectService();
  const argoCDProjectService = await getArgoCDProjectService();
  const schemaService = await getSchemaService();

  let projects: Project[] = [];
  let providerClusters: Record<string, string[]> = {};
  let schema: Record<string, unknown> = {};
  let error: string | null = null;

  try {
    const [projectsResponse, providerClustersResponse, schemaResponse] =
      await Promise.all([
        projectService.getAllProjects(),
        argoCDProjectService.getProviderClusters(),
        schemaService.getSchema("argocd-project"),
      ]);

    projects = projectsResponse?.data.projects || [];
    providerClusters = providerClustersResponse;
    schema = schemaResponse;
  } catch (err) {
    console.error("Error fetching form data:", err);
    error =
      err instanceof Error ? err.message : "Failed to load form data";
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {error && (
        <Alert
          type="warning"
          title="Could not load form data"
          message={error}
          className="mb-6 max-w-2xl mx-auto"
        />
      )}
      <CreateArgoCDForm
        projects={projects}
        providerClusters={providerClusters}
        schema={schema}
      />
    </div>
  );
}
