import "server-only";

// Structured JSON logs (one line per event) so they can be searched by field.
// Never log secrets, signatures, mnemonics or full provider payloads.

type Level = "info" | "warn" | "error";

function write(level: Level, event: string, fields: Record<string, unknown>): void {
  const line = JSON.stringify({ level, event, time: new Date().toISOString(), ...fields }, (_key, value: unknown) =>
    typeof value === "bigint" ? value.toString() : value,
  );
  if (level === "error") console.error(line);
  else console.log(line);
}

export const log = {
  info: (event: string, fields: Record<string, unknown> = {}) => write("info", event, fields),
  warn: (event: string, fields: Record<string, unknown> = {}) => write("warn", event, fields),
  error: (event: string, fields: Record<string, unknown> = {}) => write("error", event, fields),
};
