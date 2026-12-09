"use client";

import { X } from "lucide-react";

interface ChipProps {
  label: string;
  onRemove?: () => void;
  variant?: "default" | "primary";
  className?: string;
}

export function Chip({
  label,
  onRemove,
  variant = "primary",
  className = "",
}: ChipProps) {
  const variantClasses = {
    default: "bg-gray-100 text-gray-800",
    primary: "bg-blue-100 text-blue-800",
  };

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-sm font-medium ${variantClasses[variant]} ${className}`}
    >
      {label}
      {onRemove && (
        <button
          onClick={onRemove}
          className="text-current opacity-60 hover:opacity-100 focus:outline-none"
          aria-label={`Remove ${label}`}
        >
          <X className="h-3 w-3" />
        </button>
      )}
    </span>
  );
}
