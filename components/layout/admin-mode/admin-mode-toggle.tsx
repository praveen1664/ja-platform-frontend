"use client";

import { useState, useTransition } from "react";
import { enableAdminMode } from "@/app/actions/admin-mode";

interface AdminModeToggleProps {
  active: boolean;
}

/** User-menu control that opts into admin mode after a confirmation dialog. */
export function AdminModeToggle({ active }: AdminModeToggleProps) {
  const [confirming, setConfirming] = useState(false);
  const [pending, startTransition] = useTransition();

  if (active) {
    return (
      <span className="px-4 py-2 text-sm font-medium text-amber-700">
        Admin mode: ON
      </span>
    );
  }

  return (
    <>
      <button
        onClick={() => setConfirming(true)}
        className="px-4 py-2 text-sm font-medium text-amber-700 hover:bg-amber-50 rounded-md transition-colors"
      >
        Enable admin mode
      </button>
      {confirming && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40">
          <div className="w-full max-w-md rounded-lg bg-white p-6 shadow-xl">
            <h2 className="text-lg font-semibold text-gray-900">Enable admin mode?</h2>
            <p className="mt-2 text-sm text-gray-600">
              This grants elevated cross-project access. Continue?
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                onClick={() => setConfirming(false)}
                className="px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 rounded-md"
              >
                Cancel
              </button>
              <button
                disabled={pending}
                onClick={() =>
                  startTransition(async () => {
                    await enableAdminMode();
                    setConfirming(false);
                  })
                }
                className="px-4 py-2 text-sm font-medium text-white bg-amber-600 hover:bg-amber-700 rounded-md disabled:opacity-50"
              >
                Continue
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
