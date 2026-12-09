"use client";

import { useEffect, useState } from "react";
import { Loader2, ChevronDown, ChevronRight } from "lucide-react";
import { Alert } from "@/components/ui";
import type { PodInfo, EventInfo } from "@/lib/types/app.types";
import {
  fetchPods,
  fetchEvents,
  fetchLogs,
  fetchPodDescribe,
} from "../actions";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface RuntimeTabProps {
  provider?: string;
  cluster: string;
  project_id: string;
  app_name: string;
}

type SubTab = "pods" | "events" | "logs";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function is501(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return msg.includes("501") || msg.toLowerCase().includes("not implemented");
}

function podStatusClass(status: string): string {
  if (status === "Running") return "bg-green-100 text-green-800 border-green-200";
  if (status === "Pending") return "bg-yellow-100 text-yellow-800 border-yellow-200";
  if (status === "CrashLoopBackOff") return "bg-red-100 text-red-800 border-red-200";
  return "bg-gray-100 text-gray-600 border-gray-200";
}

function eventTypeClass(type: string): string {
  if (type === "Warning") return "bg-yellow-100 text-yellow-800 border-yellow-200";
  return "bg-blue-100 text-blue-800 border-blue-200";
}

// ---------------------------------------------------------------------------
// Sub-component: Pods section
// ---------------------------------------------------------------------------

interface PodsSectionProps {
  provider?: string;
  cluster: string;
  project_id: string;
  app_name: string;
}

