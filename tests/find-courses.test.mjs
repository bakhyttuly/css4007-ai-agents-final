import test from "node:test";
import assert from "node:assert/strict";
import { findCourses } from "../src/tools.mjs";
import { validateArgs } from "../src/validate.mjs";
import { executeToolCall, tools } from "../src/execute.mjs";
import { toolDeclarations } from "../src/tool-declarations.mjs";
import { runAgent, SYSTEM_PROMPT } from "../src/agent.mjs";
import { createLogger } from "../src/log.mjs";

const ids = (result) => result.courses.map((course) => course.id);

test("find_courses without arguments returns all courses", () => {
  const result = findCourses({});
  assert.equal(result.ok, true);
  assert.deepEqual(ids(result), ["AI101", "CS201", "MATH150", "DB301", "WEB220"]);
  assert.equal(result.count, 5);
});

test("find_courses filters by exam month", () => {
  assert.deepEqual(ids(findCourses({ exam_month: "2027-01" })), ["DB301", "WEB220"]);
  assert.deepEqual(ids(findCourses({ exam_month: "2026-12" })), ["AI101", "CS201", "MATH150"]);
});

test("find_courses filters by part of the instructor name, case is ignored", () => {
  assert.deepEqual(ids(findCourses({ instructor: "omarova" })), ["MATH150"]);
  assert.deepEqual(ids(findCourses({ instructor: " Dr. Madina Omarova " })), ["MATH150"]);
});

test("find_courses: instructor search ignores titles and word order", () => {
  assert.deepEqual(ids(findCourses({ instructor: "Dr. Omarova" })), ["MATH150"]);
  assert.deepEqual(ids(findCourses({ instructor: "Prof. Sadykov" })), ["CS201"]);
  assert.deepEqual(ids(findCourses({ instructor: "Ms Temirova" })), ["WEB220"]);
  assert.deepEqual(ids(findCourses({ instructor: "Kassym Yerlan" })), ["DB301"]);
  assert.deepEqual(ids(findCourses({ instructor: "Professor Daniyar Sadykov" })), ["CS201"]);
});

test("find_courses: a wrong name or only a title finds nothing", () => {
  assert.deepEqual(ids(findCourses({ instructor: "Dr. Smith" })), []);
  assert.deepEqual(ids(findCourses({ instructor: "Madina Sadykov" })), []); // both words must match
  assert.deepEqual(ids(findCourses({ instructor: "Dr." })), []);
});

test("find_courses uses both filters together", () => {
  assert.deepEqual(ids(findCourses({ exam_month: "2027-01", instructor: "Kassym" })), ["DB301"]);
  assert.deepEqual(ids(findCourses({ exam_month: "2026-12", instructor: "Kassym" })), []);
});

test("find_courses: no match is an empty list, not an error and not invented data", () => {
  assert.deepEqual(findCourses({ exam_month: "2030-05" }), { ok: true, count: 0, courses: [] });
});

test("find_courses: a missing or broken data file gives a clear error", () => {
  const broken = () => {
    throw new Error("ENOENT: C:\\secret\\courses.json");
  };
  assert.deepEqual(findCourses({}, undefined, broken), { ok: false, error: "Course data is not available right now" });
  assert.equal(findCourses({}, { not: "a list" }).ok, false);
});

test("validation of find_courses arguments", () => {
  assert.equal(validateArgs("find_courses", {}).ok, true);
  assert.equal(validateArgs("find_courses", { exam_month: "2027-01", instructor: "Omarova" }).ok, true);
  for (const exam_month of ["2027-1", "2027-13", "January", "2027-01-09", 202701]) {
    assert.equal(validateArgs("find_courses", { exam_month }).ok, false, `exam_month ${exam_month}`);
  }
  for (const instructor of ["", "   ", 42, "x".repeat(101)]) {
    assert.equal(validateArgs("find_courses", { instructor }).ok, false, `instructor ${instructor}`);
  }
  assert.deepEqual(validateArgs("find_courses", { month: "2027-01" }), { ok: false, error: "unknown argument: month" });
});

test("execute: a find_courses call from the LLM runs through validation", () => {
  const good = executeToolCall({ name: "find_courses", arguments: { exam_month: "2027-01" } });
  assert.equal(good.count, 2);
  const bad = executeToolCall({ name: "find_courses", arguments: { exam_month: "Jan" } });
  assert.deepEqual(bad, { ok: false, error: "exam_month must look like 2027-01 (year-month)" });
});

test("every tool has a declaration for the LLM and the prompt names find_courses", () => {
  assert.deepEqual(toolDeclarations.map((d) => d.name).sort(), Object.keys(tools).sort());
  const find = toolDeclarations.find((d) => d.name === "find_courses");
  assert.equal(find.parameters.required, undefined); // both filters are optional
  assert.match(SYSTEM_PROMPT, /find_courses/);
});

test("agent: the LLM calls find_courses and gets the real list back", async () => {
  const seen = [];
  const client = {
    async complete(messages) {
      seen.push(structuredClone(messages));
      if (seen.length === 1) {
        return { text: "", toolCalls: [{ id: "f1", name: "find_courses", arguments: { exam_month: "2027-01" } }] };
      }
      return { text: "In January 2027: DB301 and WEB220.", toolCalls: [] };
    },
  };
  const logger = createLogger();

  const answer = await runAgent("Which exams are in January 2027?", { client, logger });

  assert.equal(answer, "In January 2027: DB301 and WEB220.");
  const toolMessage = seen[1].find((m) => m.role === "tool");
  assert.deepEqual(ids(toolMessage.result), ["DB301", "WEB220"]);
  assert.equal(logger.entries[0].tool, "find_courses");
});
