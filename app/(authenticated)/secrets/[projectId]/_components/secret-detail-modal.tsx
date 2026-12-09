"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import NextLink from "next/link";
import { KeyRound, Eye, EyeOff, Copy, Check, SquarePen, Plus, X, ArrowUpRight, Link } from "lucide-react";
import { SecretReferenceBuilder } from "./secret-reference-builder";
import { validateAgainstSchema } from "@/lib/schema/validate-against-schema";
import { envChipClasses } from "@/lib/secrets/env-style";
import { parseSecretReference } from "@/lib/secrets/parse-secret-reference";
import {
  revealSecret,
  createSecretAction,
  updateSecretAction,
} from "../../actions";

const REMASK_DELAY_MS = 30_000;
const COPY_FLASH_MS = 1_500;
const SAVED_FLASH_MS = 2_000;

export interface SecretDetailModalProps {
  secretKey: string;
  projectId: string;
  secretPath: string;
  envColumns: string[];
  writeByEnv: Record<string, boolean>;
  presentIn: string[];
  createSchema?: Record<string, unknown>;
  onClose: () => void;
  onMutated: () => void;
}

interface EnvRowState {
  /** Revealed plaintext, null = masked */
  revealed: string | null;
  /** True while the Reveal network call is in-flight */
  isRevealing: boolean;
  /** True while the Copy network call is in-flight */
  isCopying: boolean;
  /** True for ~1.5 s after a successful copy */
  copied: boolean;
  /** Edit mode: null = not editing; string = current input value */
  editValue: string | null;
  /** True while the Edit save is in-flight */
  isSaving: boolean;
  /** Save error, if any */
  saveError: string | null;
  /** True for ~2 s after a successful edit/create save */
  saved: boolean;
  /** Create mode: null = not creating; string = current input value */
  createValue: string | null;
  /** True while the Create save is in-flight */
  isCreating: boolean;
  /** Create error, if any */
  createError: string | null;
  /** True when the edit form is in reference-picker mode */
  editRefMode: boolean;
  /** True when the create form is in reference-picker mode */
  createRefMode: boolean;

}

function makeInitialState(): EnvRowState {
  return {
    revealed: null,
    isRevealing: false,
    isCopying: false,
    copied: false,
    editValue: null,
    isSaving: false,
    saveError: null,
    saved: false,
    createValue: null,
    isCreating: false,
    createError: null,
    editRefMode: false,
    createRefMode: false,
  };
}

