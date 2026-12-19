import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { checkCase, isApiError, createThrottledClient, cell, describeExpected } from "../scripts/eval-lib.mjs";
import { tools } from "../src/execute.mjs";

const courseCase = {
  id: "T1",
  tools: ["get_course_info"],
  calls: [{ tool: "get_course_info", args: { course_id: "AI101" } }],
  answerIncludes: [["5"], ["December", "2026-12"]],
};

test("evaluation: a correct run passes", () => {
  const run = {
    answer: "AI101 has 5 credits, the exam is on 24 December 2026.",
    calls: [{ tool: "get_course_info", arguments: { course_id: "ai101" } }],
  };
  assert.deepEqual(checkCase(courseCase, run), { pass: true, problems: [] });
});

test("evaluation: a wrong tool, a missing call and a missing answer part are reported", () => {
  const run = { answer: "Your GPA is 3.2.", calls: [{ tool: "calculate_gpa", arguments: { grades: [] } }] };
  const { pass, problems } = checkCase(courseCase, run);
  assert.equal(pass, false);
  assert.equal(problems.length, 4);
  assert.match(problems[0], /expected \[get_course_info\], called \[calculate_gpa\]/);
  assert.match(problems[1], /no call get_course_info/);
});

test("evaluation: tools [] means no tool may be called, null means not checked", () => {
  const run = { answer: "Hello", calls: [{ tool: "get_course_info", arguments: { course_id: "AI101" } }] };
  assert.equal(checkCase({ tools: [] }, run).pass, false);
  assert.equal(checkCase({ tools: null }, run).pass, true);
});

test("evaluation: arguments as a JSON string are compared too", () => {
  const run = { answer: "5", calls: [{ tool: "get_course_info", arguments: '{"course_id":"AI101"}' }] };
  assert.equal(checkCase({ calls: courseCase.calls }, run).pass, true);
  const broken = { answer: "5", calls: [{ tool: "get_course_info", arguments: "{not json" }] };
  assert.equal(checkCase({ calls: courseCase.calls }, broken).pass, false);
});

test("evaluation: answerExcludes and the Russian language rule", () => {
  const testCase = { answerExcludes: ["2027-"], language: "ru" };
  assert.equal(checkCase(testCase, { answer: "Курс не найден.", calls: [] }).pass, true);
  const { problems } = checkCase(testCase, { answer: "The exam is on 2027-01-01.", calls: [] });
  assert.deepEqual(problems, ['answer contains "2027-"', "answer is not in Russian"]);
});

test("evaluation: an API error answer is told apart from an agent failure", () => {
  assert.equal(isApiError("Sorry, I could not get an answer from the language model: LLM API error: 429"), true);
  assert.equal(isApiError("Course XYZ999 was not found."), false);
  assert.equal(isApiError(undefined), false);
});

test("evaluation: the throttled client waits so that requests start at least the interval apart", async () => {
  let clock = 0;
  const waits = [];
  const sleep = async (ms) => {
    waits.push(ms);
    clock += ms;
  };
  const inner = { complete: async (x) => x };
  const client = createThrottledClient(inner, 5000, { now: () => clock, sleep });

  assert.equal(await client.complete("a"), "a"); // first request: no wait
  clock += 1000; // the answer took 1 s
  await client.complete("b");
  clock += 6000; // more than the interval passed
  await client.complete("c");

  assert.deepEqual(waits, [4000]);
});

test("evaluation: table cells have no line breaks or bare pipes and long text is cut", () => {
  assert.equal(cell("a | b\nc"), "a \\| b c");
  assert.equal(cell("x".repeat(200), 10), "xxxxxxx...");
  assert.equal(
    describeExpected({ tools: [], answerIncludes: [["grade"]], language: "ru" }),
    'no tool; "grade"; answer in Russian',
  );
});

test("evaluation set: every case is complete and names only real tools", () => {
  const { cases } = JSON.parse(readFileSync(new URL("../data/eval-cases.json", import.meta.url), "utf8"));
  assert.ok(cases.length >= 20);
  const ids = new Set();
  for (const testCase of cases) {
    assert.match(testCase.id, /^E\d{2}$/);
    assert.ok(!ids.has(testCase.id), `duplicate id ${testCase.id}`);
    ids.add(testCase.id);
    assert.ok(testCase.requirement && testCase.question, `${testCase.id} needs requirement and question`);
    for (const name of [...(testCase.tools ?? []), ...(testCase.calls ?? []).map((c) => c.tool)]) {
      assert.ok(Object.hasOwn(tools, name), `${testCase.id}: unknown tool ${name}`);
    }
  }
});
