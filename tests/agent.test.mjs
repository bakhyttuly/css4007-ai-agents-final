import test from "node:test";
import assert from "node:assert/strict";
import { runAgent, SYSTEM_PROMPT } from "../src/agent.mjs";
import { tools } from "../src/execute.mjs";
import { createLogger } from "../src/log.mjs";

// A fake LLM. Each step is a response object, or a function (messages) => response,
// so a step can build its answer from the tool result. It records every call.
function fakeClient(steps) {
  const calls = [];
  return {
    calls,
    async complete(messages, declarations, options) {
      calls.push({ messages: structuredClone(messages), declarations, options });
      const step = steps[calls.length - 1];
      if (!step) throw new Error("fake LLM has no more steps");
      return typeof step === "function" ? step(messages) : step;
    },
  };
}

const toolCall = (name, args, id = "call_1") => ({
  text: "",
  toolCalls: [{ id, name, arguments: args }],
  raw: [{ functionCall: { id, name, args }, thoughtSignature: "sig" }],
});
const lastToolResult = (messages) => messages.findLast((m) => m.role === "tool").result;

test("course question: LLM calls get_course_info and answers from the tool result", async () => {
  const client = fakeClient([
    toolCall("get_course_info", { course_id: "AI101" }),
    (messages) => {
      const { course } = lastToolResult(messages);
      return { text: `AI101 has ${course.credits} credits, exam on ${course.exam_date}.`, toolCalls: [] };
    },
  ]);

  const answer = await runAgent("How many credits is AI101 and when is its exam?", { client });

  assert.equal(answer, "AI101 has 5 credits, exam on 2026-12-24.");
  assert.equal(client.calls.length, 2);
  // the LLM got the tool descriptions and the system prompt
  assert.deepEqual(client.calls[0].declarations.map((d) => d.name).sort(), ["calculate_gpa", "find_courses", "get_course_info"]);
  assert.equal(client.calls[0].options.system, SYSTEM_PROMPT);
});

test("the tool result goes back to the LLM with the same call id", async () => {
  const client = fakeClient([
    toolCall("get_course_info", { course_id: "AI101" }, "call_42"),
    { text: "ok", toolCalls: [] },
  ]);

  await runAgent("About AI101", { client });

  const secondRequest = client.calls[1].messages;
  assert.deepEqual(secondRequest.map((m) => m.role), ["user", "assistant", "tool"]);
  assert.equal(secondRequest[2].id, "call_42");
  assert.equal(secondRequest[2].name, "get_course_info");
  assert.equal(secondRequest[2].result.course.id, "AI101");
});

test("the model message (with its signature) is sent back unchanged", async () => {
  const client = fakeClient([
    toolCall("get_course_info", { course_id: "AI101" }),
    { text: "ok", toolCalls: [] },
  ]);

  await runAgent("About AI101", { client });

  assert.equal(client.calls[1].messages[1].raw[0].thoughtSignature, "sig");
});

test("GPA question: the final answer has the exact GPA from the tool", async () => {
  const client = fakeClient([
    toolCall("calculate_gpa", {
      grades: [
        { grade: "A", credits: 5 },
        { grade: "B", credits: 6 },
        { grade: "A-", credits: 3 },
      ],
    }),
    (messages) => ({ text: `Your GPA is ${lastToolResult(messages).gpa}.`, toolCalls: [] }),
  ]);

  assert.equal(await runAgent("My grades: A (5), B (6), A- (3). GPA?", { client }), "Your GPA is 3.5.");
});

test("a question without tools is answered directly", async () => {
  const client = fakeClient([{ text: "I can look up courses and calculate GPA.", toolCalls: [] }]);

  const answer = await runAgent("Hi, what can you do?", { client });

  assert.equal(answer, "I can look up courses and calculate GPA.");
  assert.equal(client.calls.length, 1);
});

