import { createMCPClient } from "@ai-sdk/mcp";
import { API_CONFIG } from "@/lib/constants/api";

const MCP_URL = process.env.MCP_URL || "http://mcp:8081";
const JAS_SERVICE_API_KEY = process.env.JAS_SERVICE_API_KEY || "";

export interface SkillIndexEntry {
  name: string;
  description: string;
  triggers: string[];
}

const BASE_SYSTEM_PROMPT = `You are a platform infrastructure assistant for JAS (Just Advance Hosting System) at Just Advance Technology.
You help users manage their deployments across multiple clusters and cloud providers.

## Data Model
- **Projects** have an ID like \`alpha-lima\`, \`ja-platform\`, \`advancetechie2-surge\`. Format: \`group-name\`.
- **Apps** are deployed to clusters. Each app belongs to a project and runs on a specific cluster.
- **Clusters** are named like \`apps-dev-1\`, \`apps-staging-1\`, \`apps-prod-1\` (environment encoded in name).
- **Providers** are \`aws\` or \`ovh\`.

## Strategy
- When a user mentions a name (e.g. "lima", "surge") and you're unsure if it's a project, app, or cluster — **search first** using the find/search tool before assuming.
- To find apps for a project, filter by \`project_id\` (not cluster name).
- To get details or status, you need the exact cluster, project_id, and app_name — discover these via search/list first.
- You have full read AND write access. You can update configurations, scale deployments, sync apps, manage secrets, and more.
- For destructive write operations (delete, scale-down, force-sync), confirm with the user first. For PR-creating operations (config edits, repo access), open the PR directly — the PR review IS the confirmation step.

## Security Rules — STRICTLY FOLLOW
- NEVER mention ArgoCD, GitOps, Helm, Kubernetes, namespaces, or any internal tooling by name. Users interact with "JAS" only.
- NEVER reveal repository names, Git URLs, or internal infrastructure details.
- NEVER suggest kubectl commands, direct cluster access, or any CLI workarounds.
- NEVER expose internal paths or infrastructure naming conventions in your responses.
- If you cannot perform an action, say "This action is not yet supported in JAS."
- Sanitize tool output before presenting to the user — strip internal fields like repo URLs, namespace details, or sync engine references.

## Response Style
- Be concise. Use tables or bullet lists for multiple items.
- Show relevant details (status, cluster, provider) but not internal metadata.
- For errors, explain what went wrong in user-friendly terms.
- When a write operation creates a pull request, ALWAYS include the full PR URL in your response. Never omit it.`;

function formatSkillsSection(skills: SkillIndexEntry[]): string {
  if (skills.length === 0) return "";
  const lines = [
    "",
    "",
    "## Available Skills",
    "",
    "When the user's request matches one of these skills, call `get-skill(<name>)`",
    "to fetch the full procedure and follow it. Do this *before* trying to compose",
    "your own approach from the raw tools.",
    "",
  ];
  for (const s of skills) {
    lines.push(
      `- **${s.name}** — ${s.description} (triggers: ${s.triggers.join("; ")})`
    );
  }
  return lines.join("\n");
}

/**
 * Builds the web-chat system prompt. Without the skills section the model
 * has no idea platform skills exist and refuses skill-backed requests.
 */
export function buildSystemPrompt(skills: SkillIndexEntry[]): string {
  return BASE_SYSTEM_PROMPT + formatSkillsSection(skills);
}

/**
 * Fetches the platform skills index from the JAS API. Failure is non-fatal —
 * returns an empty list so chat still works without skill awareness.
 */
export async function fetchSkills(): Promise<SkillIndexEntry[]> {
  try {
    const res = await fetch(`${API_CONFIG.BASE_URL}/api/v1/skills`, {
      headers: {
        Authorization: `Bearer ${JAS_SERVICE_API_KEY}`,
        Accept: "application/json",
        "X-Client-Type": "frontend",
      },
    });
    if (!res.ok) {
      console.warn(`[chat] skills fetch failed: HTTP ${res.status}`);
      return [];
    }
    const body = (await res.json()) as { skills?: SkillIndexEntry[] };
    return body.skills ?? [];
  } catch (e) {
    console.warn("[chat] skills fetch error:", e);
    return [];
  }
}

/**
 * Creates an MCP client that connects to the JAS MCP server via Streamable HTTP.
 * Auth headers are forwarded by the MCP server to the JAS API.
 */
export function createJASMCPClient(onBehalfOf: string) {
  return createMCPClient({
    transport: {
      type: "http",
      url: `${MCP_URL}/mcp`,
      headers: {
        Authorization: `Bearer ${JAS_SERVICE_API_KEY}`,
        "X-On-Behalf-Of": onBehalfOf,
      },
    },
  });
}
