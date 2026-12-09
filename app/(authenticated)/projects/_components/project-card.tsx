"use client";

import Link from "next/link";
import { Project } from "@/lib/types";
import {
  getPresentSections,
  getSectionColorClasses,
} from "@/lib/schema/schema-utils";
import { SchemaDefinition } from "@/lib/schema/project-schema-parser";
import { ChevronRight } from "lucide-react";

interface ProjectCardProps {
  project: Project;
  schema: SchemaDefinition;
}

export function ProjectCard({ project, schema }: ProjectCardProps) {
  // Get all present sections from the schema
  const presentSections = getPresentSections(project, schema);

  return (
    <Link
      href={`/projects/${project.id}`}
      className="group rounded-lg border border-gray-200 bg-white shadow-sm transition-all hover:shadow-md hover:border-gray-300 overflow-hidden block"
    >
      <div className="px-6 py-4">
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <h3 className="text-lg font-semibold text-gray-900 group-hover:text-blue-600 transition-colors">
              {project.name} Configuration
            </h3>
            <p className="text-xs text-gray-500 mt-0.5">{project.file_path}</p>
            <div className="mt-3 flex items-center gap-2 flex-wrap">
              {/* Render badges dynamically from schema sections */}
              {presentSections.map((section) => {
                // For map sections (with count), use section color
                // For object sections ("Configured"), use green for positive state
                const colorClasses = section.isMapSection
                  ? getSectionColorClasses(section.color)
                  : getSectionColorClasses("green");
                return (
                  <span
                    key={section.sectionName}
                    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${colorClasses.badge}`}
                  >
                    {section.isMapSection && section.itemCount !== undefined
                      ? `${section.itemCount} ${section.title}`
                      : section.title}
                  </span>
                );
              })}
              {presentSections.length === 0 && (
                <span className="text-xs text-gray-400 italic">
                  No configuration
                </span>
              )}
            </div>
          </div>
          <ChevronRight className="h-5 w-5 text-gray-400 group-hover:text-blue-600 transition-colors flex-shrink-0 ml-2" />
        </div>
      </div>
    </Link>
  );
}
