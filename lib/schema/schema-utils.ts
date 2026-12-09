/**
 * Schema Utilities
 *
 * Fully schema-driven utility functions for accessing and summarizing
 * project data. These utilities discover structure from the schema
 * at runtime - no hardcoded section names.
 */

import type { Project } from "@/lib/types";
import {
  ProjectSchemaParser,
  type SchemaDefinition,
} from "./project-schema-parser";

// ============================================================================
// Schema-Driven Section Discovery
// ============================================================================

/**
 * Information about a schema section's presence in a project
 */
export interface SectionSummary {
  sectionName: string;
  title: string;
  color: string;
  isPresent: boolean;
  isMapSection: boolean;
  itemCount?: number; // For map sections, the number of keys
}

/**
 * Get summary information for all schema sections in a project
 */
export function getProjectSectionSummaries(
  project: Project,
  schema: SchemaDefinition
): SectionSummary[] {
  const parser = new ProjectSchemaParser(schema);
  const sections = parser.getTopLevelSections();

  return sections.map((sectionName) => {
    const value = project[sectionName];
    const isMapSection = parser.isMapSection(sectionName);
    const isPresent = value !== undefined && value !== null;

    let itemCount: number | undefined;
    if (isMapSection && isPresent && typeof value === "object") {
      itemCount = Object.keys(value as object).length;
    }

    return {
      sectionName,
      title: parser.getSectionTitle(sectionName),
      color: parser.getSectionColor(sectionName),
      isPresent,
      isMapSection,
      itemCount,
    };
  });
}

/**
 * Get only the present sections (for badge display)
 */
export function getPresentSections(
  project: Project,
  schema: SchemaDefinition
): SectionSummary[] {
  return getProjectSectionSummaries(project, schema).filter((s) => s.isPresent);
}

// ============================================================================
// Aggregate Statistics (Schema-Driven)
// ============================================================================

/**
 * Statistics for a single section across all projects
 */
export interface SectionStats {
  sectionName: string;
  title: string;
  color: string;
  isMapSection: boolean;
  projectCount: number; // How many projects have this section
  totalItemCount?: number; // For map sections, total items across all projects
}

/**
 * Calculate aggregate statistics for all schema sections across projects
 */
export function getAggregateStats(
  projects: Project[],
  schema: SchemaDefinition
): SectionStats[] {
  const parser = new ProjectSchemaParser(schema);
  const sections = parser.getTopLevelSections();

  return sections.map((sectionName) => {
    const isMapSection = parser.isMapSection(sectionName);
    let projectCount = 0;
    let totalItemCount = 0;

    projects.forEach((project) => {
      const value = project[sectionName];
      const isPresent = value !== undefined && value !== null;

      if (isPresent) {
        projectCount++;
        if (isMapSection && typeof value === "object") {
          totalItemCount += Object.keys(value as object).length;
        }
      }
    });

    return {
      sectionName,
      title: parser.getSectionTitle(sectionName),
      color: parser.getSectionColor(sectionName),
      isMapSection,
      projectCount,
      totalItemCount: isMapSection ? totalItemCount : undefined,
    };
  });
}

// ============================================================================
// Filtering Utilities (Schema-Driven)
// ============================================================================

/**
 * Get all unique sections that have data across projects
 */
export function getAllPresentSections(
  projectsByGroup: Record<string, Project[]>,
  schema: SchemaDefinition
): string[] {
  const parser = new ProjectSchemaParser(schema);
  const allSections = parser.getTopLevelSections();
  const presentSections = new Set<string>();

  Object.values(projectsByGroup).forEach((projects) => {
    projects.forEach((project) => {
      allSections.forEach((sectionName) => {
        const value = project[sectionName];
        if (value !== undefined && value !== null) {
          presentSections.add(sectionName);
        }
      });
    });
  });

  return Array.from(presentSections).sort();
}

/**
 * Check if a project has a specific section with data
 */
export function projectHasSection(
  project: Project,
  sectionName: string
): boolean {
  const value = project[sectionName];
  return value !== undefined && value !== null;
}

// ============================================================================
// Display Helpers
// ============================================================================

/**
 * Get Tailwind color classes for a section based on its schema color
 */
export function getSectionColorClasses(color: string): {
  badge: string;
  text: string;
  bg: string;
  border: string;
} {
  const colorMap: Record<
    string,
    { badge: string; text: string; bg: string; border: string }
  > = {
    cyan: {
      badge: "bg-cyan-50 text-cyan-700 border-cyan-200",
      text: "text-cyan-700",
      bg: "bg-cyan-50",
      border: "border-cyan-200",
    },
    green: {
      badge: "bg-green-50 text-green-700 border-green-200",
      text: "text-green-700",
      bg: "bg-green-50",
      border: "border-green-200",
    },
    orange: {
      badge: "bg-orange-50 text-orange-700 border-orange-200",
      text: "text-orange-700",
      bg: "bg-orange-50",
      border: "border-orange-200",
    },
    purple: {
      badge: "bg-purple-50 text-purple-700 border-purple-200",
      text: "text-purple-700",
      bg: "bg-purple-50",
      border: "border-purple-200",
    },
    blue: {
      badge: "bg-blue-50 text-blue-700 border-blue-200",
      text: "text-blue-700",
      bg: "bg-blue-50",
      border: "border-blue-200",
    },
    pink: {
      badge: "bg-pink-50 text-pink-700 border-pink-200",
      text: "text-pink-700",
      bg: "bg-pink-50",
      border: "border-pink-200",
    },
    yellow: {
      badge: "bg-yellow-50 text-yellow-700 border-yellow-200",
      text: "text-yellow-700",
      bg: "bg-yellow-50",
      border: "border-yellow-200",
    },
    red: {
      badge: "bg-red-50 text-red-700 border-red-200",
      text: "text-red-700",
      bg: "bg-red-50",
      border: "border-red-200",
    },
    gray: {
      badge: "bg-gray-100 text-gray-700 border-gray-300",
      text: "text-gray-700",
      bg: "bg-gray-100",
      border: "border-gray-300",
    },
  };

  return colorMap[color] || colorMap.gray;
}
