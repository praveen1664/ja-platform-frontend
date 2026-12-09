"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import CodeMirror from "@uiw/react-codemirror";
import { yaml } from "@codemirror/lang-yaml";
import { dump } from "js-yaml";
import { Alert } from "@/components/ui";
import type { ManifestInfo } from "@/lib/types/app.types";
import { fetchManifests } from "../actions";

interface ManifestsTabProps {
  provider?: string;
  cluster: string;
  project_id: string;
  app_name: string;
}

function manifestLabel(m: ManifestInfo): string {
  return `${m.kind}/${m.name}`;
}

function manifestToYaml(m: ManifestInfo): string {
  try {
    // values is an array of rendered K8s object fields; dump each entry if
    // multiple, otherwise dump the single entry or fall back to the raw array.
    if (Array.isArray(m.values) && m.values.length === 1) {
      return dump(m.values[0], { lineWidth: -1 });
    }
    return dump(m.values, { lineWidth: -1 });
  } catch {
    return JSON.stringify(m.values, null, 2);
  }
}

export function ManifestsTab({
  provider,
  cluster,
  project_id,
  app_name,
}: ManifestsTabProps) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [notDeployed, setNotDeployed] = useState(false);
  const [manifests, setManifests] = useState<ManifestInfo[]>([]);
  const [selectedIndex, setSelectedIndex] = useState<number>(0);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError(null);
      setUnavailable(false);
      setNotDeployed(false);
      try {
        const res = await fetchManifests({ provider, cluster, project_id, app_name });
        if (!cancelled) {
          if ("notFound" in res) {
            setNotDeployed(true);
          } else {
            setManifests(res.data.manifests ?? []);
            setSelectedIndex(0);
          }
        }
      } catch (err) {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.includes("501") || msg.toLowerCase().includes("not implemented")) {
          setUnavailable(true);
        } else {
          setError(msg);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [provider, cluster, project_id, app_name]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="h-8 w-8 animate-spin text-gray-400" />
        <span className="ml-3 text-sm text-gray-500">Loading manifests...</span>
      </div>
    );
  }

  if (unavailable) {
    return (
      <div className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 my-6">
        <p className="text-sm text-blue-800">
          Manifest inspection is not available for this application.
        </p>
      </div>
    );
  }

  if (notDeployed) {
    return (
      <div className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 my-6">
        <p className="text-sm text-blue-800">
          This application has no active ArgoCD-managed release, so there are no
          rendered manifests to inspect. It may hold only static resources or
          have been decommissioned.
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <Alert
        type="error"
        title="Failed to load manifests"
        message={error}
        className="my-6"
      />
    );
  }

  if (manifests.length === 0) {
    return (
      <div className="py-8 text-center text-gray-500">
        No manifests available.
      </div>
    );
  }

  const selected = manifests[selectedIndex];
  const yamlContent = selected ? manifestToYaml(selected) : "";

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
      {/* Left sidebar — manifest list */}
      <div className="rounded-lg border border-gray-200 bg-white shadow-sm overflow-hidden">
        <div className="border-b border-gray-200 px-4 py-3">
          <h2 className="text-sm font-semibold text-gray-900">
            Resources{" "}
            <span className="ml-1 text-xs font-normal text-gray-500">
              ({manifests.length})
            </span>
          </h2>
        </div>
        <ul className="divide-y divide-gray-100 max-h-[600px] overflow-y-auto">
          {manifests.map((m, i) => (
            <li key={i}>
              <button
                type="button"
                onClick={() => setSelectedIndex(i)}
                className={`w-full text-left px-4 py-3 text-sm transition-colors ${
                  i === selectedIndex
                    ? "bg-blue-50 text-blue-700 font-medium"
                    : "text-gray-700 hover:bg-gray-50"
                }`}
              >
                <span className="block truncate font-mono text-xs">
                  {manifestLabel(m)}
                </span>
                {m.namespace && (
                  <span className="block text-xs text-gray-400 mt-0.5">
                    {m.namespace}
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
      </div>

      {/* Right panel — YAML viewer */}
      <div className="lg:col-span-2 rounded-lg border border-gray-200 bg-white shadow-sm overflow-hidden">
        <div className="border-b border-gray-200 px-4 py-3">
          <h2 className="text-sm font-semibold text-gray-900 font-mono">
            {selected ? manifestLabel(selected) : "—"}
          </h2>
          {selected?.namespace && (
            <p className="text-xs text-gray-500 mt-0.5">{selected.namespace}</p>
          )}
        </div>
        <div className="p-4">
          <CodeMirror
            value={yamlContent}
            editable={false}
            readOnly
            extensions={[yaml()]}
            height="560px"
            className="border border-gray-300 rounded-md overflow-hidden"
            basicSetup={{
              lineNumbers: true,
              highlightActiveLineGutter: false,
              highlightActiveLine: false,
              foldGutter: true,
            }}
          />
        </div>
      </div>
    </div>
  );
}
