"use client";

import { SearchInput, Select } from "@/components/ui";

interface SelectOption {
  value: string;
  label: string;
}

interface FiltersProps {
  projectNameFilter: string;
  onProjectNameFilterChange: (value: string) => void;
  selectedSection: string;
  onSectionChange: (value: string) => void;
  sectionOptions: SelectOption[];
  selectedGroup: string;
  onGroupChange: (value: string) => void;
  groupOptions: SelectOption[];
}

export function Filters({
  projectNameFilter,
  onProjectNameFilterChange,
  selectedSection,
  onSectionChange,
  sectionOptions,
  selectedGroup,
  onGroupChange,
  groupOptions,
}: FiltersProps) {
  return (
    <div className="bg-white rounded-lg border border-gray-200 p-4 shadow-sm">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <SearchInput
          value={projectNameFilter}
          onChange={onProjectNameFilterChange}
          placeholder="Filter by name or ID..."
          label="Search Projects"
        />
        <Select
          value={selectedSection}
          onChange={onSectionChange}
          options={sectionOptions}
          placeholder="All Configurations"
          label="Configuration"
        />
        <Select
          value={selectedGroup}
          onChange={onGroupChange}
          options={groupOptions}
          placeholder="All Groups"
          label="Groups"
        />
      </div>
    </div>
  );
}
