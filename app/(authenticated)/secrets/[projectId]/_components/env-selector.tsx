"use client";

interface EnvSelectorProps {
  envList: string[];
  selected: string;
  onChange: (env: string) => void;
}

export function EnvSelector({ envList, selected, onChange }: EnvSelectorProps) {
  return (
    <label className="flex items-center gap-2 text-sm font-medium text-gray-700">
      Environment
      <select
        value={selected}
        onChange={(e) => onChange(e.target.value)}
        className="rounded border border-gray-300 bg-white px-2 py-1 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
      >
        {envList.map((env) => (
          <option key={env} value={env}>
            {env}
          </option>
        ))}
      </select>
    </label>
  );
}
