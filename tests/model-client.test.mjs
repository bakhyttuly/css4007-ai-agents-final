import test from "node:test";
import assert from "node:assert/strict";
import { complete, toGeminiContents, toGeminiTools, parseGeminiResponse } from "../src/model-client.mjs";
import { callGemini, ask } from "../src/llm.mjs";

// Set the environment for one test and restore it after.
function withEnv(values, fn) {
  return async () => {
    const saved = { key: process.env.GEMINI_API_KEY, model: process.env.GEMINI_MODEL };
    if (values.key === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = values.key;
    process.env.GEMINI_MODEL = "test-model";
    try {
      await fn();
    } finally {
      for (const [name, value] of [["GEMINI_API_KEY", saved.key], ["GEMINI_MODEL", saved.model]]) {
        if (value === undefined) delete process.env[name];
        else process.env[name] = value;
      }
    }
  };
}

const jsonResponse = (body, status = 200) => ({ ok: status < 400, status, json: async () => body });

// A real answer from Gemini (shortened), received in the week 13 probe.
const REAL_TOOL_CALL_ANSWER = {
  candidates: [
    {
      finishReason: "STOP",
      content: {
        parts: [
          {
            functionCall: { name: "get_course_info", args: { course_id: "AI101" }, id: "call_123" },
            thoughtSignature: "EpYBCpMB...",
          },
        ],
      },
    },
  ],
};

test("parseGeminiResponse reads a real tool call (id, name, args)", () => {
  const parsed = parseGeminiResponse(REAL_TOOL_CALL_ANSWER);
  assert.deepEqual(parsed.toolCalls, [
    { id: "call_123", name: "get_course_info", arguments: { course_id: "AI101" } },
  ]);
  assert.equal(parsed.text, "");
  assert.equal(parsed.raw[0].thoughtSignature, "EpYBCpMB...");
});

test("parseGeminiResponse reads a plain text answer and skips thought text", () => {
  const parsed = parseGeminiResponse({
    candidates: [{ content: { parts: [{ text: "thinking...", thought: true }, { text: "Hello!" }] } }],
  });
  assert.equal(parsed.text, "Hello!");
  assert.deepEqual(parsed.toolCalls, []);
});

test("parseGeminiResponse handles empty answers and blocked requests", () => {
  assert.deepEqual(parseGeminiResponse({}), { text: "", toolCalls: [], raw: [] });
  assert.throws(() => parseGeminiResponse({ promptFeedback: { blockReason: "SAFETY" } }), /blocked/);
});

test("toGeminiContents sends the raw model parts back unchanged", () => {
  const parsed = parseGeminiResponse(REAL_TOOL_CALL_ANSWER);
  const contents = toGeminiContents([
    { role: "user", text: "How many credits is AI101?" },
    { role: "assistant", text: parsed.text, toolCalls: parsed.toolCalls, raw: parsed.raw },
    { role: "tool", id: "call_123", name: "get_course_info", result: { ok: true } },
  ]);
  assert.equal(contents.length, 3);
  assert.equal(contents[1].role, "model");
  assert.equal(contents[1].parts[0].thoughtSignature, "EpYBCpMB...");
  assert.deepEqual(contents[2].parts[0].functionResponse, {
    id: "call_123",
    name: "get_course_info",
    response: { result: { ok: true } },
  });
});

test("toGeminiContents builds function calls when there is no raw and merges tool results", () => {
  const contents = toGeminiContents([
    { role: "assistant", text: "", toolCalls: [{ id: "a", name: "get_course_info", arguments: { course_id: "AI101" } }] },
    { role: "tool", id: "a", name: "get_course_info", result: 1 },
    { role: "tool", name: "calculate_gpa", result: 2 },
  ]);
  assert.deepEqual(contents[0].parts, [
    { functionCall: { id: "a", name: "get_course_info", args: { course_id: "AI101" } } },
  ]);
  assert.equal(contents[1].parts.length, 2);
  assert.equal(contents[1].parts[1].functionResponse.id, undefined);
});

test("toGeminiTools wraps declarations and skips an empty list", () => {
  assert.equal(toGeminiTools([]), undefined);
  assert.deepEqual(toGeminiTools([{ name: "a" }]), [{ functionDeclarations: [{ name: "a" }] }]);
});

test("complete sends tools, system prompt and key to the API", withEnv({ key: "secret" }, async () => {
  let request;
  const fetchImpl = async (url, init) => {
    request = { url, init, body: JSON.parse(init.body) };
    return jsonResponse(REAL_TOOL_CALL_ANSWER);
  };

  const result = await complete([{ role: "user", text: "hi" }], [{ name: "get_course_info" }], {
    system: "Be brief",
    fetchImpl,
  });

  assert.equal(result.toolCalls[0].name, "get_course_info");
  assert.match(request.url, /models\/test-model:generateContent$/);
  assert.equal(request.init.headers["x-goog-api-key"], "secret");
  assert.equal(request.body.systemInstruction.parts[0].text, "Be brief");
  assert.equal(request.body.tools[0].functionDeclarations[0].name, "get_course_info");
}));

test("callGemini reports a missing key, API errors, network errors and timeouts", withEnv({ key: undefined }, async () => {
  await assert.rejects(() => callGemini({}), /GEMINI_API_KEY is not set/);

  process.env.GEMINI_API_KEY = "secret";
  const apiError = async () => jsonResponse({ error: { message: "model not found" } }, 404);
  await assert.rejects(() => callGemini({}, { fetchImpl: apiError }), /LLM API error: 404 \(model not found\)/);

  const networkError = async () => {
    throw new Error("fetch failed");
  };
  await assert.rejects(() => callGemini({}, { fetchImpl: networkError }), /Network error: fetch failed/);

  const timeout = async () => {
    throw Object.assign(new Error("aborted"), { name: "TimeoutError" });
  };
  await assert.rejects(() => callGemini({}, { fetchImpl: timeout }), /no response within 30 seconds/);
}));

test("ask still works: returns the text and rejects an empty response", withEnv({ key: "secret" }, async () => {
  const good = async () => jsonResponse({ candidates: [{ content: { parts: [{ text: "Hi!" }] } }] });
  assert.equal(await ask("hello", { fetchImpl: good }), "Hi!");
  const empty = async () => jsonResponse({ candidates: [] });
  await assert.rejects(() => ask("hello", { fetchImpl: empty }), /empty response/);
}));
