"use client";

import React, { useState, useRef, useEffect } from "react";
import { X, KeyRound, Link } from "lucide-react";
import { envChipClasses } from "@/lib/secrets/env-style";
import { createSecretInEnvsAction } from "../../actions";
import { SecretReferenceBuilder } from "./secret-reference-builder";

interface NewSecretDialogProps {
  projectId: string;
  secretPath: string;
  writableEnvs: string[];
  onClose: () => void;
  onCreated: () => void;
}

export function NewSecretDialog({
  projectId,
  secretPath,
  writableEnvs,
  onClose,
  onCreated,
}: NewSecretDialogProps): React.JSX.Element {
  const [name, setName] = useState("");
  const [valuesByEnv, setValuesByEnv] = useState<Record<string, string>>(
    Object.fromEntries(writableEnvs.map((e) => [e, ""])),
  );
  // Which envs are in "reference picker" mode
  const [refModeByEnv, setRefModeByEnv] = useState<Record<string, boolean>>(
    Object.fromEntries(writableEnvs.map((e) => [e, false])),
  );
  const [errors, setErrors] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    nameRef.current?.focus();
  }, []);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  function toggleRefMode(env: string) {
    setRefModeByEnv((prev) => ({ ...prev, [env]: !prev[env] }));
  }

  function setRef(env: string, ref: string) {
    setValuesByEnv((prev) => ({ ...prev, [env]: ref }));
    // Collapse the picker after selection
    setRefModeByEnv((prev) => ({ ...prev, [env]: false }));
  }

  async function handleSubmit() {
    const trimmedName = name.trim();
    const errs: string[] = [];
    if (!trimmedName) errs.push("Secret name is required.");
    const hasAtLeastOneValue = Object.values(valuesByEnv).some((v) => v !== "");
    if (!hasAtLeastOneValue) errs.push("Provide a value for at least one environment.");
    if (errs.length > 0) {
      setErrors(errs);
      return;
    }
    setErrors([]);
    setIsSubmitting(true);
    try {
      const results = await createSecretInEnvsAction(
        { project_id: projectId, secret_path: secretPath },
        trimmedName,
        valuesByEnv,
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
        aria-label="New secret"
        className="relative w-full max-w-lg rounded-xl bg-white shadow-xl border border-slate-200 max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center gap-3 border-b border-slate-200 px-6 py-4 shrink-0">
          <KeyRound className="h-4 w-4 text-slate-500" aria-hidden="true" />
          <h2 className="text-base font-semibold text-slate-900">New secret</h2>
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
        <div className="flex flex-col gap-5 px-6 py-5 overflow-y-auto">
          {/* Name */}
          <div>
            <label
              htmlFor="secret-name"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Name
            </label>
            <input
              id="secret-name"
              ref={nameRef}
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="MY_SECRET_KEY"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
              onKeyDown={(e) => { if (e.key === "Enter") void handleSubmit(); }}
            />
          </div>

          {/* Per-env values */}
          <div className="flex flex-col gap-4">
            <p className="text-sm font-medium text-slate-700">Values</p>
            {writableEnvs.map((env) => {
              const isRef = refModeByEnv[env];
              const value = valuesByEnv[env] ?? "";
              return (
                <div key={env} className="flex flex-col gap-2">
                  {/* Env row */}
                  <div className="flex items-center gap-3">
                    <span
                      className={`inline-flex w-20 shrink-0 items-center justify-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${envChipClasses(env)}`}
                    >
                      {env}
                    </span>
                    {isRef ? (
                      <div className="flex-1 rounded-lg border border-blue-300 bg-blue-50 px-3 py-2 font-mono text-xs text-blue-700 truncate min-w-0">
                        {value || <span className="text-slate-400 italic">pick a secret below</span>}
                      </div>
                    ) : (
                      <input
                        type="text"
                        value={value}
                        onChange={(e) =>
                          setValuesByEnv((prev) => ({ ...prev, [env]: e.target.value }))
                        }
                        placeholder="leave blank to skip"
                        className="flex-1 rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    )}
                    <button
                      type="button"
                      onClick={() => toggleRefMode(env)}
                      title={isRef ? "Switch to plain value" : "Use a reference to another secret"}
                      className={`shrink-0 rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors ${
                        isRef
                          ? "border-blue-500 bg-blue-600 text-white hover:bg-blue-700"
                          : "border-slate-300 text-slate-500 hover:border-blue-400 hover:text-blue-600"
                      }`}
                      aria-pressed={isRef}
                    >
                      <Link className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>

                  {/* Reference picker — inline below the row */}
                        {isRef && (
                          <div className="ml-[92px]">
                            <SecretReferenceBuilder
                              projectId={projectId}
                              env={env}
                              onReference={(ref) => setRef(env, ref)}
                            />
                          </div>
                        )}
                </div>
              );
            })}
          </div>

          {/* Errors */}
          {errors.length > 0 && (
            <ul className="rounded-lg bg-red-50 border border-red-200 px-4 py-2.5 text-xs text-red-700" role="alert">
              {errors.map((err, i) => <li key={i}>{err}</li>)}
            </ul>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 border-t border-slate-200 px-6 py-4 shrink-0">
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
            {isSubmitting ? "Creating…" : "Create secret"}
          </button>
        </div>
      </div>
    </div>
  );
}
