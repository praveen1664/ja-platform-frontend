/**
 * Returns Tailwind class strings for environment accent chips.
 * Plain module — no "use client" needed.
 */

export function envChipClasses(env: string): string {
  switch (env) {
    case "dev":
      return "bg-blue-50 text-blue-700 border-blue-200";
    case "staging":
      return "bg-amber-50 text-amber-700 border-amber-200";
    case "prod":
      return "bg-rose-50 text-rose-700 border-rose-200";
    default:
      return "bg-slate-100 text-slate-600 border-slate-200";
  }
}

/**
 * Returns Tailwind class strings for a small environment dot indicator.
 */
export function envDotClasses(env: string): string {
  switch (env) {
    case "dev":
      return "bg-blue-500";
    case "staging":
      return "bg-amber-500";
    case "prod":
      return "bg-rose-500";
    default:
      return "bg-slate-400";
  }
}
