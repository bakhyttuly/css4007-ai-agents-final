import test from "node:test";
import assert from "node:assert/strict";
import { executeToolCall, tools } from "../src/execute.mjs";

test("a valid get_course_info call runs the tool", () => {
  const result = executeToolCall({ id: "1", name: "get_course_info", arguments: { course_id: "AI101" } });
  assert.equal(result.ok, true);
  assert.equal(result.course.credits, 5);
});

test("a valid calculate_gpa call runs the tool", () => {
  const result = executeToolCall({
    name: "calculate_gpa",
    arguments: {
      grades: [
        { grade: "A", credits: 5 },
        { grade: "B", credits: 6 },
        { grade: "A-", credits: 3 },
      ],
    },
  });
  assert.equal(result.ok, true);
  assert.equal(result.gpa, 3.5);
});

test("an unknown course gives an error result, not invented data", () => {
  const result = executeToolCall({ name: "get_course_info", arguments: { course_id: "XYZ999" } });
  assert.equal(result.ok, false);
  assert.match(result.error, /XYZ999 was not found/);
});

test("invalid arguments are rejected and the tool is NOT run", () => {
  let called = false;
  const spyTools = {
    get_course_info: () => {
      called = true;
      return { ok: true };
    },
  };
  const result = executeToolCall({ name: "get_course_info", arguments: { course_id: "A1" } }, spyTools);
  assert.equal(called, false);
  assert.equal(result.ok, false);
  assert.match(result.error, /course_id must look like AI101/);
});

test("invalid grades are rejected before calculate_gpa runs", () => {
  const result = executeToolCall({ name: "calculate_gpa", arguments: { grades: [{ grade: "Z", credits: 3 }] } });
  assert.equal(result.ok, false);
  assert.match(result.error, /grades\[0\]\.grade/);
});

test("an unknown tool name is not executed", () => {
  const result = executeToolCall({ name: "delete_files", arguments: { path: "/" } });
  assert.equal(result.ok, false);
  assert.match(result.error, /Unknown tool: delete_files/);
});

test("a tool that throws becomes an error result", () => {
  const brokenTools = {
    get_course_info: () => {
      throw new Error("database is down");
    },
  };
  const result = executeToolCall({ name: "get_course_info", arguments: { course_id: "AI101" } }, brokenTools);
  assert.deepEqual(result, { ok: false, error: "Tool get_course_info failed: database is down" });
});

test("arguments as a JSON string are accepted, broken JSON is rejected", () => {
  const good = executeToolCall({ name: "get_course_info", arguments: '{"course_id":"AI101"}' });
  assert.equal(good.ok, true);
  const bad = executeToolCall({ name: "get_course_info", arguments: "{course_id: AI101" });
  assert.deepEqual(bad, { ok: false, error: "Tool arguments are not valid JSON" });
});

test("the tool registry has the three tools", () => {
  assert.deepEqual(Object.keys(tools).sort(), ["calculate_gpa", "find_courses", "get_course_info"]);
});
