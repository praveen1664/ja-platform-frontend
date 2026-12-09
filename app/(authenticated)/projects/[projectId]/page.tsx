import { getProjectService, getSchemaService } from "@/lib/services";
import { ProjectEditorCoordinator } from "./_components";
import { SchemaDefinition } from "@/lib/schema/project-schema-parser";
import { Alert } from "@/components/ui";
import { KeyRound } from "lucide-react";

interface InfraProjectPageProps {
  params: Promise<{
    projectId: string;
  }>;
}

export default async function InfraProjectPage({
  params,
}: InfraProjectPageProps) {
  const { projectId } = await params;
  const decodedProjectId = decodeURIComponent(projectId);

  const projectService = await getProjectService();
  const schemaService = await getSchemaService();

  let project;
  let projectConfig;
  let schema: SchemaDefinition | null = null;
  let error;

  try {
    project = await projectService.getProject(decodedProjectId);
  } catch (err) {
    error = err instanceof Error ? err.message : "Failed to load project";
  }

  if (project) {
    try {
      projectConfig = await projectService.getProjectConfig(decodedProjectId);
    } catch (err) {
      console.error("[InfraProjectPage] Error fetching config:", err);
    }

    try {
      const rawSchema = await schemaService.getProjectSchema();
      schema = rawSchema as unknown as SchemaDefinition;
    } catch (err) {
      console.error("[InfraProjectPage] Error fetching schema:", err);
    }
  }

  if (error || !project) {
    return (
      <Alert
        type="error"
        title="Error"
        message={error || "Failed to load project"}
      />
    );
  }

  if (!projectConfig?.data?.content || !schema) {
    return (
      <div className="bg-white rounded-lg border border-gray-200 shadow-sm p-6">
        <div className="flex items-center gap-2 mb-4">
          <KeyRound className="h-5 w-5 text-gray-700" />
          <h2 className="text-xl font-semibold text-gray-900">Configuration</h2>
        </div>
        <p className="text-sm text-gray-500">
          Configuration not available. Cannot edit project.
        </p>
      </div>
    );
  }

  return (
    <ProjectEditorCoordinator
      projectId={decodedProjectId}
      projectName={project.name}
      filePath={projectConfig.data.file_path}
      fileContent={projectConfig.data.content}
      schema={schema}
    />
  );
}
