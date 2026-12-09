/**
 * Next.js instrumentation hook — runs once at server startup.
 *
 * Warms the JAS API config cache so no request pays for the first load, and fails
 * the boot loudly if the API never answers.
 *
 * It deliberately does NOT write `process.env`: under `next dev` this hook runs in a
 * different worker from the request handlers, so those writes never arrive. The
 * config is read through `loadOIDCConfig()` at request time instead, which is the
 * same path production takes.
 */
export async function register() {
  if (typeof window !== "undefined") return;

  const { warmAgentConfig } = await import("@/lib/agent-config");

  console.log("[instrumentation] Loading config from JAS API...");
  await warmAgentConfig();
  console.log("[instrumentation] Config loaded");
}
