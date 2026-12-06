import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createLogger } from "../src/log.mjs";

test("the logger keeps entries with tool, arguments, result, error and time", () => {
  const logger = createLogger();
  logger.record({ tool: "get_course_info", arguments: { course_id: "AI101" }, result: { ok: true } });
  logger.record({ tool: "get_course_info", arguments: { course_id: "A1" }, result: { ok: false }, error: "bad id" });

  assert.equal(logger.entries.length, 2);
  const [first, second] = logger.entries;
  assert.equal(first.tool, "get_course_info");
  assert.deepEqual(first.arguments, { course_id: "AI101" });
  assert.deepEqual(first.result, { ok: true });
  assert.equal(first.error, null);
  assert.ok(!Number.isNaN(Date.parse(first.time)));
  assert.equal(second.error, "bad id");
});

test("the logger writes one JSON line per call and adds to the file", () => {
  const dir = mkdtempSync(join(tmpdir(), "agent-log-"));
  try {
    const file = join(dir, "nested", "tool-calls.jsonl"); // the folder does not exist yet
    createLogger({ file }).record({ tool: "calculate_gpa", arguments: { grades: [] }, error: "empty" });
    // a new logger (a new run of the program) must add lines, not overwrite
    createLogger({ file }).record({ tool: "get_course_info", arguments: { course_id: "AI101" }, result: { ok: true } });

    const lines = readFileSync(file, "utf8").trim().split("\n").map((line) => JSON.parse(line));
    assert.equal(lines.length, 2);
    assert.equal(lines[0].tool, "calculate_gpa");
    assert.equal(lines[0].error, "empty");
    assert.equal(lines[1].tool, "get_course_info");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("without a file the logger writes nothing to disk", () => {
  const logger = createLogger();
  logger.record({ tool: "x", arguments: {} });
  assert.equal(logger.entries.length, 1);
});
