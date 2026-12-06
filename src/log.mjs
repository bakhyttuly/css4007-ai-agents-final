import { appendFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";

/**
 * Log of tool calls (required for level C).
 *
 * Every entry is kept in memory (`entries`). If `file` is set, the entry is
 * also added to that file as one JSON object per line (JSON Lines format).
 */
export function createLogger({ file } = {}) {
  const entries = [];

  return {
    entries,
    record({ tool, arguments: args, result = null, error = null }) {
      const entry = { time: new Date().toISOString(), tool, arguments: args, result, error };
      entries.push(entry);
      if (file) {
        mkdirSync(dirname(file), { recursive: true });
        appendFileSync(file, JSON.stringify(entry) + "\n");
      }
      return entry;
    },
  };
}
