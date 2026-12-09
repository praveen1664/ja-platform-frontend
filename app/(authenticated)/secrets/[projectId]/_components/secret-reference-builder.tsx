"use client";

import React, { useState, useEffect } from "react";
import { ChevronRight, Loader2, CornerLeftUp } from "lucide-react";
import { fetchSecretsAtPath } from "../../actions";

interface SecretReferenceBuilderProps {
  projectId: string;
  /** The environment this reference belongs to — cross-env references are not allowed */
  env: string;
  /** Called with the completed ${...} reference string */
  onReference: (ref: string) => void;
}

interface PickerState {
  env: string;
  path: string; // current browsed path, e.g. "/apps/authentik"
  folders: string[];
  secrets: string[];
  loading: boolean;
}

function buildReference(env: string, path: string, key: string): string {
  // Convert path segments to dot notation: /apps/authentik/agent-maya → apps.authentik.agent-maya
  const segments = path.split("/").filter(Boolean);
  const inner = [env, ...segments, key].join(".");
  return `\${${inner}}`;
}

function joinPath(base: string, segment: string): string {
  return base === "/" ? `/${segment}` : `${base}/${segment}`;
}

export function SecretReferenceBuilder({
  projectId,
  env,
  onReference,
}: SecretReferenceBuilderProps): React.JSX.Element {
  const [path, setPath] = useState("/");
  const [folders, setFolders] = useState<string[]>([]);
  const [secrets, setSecrets] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);

  // Fetch whenever env or path changes
  useEffect(() => {
    if (!env) return;
    let cancelled = false;
    setLoading(true);
    setFolders([]);
    setSecrets([]);
    void fetchSecretsAtPath(projectId, env, path).then((res) => {
      if (cancelled) return;
      setLoading(false);
      setFolders(res.folders);
      setSecrets(res.secrets);
    });
    return () => { cancelled = true; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId, env, path]);

  // Stable state object for rendering
  const state: PickerState = { env, path, folders, secrets, loading };

  function enterFolder(folder: string) {
    setPath((p) => joinPath(p, folder));
  }

  function goUp() {
    setPath((p) => {
      const parts = p.split("/").filter(Boolean);
      parts.pop();
      return parts.length === 0 ? "/" : "/" + parts.join("/");
    });
  }

  function selectKey(key: string) {
    onReference(buildReference(state.env, state.path, key));
  }

  const pathSegments = state.path.split("/").filter(Boolean);

  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 text-sm">
      {/* Path breadcrumb */}
      <div className="flex items-center gap-1 border-b border-slate-200 px-3 py-2 text-xs text-slate-500 font-mono overflow-x-auto">
        <button
          type="button"
          onClick={() => setPath("/")}
          className="hover:text-blue-600 shrink-0"
        >
          /
        </button>
        {pathSegments.map((seg, i) => (
          <React.Fragment key={i}>
            <ChevronRight className="h-3 w-3 shrink-0 text-slate-300" aria-hidden="true" />
            <button
              type="button"
              onClick={() => {
                const newPath = "/" + pathSegments.slice(0, i + 1).join("/");
                setPath(newPath);
              }}
              className="hover:text-blue-600 shrink-0"
            >
              {seg}
            </button>
          </React.Fragment>
        ))}
      </div>

      {/* Folder + secret list */}
      <div className="max-h-48 overflow-y-auto divide-y divide-slate-100">
        {state.loading ? (
          <div className="flex items-center justify-center gap-2 py-6 text-xs text-slate-400">
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            Loading…
          </div>
        ) : (
          <>
            {/* Up row */}
            {state.path !== "/" && (
              <button
                type="button"
                onClick={goUp}
                className="flex w-full items-center gap-2 px-3 py-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              >
                <CornerLeftUp className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="font-mono text-xs">..</span>
              </button>
            )}

            {/* Folders */}
            {state.folders.map((folder) => (
              <button
                key={folder}
                type="button"
                onClick={() => enterFolder(folder)}
                className="flex w-full items-center gap-2 px-3 py-2 text-slate-700 hover:bg-slate-100"
              >
                <ChevronRight className="h-3.5 w-3.5 shrink-0 text-amber-500" aria-hidden="true" />
                <span className="font-mono text-xs">{folder}/</span>
              </button>
            ))}

            {/* Secret keys */}
            {state.secrets.map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => selectKey(key)}
                className="flex w-full items-center gap-2 px-3 py-2 text-blue-700 hover:bg-blue-50"
              >
                <span className="font-mono text-xs">{key}</span>
                <span className="ml-auto text-xs text-slate-400 shrink-0">use</span>
              </button>
            ))}

            {state.folders.length === 0 && state.secrets.length === 0 && state.path !== "/" && (
              <p className="px-3 py-4 text-center text-xs text-slate-400">Nothing here</p>
            )}
            {state.folders.length === 0 && state.secrets.length === 0 && state.path === "/" && (
              <p className="px-3 py-4 text-center text-xs text-slate-400">No secrets or folders</p>
            )}
          </>
        )}
      </div>

      {/* Preview */}
      <div className="border-t border-slate-200 px-3 py-2 text-xs text-slate-400 font-mono">
        {state.env && state.path
          ? `\${${[state.env, ...state.path.split("/").filter(Boolean)].join(".")}.<key>}`
          : "pick a key above"}
      </div>
    </div>
  );
}
