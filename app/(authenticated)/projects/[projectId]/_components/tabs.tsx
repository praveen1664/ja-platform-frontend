"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { FileCode, Settings2 } from "lucide-react";

interface TabsProps {
  projectId: string;
}

export function Tabs({ projectId }: TabsProps) {
  const pathname = usePathname();

  const basePath = `/projects/${projectId}`;
  const isCodeEditorTab = pathname.endsWith("/code-editor");

  const tabs = [
    {
      id: "ui-editor",
      label: "UI Editor",
      icon: Settings2,
      href: basePath,
      isActive: !isCodeEditorTab,
    },
    {
      id: "code-editor",
      label: "Code Editor",
      icon: FileCode,
      href: `${basePath}/code-editor`,
      isActive: isCodeEditorTab,
    },
  ];

  return (
    <div className="mb-6">
      <div className="flex gap-2">
        {tabs.map((tab) => (
          <Link
            key={tab.id}
            href={tab.href}
            className={`flex items-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-medium shadow-sm transition-all ${
              tab.isActive
                ? "border-blue-200 bg-blue-50 text-blue-700 shadow-blue-100"
                : "border-gray-200 bg-white text-gray-600 hover:border-gray-300 hover:bg-gray-50 hover:text-gray-900"
            }`}
          >
            <tab.icon
              className={`h-4 w-4 ${tab.isActive ? "text-blue-600" : "text-gray-400"}`}
            />
            {tab.label}
          </Link>
        ))}
      </div>
    </div>
  );
}
