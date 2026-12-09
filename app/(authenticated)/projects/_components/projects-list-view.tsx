"use client";

import { useState, useMemo } from "react";
import { Project } from "@/lib/types";
import { ProjectCard } from "./project-card";
import {
  getAllPresentSections,
  projectHasSection,
} from "@/lib/schema/schema-utils";
import {
  SchemaDefinition,
  ProjectSchemaParser,
} from "@/lib/schema/project-schema-parser";
import { ChevronDown, ChevronUp, Cloud } from "lucide-react";
import { Filters } from "./filters";

interface ProjectsListViewProps {
  projectsByGroup: Record<string, Project[]>;
  schema: SchemaDefinition;
}

export function ProjectsListView({
  projectsByGroup,
  schema,
}: ProjectsListViewProps) {
  const schemaParser = useMemo(() => new ProjectSchemaParser(schema), [schema]);

  // Track expanded state for each group
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>(
    () => {
      // Initialize all groups as expanded
      return Object.keys(projectsByGroup).reduce((acc, group) => {
        acc[group] = true;
        return acc;
      }, {} as Record<string, boolean>);
    }
  );

  // Section filter state (filter by schema sections)
  const [selectedSection, setSelectedSection] = useState("");

  // Selected groups filter state
  const [selectedGroups, setSelectedGroups] = useState<string[]>([]);

  // Project name filter state
  const [projectNameFilter, setProjectNameFilter] = useState("");

  // Check if all groups are expanded or collapsed
  const allExpanded = Object.values(expandedGroups).every((v) => v);

  // Toggle all groups
  const toggleAll = () => {
    const newState = !allExpanded;
    setExpandedGroups(
      Object.keys(filteredProjectsByGroup).reduce((acc, group) => {
        acc[group] = newState;
        return acc;
      }, {} as Record<string, boolean>)
    );
  };

  // Toggle a specific group
  const toggleGroup = (group: string) => {
    setExpandedGroups((prev) => ({
      ...prev,
      [group]: !prev[group],
    }));
  };

  // Extract all unique sections that have data across projects (schema-driven)
  const allSections = useMemo(
    () => getAllPresentSections(projectsByGroup, schema),
    [projectsByGroup, schema]
  );

  // Extract all group names
  const allGroups = useMemo(() => {
    return Object.keys(projectsByGroup).sort();
  }, [projectsByGroup]);

  // Filter projects by selected section, selected groups, and project name
  // eslint-disable-next-line react-hooks/preserve-manual-memoization
  const filteredProjectsByGroup = useMemo(() => {
    const filtered: Record<string, Project[]> = {};

    Object.entries(projectsByGroup).forEach(([group, projects]) => {
      // Filter by selected groups if any are selected
      const matchesGroup =
        selectedGroups.length === 0 || selectedGroups.includes(group);

      if (!matchesGroup) {
        return; // Skip this group entirely
      }

      const filteredProjects = projects.filter((project) => {
        // Filter by section if selected (schema-driven)
        const matchesSection =
          !selectedSection || projectHasSection(project, selectedSection);

        // Filter by project name if search term is provided
        const matchesName =
          !projectNameFilter.trim() ||
          project.name
            .toLowerCase()
            .includes(projectNameFilter.toLowerCase().trim()) ||
          project.id
            .toLowerCase()
            .includes(projectNameFilter.toLowerCase().trim());

        return matchesSection && matchesName;
      });

      if (filteredProjects.length > 0) {
        filtered[group] = filteredProjects;
      }
    });

    return filtered;
  }, [projectsByGroup, selectedSection, selectedGroups, projectNameFilter]);

  // Calculate counts based on filtered data
  const groupCount = Object.keys(filteredProjectsByGroup).length;
  const filteredTotal = Object.values(filteredProjectsByGroup).reduce(
    (sum, projects) => sum + projects.length,
    0
  );

  // Get display label for a section
  const getSectionLabel = (sectionName: string) => {
    return schemaParser.getSectionTitle(sectionName);
  };

  return (
    <div className="space-y-6">
      {/* Filters Section */}
      <Filters
        projectNameFilter={projectNameFilter}
        onProjectNameFilterChange={setProjectNameFilter}
        selectedSection={selectedSection}
        onSectionChange={setSelectedSection}
        sectionOptions={allSections.map((section) => ({
          value: section,
          label: `Has ${getSectionLabel(section)}`,
        }))}
        selectedGroup={selectedGroups[0] || ""}
        onGroupChange={(v) => setSelectedGroups(v ? [v] : [])}
        groupOptions={allGroups.map((g) => ({ value: g, label: g }))}
      />

      {/* Results Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <h2 className="text-2xl font-bold text-gray-900">Projects</h2>
          <span className="inline-flex items-center rounded-full bg-gray-100 px-3 py-1 text-sm font-medium text-gray-700">
            {filteredTotal} {filteredTotal === 1 ? "project" : "projects"} in{" "}
            {groupCount} {groupCount === 1 ? "group" : "groups"}
          </span>
        </div>

        {/* Expand/Collapse All Button */}
        <button
          onClick={toggleAll}
          className="inline-flex items-center gap-2 rounded-md bg-white px-3 py-2 text-sm font-medium text-gray-700 shadow-sm ring-1 ring-inset ring-gray-300 hover:bg-gray-50 transition-colors"
        >
          {allExpanded ? (
            <>
              <ChevronUp className="h-4 w-4" />
              Collapse All
            </>
          ) : (
            <>
              <ChevronDown className="h-4 w-4" />
              Expand All
            </>
          )}
        </button>
      </div>

      {/* Projects by Group */}
      {groupCount === 0 ? (
        <div className="text-center py-12 bg-white rounded-lg border border-gray-200">
          <Cloud className="mx-auto h-12 w-12 text-gray-400 mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">
            No projects found
          </h3>
          <p className="text-sm text-gray-500">
            Try adjusting your filters to see more results.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {Object.entries(filteredProjectsByGroup)
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([group, projects]) => (
              <div
                key={group}
                className="rounded-lg border border-gray-200 bg-white overflow-hidden"
              >
                {/* Group Header */}
                <button
                  onClick={() => toggleGroup(group)}
                  className="w-full flex items-center justify-between px-6 py-4 bg-gray-50 hover:bg-gray-100 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <h3 className="text-lg font-semibold text-gray-900 capitalize">
                      {group}
                    </h3>
                    <span className="inline-flex items-center rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-medium text-gray-700">
                      {projects.length}{" "}
                      {projects.length === 1 ? "project" : "projects"}
                    </span>
                  </div>
                  {expandedGroups[group] ? (
                    <ChevronUp className="h-5 w-5 text-gray-500" />
                  ) : (
                    <ChevronDown className="h-5 w-5 text-gray-500" />
                  )}
                </button>

                {/* Projects Grid */}
                {expandedGroups[group] && (
                  <div className="p-6 grid gap-6 grid-cols-1 lg:grid-cols-2">
                    {projects.map((project) => (
                      <ProjectCard
                        key={project.id}
                        project={project}
                        schema={schema}
                      />
                    ))}
                  </div>
                )}
              </div>
            ))}
        </div>
      )}
    </div>
  );
}
