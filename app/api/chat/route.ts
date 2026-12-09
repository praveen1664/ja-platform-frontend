import { convertToModelMessages, stepCountIs, streamText } from "ai";
import { createOpenAI } from "@ai-sdk/openai";
import { auth } from "@/auth";
import {
  buildSystemPrompt,
  createJASMCPClient,
  fetchSkills,
} from "@/lib/services/jas-agent";
import { loadAgentConfig } from "@/lib/agent-config";

const DEFAULT_MODEL = "anthropic/claude-sonnet-5";

export async function POST(req: Request) {
  const session = await auth();

  if (!session?.user?.email) {
    return new Response("Unauthorized", { status: 401 });
  }

  console.log("[chat] Loading agent config...");
  const config = await loadAgentConfig();
  console.log("[chat] Config loaded:", config.llm_base_url);

  const llm = createOpenAI({
    baseURL: config.llm_base_url,
    apiKey: config.llm_api_key,
    // @ts-expect-error -- compatibility mode forces /chat/completions over /responses
    compatibility: "compatible",
  });

  const { messages, model } = await req.json();
  console.log("[chat] Connecting to MCP...");

  // Connect to JAS MCP server — tools are auto-generated from the API
  let mcpClient;
  try {
    mcpClient = await createJASMCPClient(session.user.email);
    console.log("[chat] MCP connected");
  } catch (e) {
    console.error("[chat] MCP client connection failed:", e);
    return new Response(
      JSON.stringify({ error: "MCP connection failed" }),
      { status: 502 }
    );
  }

  try {
    console.log("[chat] Loading tools...");
    const tools = await mcpClient.tools();
    console.log("[chat] Tools loaded:", Object.keys(tools).length);
    const skills = await fetchSkills();
    console.log("[chat] Skills loaded:", skills.length);
    console.log("[chat] Starting streamText with model:", model || DEFAULT_MODEL);
    console.log("[chat] Tool names:", Object.keys(tools).join(", "));

    const result = streamText({
      model: llm.chat(model || DEFAULT_MODEL),
      system: buildSystemPrompt(skills),
      messages: await convertToModelMessages(messages),
      tools,
      stopWhen: stepCountIs(10),
      onStepFinish: ({ toolCalls }) => {
        if (toolCalls?.length) {
          console.log("[chat] Tool calls:", toolCalls.map((tc) => tc.toolName));
        }
      },
    });

    // Don't close mcpClient here — the stream is still active and tool calls
    // happen during streaming. The client will be GC'd when the request ends.
    return result.toUIMessageStreamResponse();
  } catch (e) {
    console.error("[chat] streamText error:", e);
    await mcpClient.close();
    throw e;
  }
}
