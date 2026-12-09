import type { ParsedEnvLine } from "@/lib/types/secrets.types";

const KEY_RE = /^[A-Za-z_][A-Za-z0-9_]*$/;

export function parseDotenv(text: string): { rows: ParsedEnvLine[]; errors: string[] } {
  const rows: ParsedEnvLine[] = [];
  const errors: string[] = [];
  const lines = text.split(/\r?\n/);

  lines.forEach((raw, i) => {
    const lineNumber = i + 1;
    let line = raw.trim();
    if (line === "" || line.startsWith("#")) return;
    if (line.startsWith("export ")) line = line.slice("export ".length).trim();

    const eq = line.indexOf("=");
    if (eq === -1) {
      errors.push(`line ${lineNumber}: missing "="`);
      return;
    }

    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();

    if (!KEY_RE.test(key)) {
      errors.push(`line ${lineNumber}: invalid key "${key}"`);
      return;
    }

    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    rows.push({ key, value, lineNumber });
  });

  return { rows, errors };
}
