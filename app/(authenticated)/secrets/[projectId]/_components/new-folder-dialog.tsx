"use client";

import React, { useState, useRef, useEffect } from "react";
import { X, Folder } from "lucide-react";
import { createFolderInEnvsAction } from "../../actions";

interface NewFolderDialogProps {
  projectId: string;
  secretPath: string;
  writableEnvs: string[];
  onClose: () => void;
  onCreated: () => void;
}

export function NewFolderDialog({
  projectId,
  secretPath,
  writableEnvs,
  onClose,
  onCreated,
}: NewFolderDialogProps): React.JSX.Element {
  const [name, setName] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function handleSubmit() {
    const trimmed = name.trim();
    if (!trimmed) {
      setErrors(["Folder name is required."]);
      return;
    }
    setErrors([]);
    setIsSubmitting(true);
    try {
      const results = await createFolderInEnvsAction(
        { project_id: projectId, secret_path: secretPath },
        trimmed,
        writableEnvs,
      );
      const failures = results.filter((r) => r.status === "failed");
      if (failures.length > 0) {
        setErrors(failures.map((f) => `${f.env}: ${f.error ?? "unknown error"}`));
        setIsSubmitting(false);
        return;
      }
      onCreated();
    } catch (err) {
      setErrors([err instanceof Error ? err.message : "Unexpected error."]);
      setIsSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="New folder"
        className="relative w-full max-w-md rounded-xl bg-white shadow-xl border border-slate-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center gap-3 border-b border-slate-200 px-6 py-4">
          <Folder className="h-4 w-4 text-amber-600" aria-hidden="true" />
          <h2 className="text-base font-semibold text-slate-900">New folder</h2>
          <span className="flex-1" />
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="rounded p-1 text-slate-400 hover:text-slate-600 hover:bg-slate-100"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="flex flex-col gap-5 px-6 py-5">
          {/* Name */}
          <div>
            <label
              htmlFor="folder-name"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Name
            </label>
            <input
              id="folder-name"
              ref={inputRef}
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="my-folder"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
              onKeyDown={(e) => { if (e.key === "Enter") void handleSubmit(); }}
            />
          </div>

          {/* Errors */}
          {errors.length > 0 && (
            <ul className="rounded-lg bg-red-50 border border-red-200 px-4 py-2.5 text-xs text-red-700" role="alert">
              {errors.map((err, i) => <li key={i}>{err}</li>)}
            </ul>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 border-t border-slate-200 px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void handleSubmit()}
            disabled={isSubmitting}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {isSubmitting ? "Creating…" : "Create folder"}
          </button>
        </div>
      </div>
    </div>
  );
}
