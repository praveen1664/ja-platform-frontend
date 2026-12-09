"use client";

import React, { useState } from "react";

export interface AppTab {
  id: string;
  label: string;
  content: React.ReactNode;
  disabled?: boolean;
}

interface AppTabsProps {
  tabs: AppTab[];
  defaultTab?: string;
}

export function AppTabs({ tabs, defaultTab }: AppTabsProps) {
  const firstEnabled = tabs.find((t) => !t.disabled)?.id ?? tabs[0]?.id ?? "";
  const initialTab = defaultTab ?? firstEnabled;
  const [activeTab, setActiveTab] = useState<string>(initialTab);
  const [mountedTabs, setMountedTabs] = useState<Set<string>>(
    new Set([initialTab])
  );

  function handleTabClick(id: string) {
    setActiveTab(id);
    setMountedTabs((prev) => {
      if (prev.has(id)) return prev;
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  }

  return (
    <div>
      {/* Tab bar */}
      <div className="border-b border-gray-200">
        <nav className="-mb-px flex space-x-1" aria-label="Tabs">
          {tabs.map((tab) => {
            const isActive = tab.id === activeTab;
            return (
              <button
                key={tab.id}
                onClick={() => !tab.disabled && handleTabClick(tab.id)}
                disabled={tab.disabled}
                className={[
                  "whitespace-nowrap border-b-2 px-4 py-3 text-sm font-medium transition-colors focus:outline-none",
                  isActive
                    ? "border-blue-600 text-blue-600"
                    : "border-transparent text-gray-500 hover:border-gray-300 hover:text-gray-700",
                  tab.disabled ? "cursor-not-allowed opacity-40" : "cursor-pointer",
                ].join(" ")}
                aria-current={isActive ? "page" : undefined}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Tab content — only render a tab once it has been activated (lazy mount).
          Keep it in the DOM after first render so component state is preserved. */}
      <div className="pt-6">
        {tabs.map((tab) => {
          if (!mountedTabs.has(tab.id)) return null;
          return (
            <div key={tab.id} className={activeTab === tab.id ? "" : "hidden"}>
              {tab.content}
            </div>
          );
        })}
      </div>
    </div>
  );
}
