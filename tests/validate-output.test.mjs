import test from "node:test";
import assert from "node:assert/strict";
import { validateModelResponse } from "../src/validate-output.mjs";
import { runAgent } from "../src/agent.mjs";

test("a text answer without tool calls is valid", () => {
  assert.deepEqual(validateModelResponse({ text: "Hello", toolCalls: [] }), { ok: true });
  assert.deepEqual(validateModelResponse({ text: "Hello" }), { ok: true });
});

test("an empty final answer is invalid", () => {
  for (const response of [{ text: "", toolCalls: [] }, { text: "   " }, { toolCalls: [] }, { text: 5 }]) {
    const result = validateModelResponse(response);
    assert.equal(result.ok, false);
    assert.match(result.error, /final answer is empty/);
  }
});

test("a tool call with a name and arguments is valid, even without text", () => {
  const call = { name: "get_course_info", arguments: { course_id: "AI101" } };
  assert.equal(validateModelResponse({ text: "", toolCalls: [call] }).ok, true);
  assert.equal(validateModelResponse({ toolCalls: [{ name: "x", arguments: '{"a":1}' }] }).ok, true);
});

test("tool calls without a name or without arguments are invalid", () => {
  assert.match(validateModelResponse({ toolCalls: [{ arguments: {} }] }).error, /tool call 0 has no tool name/);
  assert.match(validateModelResponse({ toolCalls: [{ name: " ", arguments: {} }] }).error, /no tool name/);
  assert.match(validateModelResponse({ toolCalls: [{ name: "x" }] }).error, /no arguments/);
  assert.match(validateModelResponse({ toolCalls: [{ name: "x", arguments: [1] }] }).error, /no arguments/);
  assert.match(
    validateModelResponse({ toolCalls: [{ name: "x", arguments: {} }, null] }).error,
    /tool call 1 is not an object/,
  );
});

test("a response that is not an object, or has a bad toolCalls, is invalid", () => {
  assert.equal(validateModelResponse(null).ok, false);
  assert.equal(validateModelResponse("text").ok, false);
  assert.equal(validateModelResponse({ toolCalls: "get_course_info" }).ok, false);
});

test("the agent shows a clear message for an invalid model answer and does not run tools", async () => {
  let ran = false;
  const toolFunctions = {
    get_course_info: () => {
      ran = true;
      return { ok: true };
    },
  };
  const client = { complete: async () => ({ text: "", toolCalls: [{ arguments: { course_id: "AI101" } }] }) };

  const answer = await runAgent("About AI101", { client, toolFunctions });

  assert.equal(ran, false);
  assert.match(answer, /invalid answer \(tool call 0 has no tool name\)/);
});

test("the agent shows a clear message for an empty final answer", async () => {
  const client = { complete: async () => ({ text: "  ", toolCalls: [] }) };
  assert.match(await runAgent("Hello", { client }), /invalid answer \(the final answer is empty\)/);
});
