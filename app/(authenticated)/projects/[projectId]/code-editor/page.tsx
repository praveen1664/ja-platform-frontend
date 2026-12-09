import { getProjectService } from "@/lib/services";
import { ConfigurationPanel } from "../_components";
import { Alert } from "@/components/ui";

interface CodeEditorPageProps {
  params: Promise<{
    projectId: string;
  }>;
}

export default async function CodeEditorPage({ params }: CodeEditorPageProps) {
  const { projectId } = await params;
  const decodedProjectId = decodeURIComponent(projectId);

  const projectService = await getProjectService();

  let project;
  let projectConfig;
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
      error =
        err instanceof Error ? err.message : "Failed to load configuration";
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

  if (!projectConfig) {
    return (
      <Alert
        type="warning"
        title="Configuration not available"
        message="Cannot load project configuration file."
      />
    );
  }

  return (
    <ConfigurationPanel
      projectId={decodedProjectId}
      projectName={project.name}
      filePath={projectConfig.data.file_path}
      fileContent={projectConfig.data.content}
    />
  );
}
