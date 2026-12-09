"use client";

import { FileCode } from "lucide-react";

interface FileHeaderProps {
  filePath: string;
  isAppFile?: boolean;
  children: React.ReactNode;
}

export function FileHeader({
  filePath,
  isAppFile = false,
  children,
}: FileHeaderProps) {
  return (
    <div className="border border-gray-200 rounded-lg overflow-hidden">
      <div className="flex items-center gap-2 px-4 py-3 bg-gray-50 border-b border-gray-200">
        {isAppFile && (
          <FileCode className="h-4 w-4 text-amber-600 flex-shrink-0" />
        )}
        <span className="text-sm font-medium text-gray-900 truncate">
          {filePath}
        </span>
        {isAppFile && (
          <span className="text-xs text-amber-600 bg-amber-50 px-2 py-0.5 rounded">
            App Definition
          </span>
        )}
      </div>
      <div className="bg-white">{children}</div>
    </div>
  );
}
