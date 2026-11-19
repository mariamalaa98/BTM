type Level = "info" | "warn" | "error";
function log(level: Level, msg: string, meta?: unknown) {
  // Swap for App Insights / telemetry sink in production.
  // eslint-disable-next-line no-console
  console[level](`[${level.toUpperCase()}] ${msg}`, meta ?? "");
}
export const logger = {
  info: (m: string, meta?: unknown) => log("info", m, meta),
  warn: (m: string, meta?: unknown) => log("warn", m, meta),
  error: (m: string, meta?: unknown) => log("error", m, meta),
};
