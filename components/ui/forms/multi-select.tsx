"use client";

import { useState, useRef, useCallback } from "react";
import { ChevronDown, X, Check } from "lucide-react";
import { Chip } from "../feedback/chip";
import { useClickOutside } from "@/lib/hooks";

interface MultiSelectOption {
  value: string;
  label: string;
}

interface MultiSelectProps {
  values: string[];
  onChange: (values: string[]) => void;
  options: MultiSelectOption[];
  label?: string;
  placeholder?: string;
  showChips?: boolean;
  className?: string;
}

export function MultiSelect({
  values,
  onChange,
  options,
  label,
  placeholder = "All",
  showChips = true,
  className = "",
}: MultiSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useClickOutside(dropdownRef, useCallback(() => setIsOpen(false), []));

  const toggleValue = (value: string) => {
    const newValues = values.includes(value)
      ? values.filter((v) => v !== value)
      : [...values, value];
    onChange(newValues);
  };

  const clearAll = () => {
    onChange([]);
  };

  const getLabel = (value: string) => {
    return options.find((opt) => opt.value === value)?.label || value;
  };

  return (
    <div className={className} ref={dropdownRef}>
      {label && (
        <label className="mb-2 block text-sm font-medium text-gray-700">
          {label}
        </label>
      )}

      <div className="relative">
        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          className="flex w-full items-center justify-between rounded-lg border border-gray-300 bg-white px-4 py-2 text-left text-sm text-gray-700 shadow-sm hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 transition-colors"
        >
          <span>
            {values.length === 0
              ? placeholder
              : `${values.length} selected`}
          </span>
          <ChevronDown
            className={`h-4 w-4 text-gray-500 transition-transform ${isOpen ? "rotate-180" : ""}`}
          />
        </button>

        {isOpen && (
          <div className="absolute z-10 mt-2 w-full rounded-lg border border-gray-200 bg-white shadow-lg">
            <div className="max-h-64 overflow-y-auto p-2">
              {options.map((option) => (
                <button
                  type="button"
                  key={option.value}
                  onClick={() => toggleValue(option.value)}
                  className="flex w-full items-center justify-between rounded-md px-3 py-2 text-sm text-gray-700 hover:bg-gray-100 transition-colors"
                >
                  <span>{option.label}</span>
                  {values.includes(option.value) && (
                    <Check className="h-4 w-4 text-blue-600" />
                  )}
                </button>
              ))}
            </div>

            {values.length > 0 && (
              <div className="border-t border-gray-200 p-2">
                <button
                  type="button"
                  onClick={clearAll}
                  className="flex w-full items-center justify-center gap-2 rounded-md px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 transition-colors"
                >
                  <X className="h-4 w-4" />
                  Clear Selection
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {showChips && values.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {values.map((value) => (
            <Chip
              key={value}
              label={getLabel(value)}
              onRemove={() => toggleValue(value)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
