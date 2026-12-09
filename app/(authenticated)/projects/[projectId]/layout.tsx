import { getProjectService, getSchemaService } from "@/lib/services";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { Tabs } from "./_components";
import { SchemaDefinition } from "@/lib/schema/project-schema-parser";
import {
  getPresentSections,
  getSectionColorClasses,
} from "@/lib/schema/schema-utils";
import { Alert } from "@/components/ui";

interface ProjectLayoutProps {
  children: React.ReactNode;
  params: Promise<{
    projectId: string;
  }>;
}

export default async function ProjectLayout({
  children,
  params,
}: ProjectLayoutProps) {
  const { projectId } = await params;
  const decodedProjectId = decodeURIComponent(projectId);

  // Get authenticated services
  const projectService = await getProjectService();
  const schemaService = await getSchemaService();

  // Fetch the project and schema
  let project;
  let schema: SchemaDefinition | null = null;
  let error;

  try {
    project = await projectService.getProject(decodedProjectId);
  } catch (err) {
    console.error("[ProjectLayout] Error fetching project:", err);
    error = err instanceof Error ? err.message : "Failed to load project";
  }

  if (project) {
    try {
      const rawSchema = await schemaService.getProjectSchema();
      schema = rawSchema as unknown as SchemaDefinition;
    } catch (err) {
      console.error("[ProjectLayout] Error fetching schema:", err);
    }
  }

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Breadcrumb */}
      <nav className="mb-6 flex items-center text-sm text-gray-600">
        <Link
          href="/projects"
          className="flex items-center hover:text-gray-900 transition-colors"
        >
          <ChevronLeft className="h-4 w-4" />
          Back to Projects
        </Link>
      </nav>

      {/* Error State */}
      {error && (
        <Alert
          type="error"
          title="Error loading project"
          message={error}
          className="mb-6"
        />
      )}

      {/* Project Content */}
      {project && (
        <div className="space-y-6">
          {/* Project Header */}
          <div className="bg-white rounded-lg border border-gray-200 shadow-sm p-6">
            <h1 className="text-3xl font-bold text-gray-900">{project.name}</h1>
            <div className="mt-4 space-y-3">
              <div className="flex items-center gap-4 flex-wrap">
                <div className="text-sm text-gray-600">
                  <span className="font-medium">Group:</span>{" "}
                  <span className="capitalize inline-flex items-center rounded-full bg-blue-100 px-3 py-1 text-sm font-medium text-blue-700">
                    {project.group}
                  </span>
                </div>
                <div className="text-sm text-gray-600">
                  <span className="font-medium">Project ID:</span>{" "}
                  <code className="bg-gray-100 px-2 py-0.5 rounded">
                    {project.id}
                  </code>
                </div>
              </div>
              <div className="text-sm text-gray-600">
                <span className="font-medium">Configuration File:</span>{" "}
                <code className="bg-gray-100 px-2 py-0.5 rounded text-xs">
                  {project.file_path}
                </code>
              </div>
              {/* Schema-driven section badges */}
              {schema && (
                <div className="flex items-center gap-4 pt-2 border-t border-gray-200 flex-wrap">
                  {getPresentSections(project, schema).map((section) => {
                    const colorClasses = section.isMapSection
                      ? getSectionColorClasses(section.color)
                      : getSectionColorClasses("green");
                    return (
                      <div key={section.sectionName} className="text-sm">
                        <span className="font-medium text-gray-700">
                          {section.title}:
                        </span>{" "}
                        <span className={`font-semibold ${colorClasses.text}`}>
                          {section.isMapSection &&
                          section.itemCount !== undefined
                            ? section.itemCount
                            : "Configured"}
                        </span>
                      </div>
                    );
                  })}
                  {getPresentSections(project, schema).length === 0 && (
                    <span className="text-sm text-gray-400 italic">
                      No configuration sections
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Tab Navigation */}
          <Tabs projectId={projectId} />

          {/* Tab Content */}
          {children}
        </div>
      )}
    </main>
  );
}