function PodsSection({ provider, cluster, project_id, app_name }: PodsSectionProps) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [pods, setPods] = useState<PodInfo[]>([]);
  const [expandedPod, setExpandedPod] = useState<string | null>(null);
  const [describeData, setDescribeData] = useState<Record<string, unknown>>({});
  const [describeLoading, setDescribeLoading] = useState<Record<string, boolean>>({});
  const [describeError, setDescribeError] = useState<Record<string, string>>({});

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError(null);
      setUnavailable(false);
      try {
        const res = await fetchPods({ provider, cluster, project_id, app_name });
        if (!cancelled) setPods(res.data.pods ?? []);
      } catch (err) {
        if (cancelled) return;
        if (is501(err)) {
          setUnavailable(true);
        } else {
          setError(err instanceof Error ? err.message : String(err));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => { cancelled = true; };
  }, [provider, cluster, project_id, app_name]);

  async function togglePod(podName: string) {
    if (expandedPod === podName) {
      setExpandedPod(null);
      return;
    }
    setExpandedPod(podName);
    if (describeData[podName] !== undefined) return;

    setDescribeLoading((prev) => ({ ...prev, [podName]: true }));
    setDescribeError((prev) => { const n = { ...prev }; delete n[podName]; return n; });
    try {
      const res = await fetchPodDescribe({ provider, cluster, project_id, app_name, pod: podName });
      setDescribeData((prev) => ({ ...prev, [podName]: res.data }));
    } catch (err) {
      setDescribeError((prev) => ({
        ...prev,
        [podName]: err instanceof Error ? err.message : String(err),
      }));
    } finally {
      setDescribeLoading((prev) => ({ ...prev, [podName]: false }));
    }
  }

  if (loading) {
    return (
      <div className="flex items-center gap-2 py-8 text-sm text-gray-500">
        <Loader2 className="h-4 w-4 animate-spin" />
        Loading pods…
      </div>
    );
  }

  if (unavailable) {
    return (
      <div className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 my-4">
        <p className="text-sm text-blue-800">
          Runtime diagnostics are not available for this cluster.
        </p>
      </div>
    );
  }

  if (error) {
    return <Alert type="error" title="Failed to load pods" message={error} className="my-4" />;
  }

  if (pods.length === 0) {
    return <p className="py-8 text-center text-sm text-gray-500">No pods found.</p>;
  }

  return (
    <div className="overflow-hidden rounded-lg border border-gray-200 bg-white shadow-sm">
      <table className="min-w-full divide-y divide-gray-200">
        <thead className="bg-gray-50">
          <tr>
            <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
              Name
            </th>
            <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
              Status
            </th>
            <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
              Ready
            </th>
            <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
              Restarts
            </th>
            <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
              Age
            </th>
            <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
              Node
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100 bg-white">
          {pods.map((pod) => (
            <>
              <tr
                key={pod.name}
                className="cursor-pointer hover:bg-gray-50 transition-colors"
                onClick={() => togglePod(pod.name)}
              >
                <td className="px-4 py-3 text-sm font-medium text-gray-900">
                  <div className="flex items-center gap-2">
                    {expandedPod === pod.name ? (
                      <ChevronDown className="h-3.5 w-3.5 text-gray-400 shrink-0" />
                    ) : (
                      <ChevronRight className="h-3.5 w-3.5 text-gray-400 shrink-0" />
                    )}
                    <span className="font-mono text-xs truncate max-w-xs">{pod.name}</span>
                  </div>
                </td>
                <td className="whitespace-nowrap px-4 py-3">
                  <span
                    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${podStatusClass(pod.status)}`}
                  >
                    {pod.status}
                  </span>
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-sm text-gray-600">
                  {pod.ready}
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-sm text-gray-600">
                  {pod.restarts}
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-sm text-gray-600">
                  {pod.age}
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-sm text-gray-600 font-mono text-xs">
                  {pod.node}
                </td>
              </tr>
              {expandedPod === pod.name && (
                <tr key={`${pod.name}-detail`}>
                  <td colSpan={6} className="bg-gray-50 px-6 py-4">
                    {describeLoading[pod.name] && (
                      <div className="flex items-center gap-2 text-sm text-gray-500">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Loading pod details…
                      </div>
                    )}
                    {describeError[pod.name] && (
                      <Alert
                        type="error"
                        title="Failed to load pod details"
                        message={describeError[pod.name]}
                      />
                    )}
                    {!describeLoading[pod.name] && !describeError[pod.name] && describeData[pod.name] !== undefined && (
                      <pre className="overflow-x-auto rounded-md bg-gray-900 px-4 py-3 text-xs text-gray-100 font-mono max-h-96 overflow-y-auto">
                        {JSON.stringify(describeData[pod.name], null, 2)}
                      </pre>
                    )}
                  </td>
                </tr>
              )}
            </>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Sub-component: Events section
// ---------------------------------------------------------------------------

interface EventsSectionProps {
  provider?: string;
  cluster: string;
  project_id: string;
  app_name: string;
}

function EventsSection({ provider, cluster, project_id, app_name }: EventsSectionProps) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [events, setEvents] = useState<EventInfo[]>([]);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError(null);
      setUnavailable(false);
      try {
        const res = await fetchEvents({ provider, cluster, project_id, app_name });
        if (!cancelled) {
          // Sort by last_seen descending
          const sorted = [...(res.data.events ?? [])].sort((a, b) => {
            return new Date(b.last_seen).getTime() - new Date(a.last_seen).getTime();
          });
          setEvents(sorted);
        }
      } catch (err) {
        if (cancelled) return;
        if (is501(err)) {
          setUnavailable(true);
        } else {
          setError(err instanceof Error ? err.message : String(err));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => { cancelled = true; };
  }, [provider, cluster, project_id, app_name]);

  if (loading) {
    return (
      <div className="flex items-center gap-2 py-8 text-sm text-gray-500">
        <Loader2 className="h-4 w-4 animate-spin" />
        Loading events…
      </div>
    );
  }

  if (unavailable) {
    return (
      <div className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 my-4">
        <p className="text-sm text-blue-800">
          Runtime diagnostics are not available for this cluster.
        </p>
      </div>
    );
  }

  if (error) {
    return <Alert type="error" title="Failed to load events" message={error} className="my-4" />;
  }

  if (events.length === 0) {
    return <p className="py-8 text-center text-sm text-gray-500">No events found.</p>;
  }

  return (
    <div className="overflow-hidden rounded-lg border border-gray-200 bg-white shadow-sm">
      <table className="min-w-full divide-y divide-gray-200">
        <thead className="bg-gray-50">
          <tr>
            <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
              Type
            </th>
            <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
              Reason
            </th>
            <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
              Object
            </th>
            <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
              Message
            </th>
            <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500 whitespace-nowrap">
              Last Seen
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100 bg-white">
          {events.map((event, i) => (
            <tr key={i} className="hover:bg-gray-50 transition-colors">
              <td className="whitespace-nowrap px-4 py-3">
                <span
                  className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${eventTypeClass(event.type)}`}
                >
                  {event.type}
                </span>
              </td>
              <td className="whitespace-nowrap px-4 py-3 text-sm text-gray-700">
                {event.reason}
              </td>
              <td className="whitespace-nowrap px-4 py-3 text-sm font-mono text-xs text-gray-600">
                {event.object}
              </td>
              <td className="px-4 py-3 text-sm text-gray-600 max-w-sm">
                <span className="line-clamp-2">{event.message}</span>
              </td>
              <td className="whitespace-nowrap px-4 py-3 text-sm text-gray-500">
                {event.last_seen}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Sub-component: Logs section
// ---------------------------------------------------------------------------

interface LogsSectionProps {
  provider?: string;
  cluster: string;
  project_id: string;
  app_name: string;
  pods: PodInfo[];
  podsLoading: boolean;
}

function LogsSection({
  provider,
  cluster,
  project_id,
  app_name,
  pods,
  podsLoading,
}: LogsSectionProps) {
  const [selectedPod, setSelectedPod] = useState<string>("");
  const [container, setContainer] = useState<string>("");
  const [tail, setTail] = useState<string>("100");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [lines, setLines] = useState<string[] | null>(null);

  // Auto-select first pod when pods load
  useEffect(() => {
    if (pods.length > 0 && !selectedPod) {
      setSelectedPod(pods[0].name);
    }
  }, [pods, selectedPod]);

  async function handleFetch() {
    if (!selectedPod) return;
    setLoading(true);
    setError(null);
    setUnavailable(false);
    setLines(null);
    try {
      const tailNum = parseInt(tail, 10);
      const res = await fetchLogs({
        provider,
        cluster,
        project_id,
        app_name,
        pod: selectedPod,
        container: container || undefined,
        tail: isNaN(tailNum) ? 100 : tailNum,
      });
      setLines(res.data.lines ?? []);
    } catch (err) {
      if (is501(err)) {
        setUnavailable(true);
      } else {
        setError(err instanceof Error ? err.message : String(err));
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-4">
      {/* Controls */}
      <div className="flex flex-wrap items-end gap-4 rounded-lg border border-gray-200 bg-white p-4 shadow-sm">
        {/* Pod selector */}
        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-gray-700">Pod</label>
          {podsLoading ? (
            <div className="flex items-center gap-2 text-xs text-gray-500">
              <Loader2 className="h-3 w-3 animate-spin" />
              Loading pods…
            </div>
          ) : (
            <select
              value={selectedPod}
              onChange={(e) => setSelectedPod(e.target.value)}
              className="rounded-md border border-gray-300 px-3 py-1.5 text-sm text-gray-900 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
            >
              <option value="">Select pod…</option>
              {pods.map((pod) => (
                <option key={pod.name} value={pod.name}>
                  {pod.name}
                </option>
              ))}
            </select>
          )}
        </div>

        {/* Container input */}
        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-gray-700">
            Container <span className="font-normal text-gray-400">(optional)</span>
          </label>
          <input
            type="text"
            value={container}
            onChange={(e) => setContainer(e.target.value)}
            placeholder="default container"
            className="rounded-md border border-gray-300 px-3 py-1.5 text-sm text-gray-900 placeholder-gray-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
        </div>

        {/* Tail input */}
        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-gray-700">Tail lines</label>
          <input
            type="number"
            value={tail}
            onChange={(e) => setTail(e.target.value)}
            min="1"
            max="10000"
            className="w-24 rounded-md border border-gray-300 px-3 py-1.5 text-sm text-gray-900 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
        </div>

        {/* Fetch button */}
        <button
          onClick={handleFetch}
          disabled={loading || !selectedPod}
          className="inline-flex items-center gap-2 rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 transition-colors"
        >
          {loading && <Loader2 className="h-4 w-4 animate-spin" />}
          Fetch Logs
        </button>
      </div>

      {/* Results */}
      {unavailable && (
        <div className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-3">
          <p className="text-sm text-blue-800">
            Runtime diagnostics are not available for this cluster.
          </p>
        </div>
      )}

      {error && (
        <Alert type="error" title="Failed to fetch logs" message={error} />
      )}

      {lines !== null && !error && !unavailable && (
        <div className="rounded-lg border border-gray-200 bg-white shadow-sm overflow-hidden">
          <div className="border-b border-gray-200 px-4 py-2 flex items-center justify-between">
            <span className="text-xs font-medium text-gray-600">
              {lines.length} line{lines.length !== 1 ? "s" : ""}
            </span>
            <span className="text-xs text-gray-400 font-mono">{selectedPod}</span>
          </div>
          {lines.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-gray-500">No log output.</p>
          ) : (
            <pre className="overflow-x-auto bg-gray-950 px-4 py-3 text-xs text-gray-100 font-mono max-h-[500px] overflow-y-auto leading-relaxed">
              {lines.join("\n")}
            </pre>
          )}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main: RuntimeTab
// ---------------------------------------------------------------------------

export function RuntimeTab({
  provider,
  cluster,
  project_id,
  app_name,
}: RuntimeTabProps) {
  const [activeSubTab, setActiveSubTab] = useState<SubTab>("pods");

  // Pods are fetched by PodsSection, but LogsSection also needs them for the
  // dropdown. We lift the pod list state here so both sections can share it.
  const [pods, setPods] = useState<PodInfo[]>([]);
  const [podsLoading, setPodsLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function loadPods() {
      try {
        const res = await fetchPods({ provider, cluster, project_id, app_name });
        if (!cancelled) setPods(res.data.pods ?? []);
      } catch {
        // Non-fatal; PodsSection shows its own error
      } finally {
        if (!cancelled) setPodsLoading(false);
      }
    }

    loadPods();
    return () => { cancelled = true; };
  }, [provider, cluster, project_id, app_name]);

  const subTabs: { id: SubTab; label: string }[] = [
    { id: "pods", label: "Pods" },
    { id: "events", label: "Events" },
    { id: "logs", label: "Logs" },
  ];

  return (
    <div className="space-y-6">
      {/* Sub-tab bar */}
      <div className="flex border-b border-gray-200">
        {subTabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveSubTab(tab.id)}
            className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
              activeSubTab === tab.id
                ? "border-blue-600 text-blue-600"
                : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Section content */}
      {activeSubTab === "pods" && (
        <PodsSection
          provider={provider}
          cluster={cluster}
          project_id={project_id}
          app_name={app_name}
        />
      )}

      {activeSubTab === "events" && (
        <EventsSection
          provider={provider}
          cluster={cluster}
          project_id={project_id}
          app_name={app_name}
        />
      )}

      {activeSubTab === "logs" && (
        <LogsSection
          provider={provider}
          cluster={cluster}
          project_id={project_id}
          app_name={app_name}
          pods={pods}
          podsLoading={podsLoading}
        />
      )}
    </div>
  );
}
