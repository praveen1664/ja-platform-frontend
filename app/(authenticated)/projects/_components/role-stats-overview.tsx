"use client";

import { Project } from "@/lib/types";
import { useMemo } from "react";
import {
  getAggregateStats,
  getSectionColorClasses,
} from "@/lib/schema/schema-utils";
import { SchemaDefinition } from "@/lib/schema/project-schema-parser";
import { Cloud, Hash, CheckCircle } from "lucide-react";

interface RoleStatsOverviewProps {
  projects: Project[];
  schema: SchemaDefinition;
}

export function RoleStatsOverview({
  projects,
  schema,
}: RoleStatsOverviewProps) {
  // Calculate aggregate statistics from schema sections
  const sectionStats = useMemo(
    () => getAggregateStats(projects, schema),
    [projects, schema]
  );

  // Build stat cards from schema sections
  const statCards = useMemo(() => {
    const cards = [
      // Always show total projects first
      {
        label: "Total Projects",
        value: projects.length,
        color: "gray",
        icon: Cloud,
      },
    ];

    // Add a card for each schema section
    sectionStats.forEach((stat) => {
      if (stat.isMapSection) {
        // For map sections (like roles), show total item count
        cards.push({
          label: `Total ${stat.title}`,
          value: stat.totalItemCount ?? 0,
          color: stat.color,
          icon: Hash,
        });
      } else {
        // For object sections, show how many projects have it configured
        cards.push({
          label: `With ${stat.title}`,
          value: stat.projectCount,
          color: stat.color,
          icon: CheckCircle,
        });
      }
    });

    return cards;
  }, [projects.length, sectionStats]);

  return (
    <div className="bg-white rounded-lg border border-gray-200 p-6 shadow-sm mb-6">
      <h2 className="text-lg font-semibold text-gray-900 mb-4">
        Infrastructure Overview
      </h2>
      <div
        className="grid gap-4"
        style={{
          gridTemplateColumns: `repeat(auto-fit, minmax(140px, 1fr))`,
        }}
      >
        {statCards.map((stat) => {
          const colorClasses = getSectionColorClasses(stat.color);
          return (
            <div
              key={stat.label}
              className={`rounded-lg border p-4 ${colorClasses.badge} transition-transform hover:scale-105`}
            >
              <div className="flex flex-col items-center text-center">
                <stat.icon className="h-6 w-6 mb-2" />
                <div className="text-2xl font-bold">{stat.value}</div>
                <div className="text-xs font-medium mt-1">{stat.label}</div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