export function SecretDetailModal({
  secretKey,
  projectId,
  secretPath,
  envColumns,
  writeByEnv,
  presentIn,
  createSchema,
  onClose,
  onMutated,
}: SecretDetailModalProps): React.JSX.Element {
  const [rowState, setRowState] = useState<Record<string, EnvRowState>>(() =>
    Object.fromEntries(envColumns.map((env) => [env, makeInitialState()])),
  );

  // Per-env remask timers
  const remaskTimers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  // Per-env copy flash timers
  const copyTimers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  // Per-env saved flash timers
  const savedTimers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    // Capture ref values inside the effect for cleanup (react-hooks/exhaustive-deps)
    const remask = remaskTimers.current;
    const copy = copyTimers.current;
    const saved = savedTimers.current;
    return () => {
      mountedRef.current = false;
      Object.values(remask).forEach(clearTimeout);
      Object.values(copy).forEach(clearTimeout);
      Object.values(saved).forEach(clearTimeout);
    };
  }, []);

  const patchEnv = useCallback(
    (env: string, patch: Partial<EnvRowState>) => {
      if (!mountedRef.current) return;
      setRowState((prev) => ({
        ...prev,
        [env]: { ...prev[env], ...patch },
      }));
    },
    [],
  );

  function scheduleRemask(env: string) {
    if (remaskTimers.current[env]) clearTimeout(remaskTimers.current[env]);
    remaskTimers.current[env] = setTimeout(() => {
      if (mountedRef.current) patchEnv(env, { revealed: null });
    }, REMASK_DELAY_MS);
  }

  function scheduleSavedFlash(env: string) {
    if (savedTimers.current[env]) clearTimeout(savedTimers.current[env]);
    savedTimers.current[env] = setTimeout(() => {
      if (mountedRef.current) patchEnv(env, { saved: false });
    }, SAVED_FLASH_MS);
  }

  async function handleReveal(env: string) {
    // If already revealed, hide immediately and cancel the remask timer
    if (rowState[env]?.revealed !== null) {
      if (remaskTimers.current[env]) {
        clearTimeout(remaskTimers.current[env]);
        delete remaskTimers.current[env];
      }
      patchEnv(env, { revealed: null });
      return;
    }
    patchEnv(env, { isRevealing: true });
    try {
      const result = await revealSecret({
        project_id: projectId,
        environment: env,
        secret_path: secretPath,
        name: secretKey,
      });
      if (!result.ok) {
        patchEnv(env, { isRevealing: false });
        return;
      }
      patchEnv(env, { revealed: result.value, isRevealing: false });
      scheduleRemask(env);
    } catch {
      patchEnv(env, { isRevealing: false });
    }
  }

  async function handleCopy(env: string) {
    patchEnv(env, { isCopying: true });
    try {
      const result = await revealSecret({
        project_id: projectId,
        environment: env,
        secret_path: secretPath,
        name: secretKey,
      });
      if (!result.ok) {
        patchEnv(env, { isCopying: false });
        return;
      }
      await navigator.clipboard.writeText(result.value);
      // Do NOT set revealed — display stays masked
      patchEnv(env, { isCopying: false, copied: true });
      if (copyTimers.current[env]) clearTimeout(copyTimers.current[env]);
      copyTimers.current[env] = setTimeout(() => {
        if (mountedRef.current) patchEnv(env, { copied: false });
      }, COPY_FLASH_MS);
    } catch {
      patchEnv(env, { isCopying: false });
    }
  }

  function handleEditStart(env: string) {
    patchEnv(env, { editValue: "", saveError: null });
  }

  async function handleEditSave(env: string) {
    const value = rowState[env]?.editValue ?? "";
    patchEnv(env, { isSaving: true, saveError: null });
    try {
      const res = await updateSecretAction({
        project_id: projectId,
        environment: env,
        secret_path: secretPath,
        name: secretKey,
        value,
      });
      if (!res.ok) {
        patchEnv(env, { isSaving: false, saveError: res.error });
        return;
      }
      // Exit edit mode and flash "Saved" — keep modal open
      patchEnv(env, { isSaving: false, editValue: null, saved: true });
      scheduleSavedFlash(env);
      // Refresh underlying data after indicator is visible
      onMutated();
    } catch (err) {
      patchEnv(env, {
        isSaving: false,
        saveError: err instanceof Error ? err.message : "Save failed",
      });
    }
  }

  function handleEditCancel(env: string) {
    patchEnv(env, { editValue: null, saveError: null });
  }

  function handleCreateStart(env: string) {
    patchEnv(env, { createValue: "", createError: null });
  }

  async function handleCreateSave(env: string) {
    const value = rowState[env]?.createValue ?? "";
    const body = {
      project_id: projectId,
      environment: env,
      secret_path: secretPath,
      name: secretKey,
      value,
    };

    // Validate against schema if present
    if (createSchema) {
      const { valid, errors } = validateAgainstSchema(
        createSchema as Parameters<typeof validateAgainstSchema>[0],
        body,
      );
      if (!valid) {
        patchEnv(env, { createError: errors.join("; ") });
        return;
      }
    } else if (!value) {
      patchEnv(env, { createError: "value is required" });
      return;
    }

    patchEnv(env, { isCreating: true, createError: null });
    try {
      const res = await createSecretAction(body);
      if (!res.ok) {
        patchEnv(env, { isCreating: false, createError: res.error });
        return;
      }
      // Exit create mode and flash "Saved" — keep modal open
      patchEnv(env, { isCreating: false, createValue: null, saved: true });
      scheduleSavedFlash(env);
      // Refresh underlying data after indicator is visible
      onMutated();
    } catch (err) {
      patchEnv(env, {
        isCreating: false,
        createError: err instanceof Error ? err.message : "Create failed",
      });
    }
  }

  function handleCreateCancel(env: string) {
    patchEnv(env, { createValue: null, createError: null });
  }

  function handleClose() {
    // Clear all timers before closing
    Object.values(remaskTimers.current).forEach(clearTimeout);
    Object.values(copyTimers.current).forEach(clearTimeout);
    Object.values(savedTimers.current).forEach(clearTimeout);
    onClose();
  }

  // Close on Escape
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") handleClose();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
    // handleClose is stable enough for this usage (depends only on onClose ref)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm"
      onClick={(e) => {
        // Close on overlay click
        if (e.target === e.currentTarget) handleClose();
      }}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={secretKey}
        className="relative max-h-[80vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-white shadow-xl border border-slate-200 p-6"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="mb-5 flex items-center gap-3">
          <KeyRound className="h-5 w-5 shrink-0 text-slate-500" aria-hidden="true" />
          <h2 className="font-mono font-medium text-slate-900 text-base">{secretKey}</h2>
          <span className="inline-flex items-center rounded border bg-slate-100 border-slate-200 px-2 py-0.5 text-xs text-slate-500 font-mono">
            {secretPath}
          </span>
          <span className="flex-1" />
          <button
            type="button"
            aria-label="Close"
            onClick={handleClose}
            className="shrink-0 rounded p-1 text-slate-400 hover:text-slate-600 hover:bg-slate-100"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Per-env rows */}
        <div className="flex flex-col gap-3">
          {envColumns.map((env) => {
            const state = rowState[env] ?? makeInitialState();
            const exists = presentIn.includes(env);
            const canWrite = !!writeByEnv[env];

            return (
              <div
                key={env}
                className="rounded-lg border border-slate-100 bg-slate-50 p-3"
              >
                {/* Env label row */}
                <div className="mb-2.5 flex items-center gap-2">
                  <span
                    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${envChipClasses(env)}`}
                  >
                    {env}
                  </span>
                  {/* Transient status badges — aria-live so screen readers announce them */}
                  <span aria-live="polite" className="flex items-center gap-2">
                    {state.saved && (
                      <span className="inline-flex items-center gap-1 bg-green-100 text-green-700 border border-green-200 rounded-full px-2 py-0.5 text-xs">
                        <Check className="h-3 w-3" aria-hidden="true" />
                        Saved
                      </span>
                    )}
                    {state.copied && (
                      <span className="inline-flex items-center gap-1 bg-green-100 text-green-700 border border-green-200 rounded-full px-2 py-0.5 text-xs">
                        <Check className="h-3 w-3" aria-hidden="true" />
                        Copied
                      </span>
                    )}
                  </span>
                </div>

                {exists ? (
                  /* ---- Secret exists in this env ---- */
                  <>
                    {/* Value row */}
                    <div className="flex flex-col gap-2">
                      {(() => {
                        const ref = state.revealed !== null
                          ? parseSecretReference(state.revealed)
                          : null;

                        return ref ? (
                          /* ---- Reference value ---- */
                          <div className="flex flex-col gap-2">
                            <div className="rounded bg-amber-50 border border-amber-200 px-3 py-2 text-xs">
                              <div className="flex items-center gap-1.5 mb-1.5 text-amber-700 font-medium">
                                <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                Secret reference
                              </div>
                              <div className="flex flex-wrap gap-x-3 gap-y-1 font-mono text-slate-700">
                                <span><span className="text-slate-400">env</span> {ref.environment}</span>
                                <span><span className="text-slate-400">path</span> {ref.secretPath}</span>
                                <span><span className="text-slate-400">key</span> {ref.key}</span>
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <NextLink
                                href={`/secrets/${encodeURIComponent(projectId)}?path=${encodeURIComponent(ref.secretPath)}&secret=${encodeURIComponent(ref.key)}`}
                                onClick={handleClose}
                                className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium text-blue-600 hover:bg-blue-50 border border-blue-200"
                              >
                                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                                Go to secret
                              </NextLink>
                              <button
                                type="button"
                                onClick={() => void handleReveal(env)}
                                className="rounded p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100"
                                aria-label={`hide ${env}`}
                              >
                                <EyeOff className="h-4 w-4" aria-hidden="true" />
                              </button>
                              {canWrite && state.editValue === null && (
                                <button
                                  type="button"
                                  onClick={() => handleEditStart(env)}
                                  className="rounded p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100"
                                  aria-label={`Edit ${env}`}
                                >
                                  <SquarePen className="h-4 w-4" aria-hidden="true" />
                                </button>
                              )}
                            </div>
                          </div>
                        ) : (
                          /* ---- Normal value ---- */
                          <>
                            <div className="rounded bg-white px-2 py-1.5 font-mono text-sm select-none border border-slate-200">
                              {state.revealed !== null ? (
                                <div className="max-h-32 overflow-y-auto whitespace-pre-wrap break-all text-slate-900">
                                  {state.revealed}
                                </div>
                              ) : (
                                <span className="text-slate-600">{"••••••••"}</span>
                              )}
                            </div>
                            <div className="flex items-center gap-2">
                              {/* Reveal / hide button */}
                              <button
                                type="button"
                                onClick={() => void handleReveal(env)}
                                disabled={state.isRevealing}
                                className="rounded p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 disabled:opacity-40"
                                aria-label={state.revealed !== null ? `hide ${env}` : `reveal ${env}`}
                              >
                                {state.revealed !== null ? (
                                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                                ) : (
                                  <Eye className="h-4 w-4" aria-hidden="true" />
                                )}
                              </button>
                              {/* Copy button */}
                              <button
                                type="button"
                                onClick={() => void handleCopy(env)}
                                disabled={state.isCopying}
                                className="rounded p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 disabled:opacity-40"
                                aria-label={`Copy ${env}`}
                              >
                                {state.copied ? (
                                  <Check className="h-4 w-4 text-green-600" aria-hidden="true" />
                                ) : (
                                  <Copy className="h-4 w-4" aria-hidden="true" />
                                )}
                              </button>
                              {/* Edit affordance */}
                              {canWrite && state.editValue === null && (
                                <button
                                  type="button"
                                  onClick={() => handleEditStart(env)}
                                  className="rounded p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100"
                                  aria-label={`Edit ${env}`}
                                >
                                  <SquarePen className="h-4 w-4" aria-hidden="true" />
                                </button>
                              )}
                            </div>
                          </>
                        );
                      })()}
                    </div>

                    {/* Edit inline form */}
                    {state.editValue !== null && (
                      <div className="mt-2 flex flex-col gap-2">
                        <div className="flex items-center gap-2">
                          {state.editRefMode ? (
                            <div className="flex-1 rounded border border-blue-300 bg-blue-50 px-2 py-1 font-mono text-xs text-blue-700 truncate">
                              {state.editValue || <span className="text-slate-400 italic">pick a secret below</span>}
                            </div>
                          ) : (
                            <input
                              type="text"
                              value={state.editValue}
                              onChange={(e) => patchEnv(env, { editValue: e.target.value })}
                              placeholder="new value"
                              className="flex-1 rounded border border-slate-300 px-2 py-1 font-mono text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                              aria-label={`New value for ${env}`}
                            />
                          )}
                          <button
                            type="button"
                            title={state.editRefMode ? "Switch to plain value" : "Reference another secret"}
                            onClick={() => patchEnv(env, { editRefMode: !state.editRefMode })}
                            className={`shrink-0 rounded border p-1.5 transition-colors ${
                              state.editRefMode
                                ? "border-blue-500 bg-blue-600 text-white hover:bg-blue-700"
                                : "border-slate-300 text-slate-500 hover:border-blue-400 hover:text-blue-600"
                            }`}
                            aria-pressed={state.editRefMode}
                          >
                            <Link className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleEditSave(env)}
                            disabled={state.isSaving}
                            className="rounded bg-blue-600 px-2 py-1 text-xs text-white hover:bg-blue-700 disabled:opacity-50"
                          >
                            {state.isSaving ? "Saving…" : "Save"}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleEditCancel(env)}
                            className="rounded border border-slate-300 px-2 py-1 text-xs text-slate-700 hover:bg-slate-50"
                          >
                            Cancel
                          </button>
                        </div>
                        {state.editRefMode && (
                          <SecretReferenceBuilder
                            projectId={projectId}
                            env={env}
                            onReference={(ref) => patchEnv(env, { editValue: ref, editRefMode: false })}
                          />
                        )}
                      </div>
                    )}
                    {state.saveError && (
                      <p className="mt-1 text-xs text-red-600">{state.saveError}</p>
                    )}
                  </>
                ) : (
                  /* ---- Secret NOT in this env ---- */
                  <>
                    <div className="flex items-center gap-2 text-sm text-slate-400">
                      <span>— not set</span>
                      {canWrite && state.createValue === null && (
                        <button
                          type="button"
                          onClick={() => handleCreateStart(env)}
                          className="ml-1 inline-flex items-center gap-1 rounded p-1 text-blue-600 hover:bg-blue-50"
                          aria-label={`Create ${env}`}
                        >
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                          <span className="text-xs">Create</span>
                        </button>
                      )}
                    </div>

                    {/* Create inline form */}
                    {state.createValue !== null && (
                      <div className="mt-2 flex flex-col gap-2">
                        <div className="flex items-center gap-2">
                          {state.createRefMode ? (
                            <div className="flex-1 rounded border border-blue-300 bg-blue-50 px-2 py-1 font-mono text-xs text-blue-700 truncate">
                              {state.createValue || <span className="text-slate-400 italic">pick a secret below</span>}
                            </div>
                          ) : (
                            <input
                              type="text"
                              value={state.createValue}
                              onChange={(e) => patchEnv(env, { createValue: e.target.value })}
                              placeholder="value"
                              className="flex-1 rounded border border-slate-300 px-2 py-1 font-mono text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                              aria-label={`Value for ${env}`}
                            />
                          )}
                          <button
                            type="button"
                            title={state.createRefMode ? "Switch to plain value" : "Reference another secret"}
                            onClick={() => patchEnv(env, { createRefMode: !state.createRefMode })}
                            className={`shrink-0 rounded border p-1.5 transition-colors ${
                              state.createRefMode
                                ? "border-blue-500 bg-blue-600 text-white hover:bg-blue-700"
                                : "border-slate-300 text-slate-500 hover:border-blue-400 hover:text-blue-600"
                            }`}
                            aria-pressed={state.createRefMode}
                          >
                            <Link className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleCreateSave(env)}
                            disabled={state.isCreating}
                            className="rounded bg-blue-600 px-2 py-1 text-xs text-white hover:bg-blue-700 disabled:opacity-50"
                          >
                            {state.isCreating ? "Creating…" : "Create"}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleCreateCancel(env)}
                            className="rounded border border-slate-300 px-2 py-1 text-xs text-slate-700 hover:bg-slate-50"
                          >
                            Cancel
                          </button>
                        </div>
                        {state.createRefMode && (
                          <SecretReferenceBuilder
                            projectId={projectId}
                            env={env}
                            onReference={(ref) => patchEnv(env, { createValue: ref, createRefMode: false })}
                          />
                        )}
                      </div>
                    )}
                    {state.createError && (
                      <p className="mt-1 text-xs text-red-600">{state.createError}</p>
                    )}
                  </>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