test("an unknown course: the LLM gets an error, not invented data", async () => {
  const client = fakeClient([
    toolCall("get_course_info", { course_id: "XYZ999" }),
    { text: "I have no information about XYZ999.", toolCalls: [] },
  ]);

  await runAgent("Tell me about course XYZ999", { client });

  const result = client.calls[1].messages.find((m) => m.role === "tool").result;
  assert.equal(result.ok, false);
  assert.match(result.error, /XYZ999 was not found/);
  assert.equal(result.course, undefined);
});

test("invalid tool arguments from the LLM: the tool is not run, the error goes back", async () => {
  let ran = false;
  const toolFunctions = {
    get_course_info: () => {
      ran = true;
      return { ok: true };
    },
  };
  const client = fakeClient([
    toolCall("get_course_info", { course_id: "A1" }),
    { text: "That course id is not valid.", toolCalls: [] },
  ]);

  await runAgent("Tell me about A1", { client, toolFunctions });

  assert.equal(ran, false);
  assert.match(lastToolResult(client.calls[1].messages).error, /course_id must look like AI101/);
});

test("the agent stops after the step limit", async () => {
  const client = {
    async complete() {
      return toolCall("get_course_info", { course_id: "AI101" });
    },
  };
  assert.match(await runAgent("loop", { client, maxSteps: 3 }), /could not finish in 3 steps/);
});

test("an empty question does not call the LLM", async () => {
  const client = fakeClient([]);
  assert.match(await runAgent("   ", { client }), /Please enter a question/);
  assert.match(await runAgent(undefined, { client }), /Please enter a question/);
  assert.equal(client.calls.length, 0);
});

test("an LLM error becomes a clear message", async () => {
  const client = {
    async complete() {
      throw new Error("LLM API error: 503");
    },
  };
  assert.match(await runAgent("Hello", { client }), /could not get an answer from the language model: LLM API error: 503/);
});

test("the real tools are used by default (no fake tools)", async () => {
  assert.deepEqual(Object.keys(tools).sort(), ["calculate_gpa", "find_courses", "get_course_info"]);
});

test("onToolCall is called with the call and its result", async () => {
  const seen = [];
  const client = fakeClient([
    toolCall("get_course_info", { course_id: "AI101" }),
    { text: "ok", toolCalls: [] },
  ]);

  await runAgent("About AI101", { client, onToolCall: (call, result) => seen.push({ call, result }) });

  assert.equal(seen.length, 1);
  assert.equal(seen[0].call.name, "get_course_info");
  assert.equal(seen[0].result.ok, true);
});

test("every tool call is written to the logger", async () => {
  const logger = createLogger();
  const client = fakeClient([
    toolCall("get_course_info", { course_id: "CS201" }),
    { text: "ok", toolCalls: [] },
  ]);

  await runAgent("About CS201", { client, logger });

  assert.equal(logger.entries.length, 1);
  const [entry] = logger.entries;
  assert.equal(entry.tool, "get_course_info");
  assert.deepEqual(entry.arguments, { course_id: "CS201" });
  assert.equal(entry.result.course.title, "Data Structures and Algorithms");
  assert.equal(entry.error, null);
});

test("failed tool calls are logged with the error text", async () => {
  const logger = createLogger();
  const client = fakeClient([
    toolCall("get_course_info", { course_id: "A1" }, "call_1"), // invalid id
    toolCall("get_course_info", { course_id: "XYZ999" }, "call_2"), // valid id, no such course
    { text: "done", toolCalls: [] },
  ]);

  await runAgent("Two bad requests", { client, logger });

  assert.equal(logger.entries.length, 2);
  assert.match(logger.entries[0].error, /course_id must look like AI101/);
  assert.match(logger.entries[1].error, /XYZ999 was not found/);
});

test("a question without tools writes nothing to the log", async () => {
  const logger = createLogger();
  const client = fakeClient([{ text: "Hello!", toolCalls: [] }]);
  await runAgent("Hi", { client, logger });
  assert.equal(logger.entries.length, 0);
});

test("the system prompt tells the LLM to answer in the language of the user and not to invent data", () => {
  assert.match(SYSTEM_PROMPT, /same language as the user/);
  assert.match(SYSTEM_PROMPT, /Never switch to another language/);
  assert.match(SYSTEM_PROMPT, /Never guess or make up/);
});
