"use client";

import React, { useState, useEffect, useRef } from "react";
import type { SecretMeta, SecretWriteBody } from "@/lib/types/secrets.types";
import { revealSecret, createSecretAction, updateSecretAction } from "../../actions";
import { validateAgainstSchema } from "@/lib/schema/validate-against-schema";

const REMASK_DELAY_MS = 30_000;

// Context-bound fields that come from props and are never shown to the user as
// editable inputs in create/edit mode.
const CONTEXT_FIELDS = new Set(["project_id", "environment", "secret_path"]);

export interface SecretSlideoverProps {
  mode: "view" | "edit" | "create";
  projectId: string;
  environment: string;
  secretPath: string;
  secret?: SecretMeta;
  createSchema?: Record<string, unknown>;
  canWrite: boolean;
  onClose: () => void;
  onEdit?: () => void;
  onMutated: () => void;
}

export function SecretSlideover({
  mode,
  projectId,
  environment,
  secretPath,
  secret,
  createSchema,
  canWrite,
  onClose,
  onEdit,
  onMutated,
}: SecretSlideoverProps): React.JSX.Element {
  // ---- view: reveal state ----
  const [revealedValue, setRevealedValue] = useState<string | null>(null);
  const [revealComment, setRevealComment] = useState<string | undefined>(undefined);
  const [isRevealing, setIsRevealing] = useState(false);
  const remaskTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mountedRef = useRef(true);

  // ---- edit / create: form state ----
  // We use simple controlled inputs keyed by field name.
  const [fieldValues, setFieldValues] = useState<Record<string, string>>({});
  const [formErrors, setFormErrors] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Pre-fill key when editing
  useEffect(() => {
    if (mode === "edit" && secret) {
      setFieldValues({ name: secret.key });
    } else if (mode === "create") {
      setFieldValues({});
    }
  }, [mode, secret]);

  // Clear remask timer on unmount and mark as unmounted
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (remaskTimer.current) clearTimeout(remaskTimer.current);
    };
  }, []);

  function scheduleRemask() {
    if (remaskTimer.current) clearTimeout(remaskTimer.current);
    remaskTimer.current = setTimeout(() => {
      if (mountedRef.current) {
        setRevealedValue(null);
        setRevealComment(undefined);
      }
    }, REMASK_DELAY_MS);
  }

  async function handleReveal() {
    if (!secret) return;
    setFormErrors([]);
    setIsRevealing(true);
    try {
      const result = await revealSecret({
        project_id: projectId,
        environment,
        secret_path: secretPath,
        name: secret.key,
      });
      if (!result.ok) {
        setFormErrors([result.error]);
        return;
      }
      setRevealedValue(result.value);
      setRevealComment(result.comment);
      scheduleRemask();
    } finally {
      setIsRevealing(false);
    }
  }

  async function handleCopy() {
    if (!secret) return;
    setFormErrors([]);
    // Fetch the value WITHOUT setting revealed state — display stays masked.
    const result = await revealSecret({
      project_id: projectId,
      environment,
      secret_path: secretPath,
      name: secret.key,
    });
    if (!result.ok) {
      setFormErrors([result.error]);
      return;
    }
    await navigator.clipboard.writeText(result.value);
    // Do NOT call setRevealedValue — the plaintext is never rendered.
  }

  function handleClose() {
    // Re-mask on close
    setRevealedValue(null);
    setRevealComment(undefined);
    if (remaskTimer.current) clearTimeout(remaskTimer.current);
    onClose();
  }

  // ---- Determine user-editable schema fields ----
  // For create: all properties except context-bound ones.
  // For edit: same but "name" is shown read-only.
  function getSchemaFields(): string[] {
    if (!createSchema) return ["name", "value"];
    const props = (createSchema.properties as Record<string, unknown>) ?? {};
    return Object.keys(props).filter((f) => !CONTEXT_FIELDS.has(f));
  }

  function buildBody(): SecretWriteBody {
    return {
      project_id: projectId,
      environment,
      secret_path: secretPath,
      name: fieldValues.name ?? "",
      value: fieldValues.value ?? "",
    };
  }

  async function handleSubmit() {
    setFormErrors([]);
    const body = buildBody();

    // Validate if a schema was provided
    if (createSchema) {
      const { valid, errors } = validateAgainstSchema(
        createSchema as Parameters<typeof validateAgainstSchema>[0],
        body,
      );
      if (!valid) {
        setFormErrors(errors);
        return;
      }
    } else if (!fieldValues.name || !fieldValues.value) {
      setFormErrors(["name and value are required"]);
      return;
    }

    setIsSubmitting(true);
    try {
      let res: { ok: true } | { ok: false; error: string } | undefined;
      if (mode === "create") {
        res = await createSecretAction(body);
      } else if (mode === "edit") {
        res = await updateSecretAction(body);
      }
      if (res && !res.ok) {
        setFormErrors([res.error]);
        return;
      }
      onMutated();
    } finally {
      setIsSubmitting(false);
    }
  }

  // ---- Render ----
  const title =
    mode === "view"
      ? secret?.key ?? "Secret"
      : mode === "edit"
        ? `Edit ${secret?.key ?? "Secret"}`
        : "New Secret";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col bg-white shadow-xl"
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-gray-200 px-6 py-4">
        <h2 className="text-base font-semibold text-gray-900">{title}</h2>
        <button
          type="button"
          aria-label="Close"
          onClick={handleClose}
          className="rounded p-1 text-gray-400 hover:text-gray-600"
        >
          ✕
        </button>
      </div>

      {/* Body */}
      <div className="flex flex-1 flex-col gap-4 overflow-y-auto px-6 py-4">
        {/* VIEW MODE */}
        {mode === "view" && secret && (
          <>
            <div>
              <label className="mb-1 block text-xs font-medium uppercase tracking-wide text-gray-500">
                Key
              </label>
              <p className="rounded bg-gray-50 px-3 py-2 font-mono text-sm text-gray-900">
                {secret.key}
              </p>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium uppercase tracking-wide text-gray-500">
                Value
              </label>
              <div className="flex items-center gap-2 rounded bg-gray-50 px-3 py-2 font-mono text-sm text-gray-900">
                <span className="flex-1 select-none">
                  {revealedValue !== null ? revealedValue : "••••••••"}
                </span>
                <button
                  type="button"
                  onClick={handleReveal}
                  disabled={isRevealing || revealedValue !== null}
                  className="text-xs text-blue-600 hover:underline disabled:opacity-50"
                >
                  {isRevealing ? "Loading…" : "Reveal"}
                </button>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="text-xs text-blue-600 hover:underline"
                >
                  Copy
                </button>
              </div>
              {revealComment && (
                <p className="mt-1 text-xs text-gray-500">Comment: {revealComment}</p>
              )}
            </div>

            <div className="flex items-center gap-2 text-xs text-gray-500">
              <span>Version {secret.version}</span>
              {secret.updated_at && <span>· Updated {secret.updated_at}</span>}
            </div>

            {!canWrite && (
              <p className="rounded bg-yellow-50 px-3 py-2 text-xs text-yellow-700">
                read-only — you do not have write permission for this environment
              </p>
            )}
          </>
        )}

        {/* EDIT MODE */}
        {mode === "edit" && secret && (
          <>
            <div>
              <label className="mb-1 block text-xs font-medium uppercase tracking-wide text-gray-500">
                Key
              </label>
              <input
                type="text"
                value={fieldValues.name ?? secret.key}
                disabled
                className="w-full rounded border border-gray-200 bg-gray-100 px-3 py-2 font-mono text-sm text-gray-500"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium uppercase tracking-wide text-gray-500">
                Value
              </label>
              <input
                type="text"
                placeholder="value"
                value={fieldValues.value ?? ""}
                onChange={(e) => setFieldValues((prev) => ({ ...prev, value: e.target.value }))}
                className="w-full rounded border border-gray-300 px-3 py-2 font-mono text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {/* Comment field — only if schema declares it */}
            {createSchema &&
              (createSchema.properties as Record<string, unknown> | undefined)?.comment !==
                undefined && (
                <div>
                  <label className="mb-1 block text-xs font-medium uppercase tracking-wide text-gray-500">
                    Comment
                  </label>
                  <input
                    type="text"
                    placeholder="comment"
                    value={fieldValues.comment ?? ""}
                    onChange={(e) =>
                      setFieldValues((prev) => ({ ...prev, comment: e.target.value }))
                    }
                    className="w-full rounded border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              )}
          </>
        )}

        {/* CREATE MODE */}
        {mode === "create" && (
          <>
            {getSchemaFields().map((field) => (
              <div key={field}>
                <label className="mb-1 block text-xs font-medium uppercase tracking-wide text-gray-500">
                  {field}
                </label>
                <input
                  type="text"
                  placeholder={field}
                  value={fieldValues[field] ?? ""}
                  onChange={(e) =>
                    setFieldValues((prev) => ({ ...prev, [field]: e.target.value }))
                  }
                  className="w-full rounded border border-gray-300 px-3 py-2 font-mono text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            ))}
          </>
        )}

        {/* Validation errors */}
        {formErrors.length > 0 && (
          <ul className="rounded bg-red-50 px-3 py-2 text-xs text-red-700" role="alert">
            {formErrors.map((err, i) => (
              <li key={i}>{err}</li>
            ))}
          </ul>
        )}
      </div>

      {/* Footer actions */}
      <div className="flex items-center justify-end gap-2 border-t border-gray-200 px-6 py-4">
        <button
          type="button"
          onClick={handleClose}
          className="rounded border border-gray-300 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
        >
          Cancel
        </button>

        {mode === "view" && canWrite && (
          <button
            type="button"
            onClick={() => onEdit?.()}
            className="rounded bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700"
          >
            Edit
          </button>
        )}

        {(mode === "edit" || mode === "create") && (
          <button
            type="button"
            onClick={handleSubmit}
            disabled={isSubmitting}
            className="rounded bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {isSubmitting ? "Saving…" : mode === "create" ? "Create" : "Save"}
          </button>
        )}
      </div>
    </div>
  );
}
