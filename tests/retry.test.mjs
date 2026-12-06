import test from "node:test";
import assert from "node:assert/strict";
import { callGemini, shortenDetail } from "../src/llm.mjs";
import { complete } from "../src/model-client.mjs";
import { runAgent } from "../src/agent.mjs";

// Set a fake API key for one test and restore the environment after.
function withKey(fn) {
  return async () => {
    const saved = process.env.GEMINI_API_KEY;
    process.env.GEMINI_API_KEY = "test-key";
    try {
      await fn();
    } finally {
      if (saved === undefined) delete process.env.GEMINI_API_KEY;
      else process.env.GEMINI_API_KEY = saved;
    }
  };
}

const OK = { candidates: [{ content: { parts: [{ text: "Hi!" }] } }] };
const response = (status, body = {}) => ({ ok: status < 400, status, json: async () => body });

// A fake fetch that gives the listed answers one by one and counts the calls.
// An item can be a response, or an Error that is thrown.
function fakeFetch(items) {
  const fetchImpl = async () => {
    const item = items[fetchImpl.calls++];
    if (item instanceof Error) throw item;
    return item;
  };
  fetchImpl.calls = 0;
  return fetchImpl;
}

const fast = { retryDelayMs: 0 }; // no waiting in tests

test("a temporary 503 is tried again and then works", withKey(async () => {
  const fetchImpl = fakeFetch([response(503), response(200, OK)]);
  const data = await callGemini({}, { fetchImpl, ...fast });
  assert.deepEqual(data, OK);
  assert.equal(fetchImpl.calls, 2);
}));

test("429, 500, 502 and 504 are also tried again", withKey(async () => {
  for (const status of [429, 500, 502, 504]) {
    const fetchImpl = fakeFetch([response(status), response(200, OK)]);
    await callGemini({}, { fetchImpl, ...fast });
    assert.equal(fetchImpl.calls, 2, `status ${status}`);
  }
}));

test("a network error and a timeout are tried again", withKey(async () => {
  const timeout = Object.assign(new Error("aborted"), { name: "TimeoutError" });
  const fetchImpl = fakeFetch([new Error("fetch failed"), timeout, response(200, OK)]);
  const data = await callGemini({}, { fetchImpl, ...fast });
  assert.deepEqual(data, OK);
  assert.equal(fetchImpl.calls, 3);
}));

test("it stops after 3 tries (1 + 2 retries) and shows the last error", withKey(async () => {
  const fetchImpl = fakeFetch([response(503), response(503), response(503), response(200, OK)]);
  await assert.rejects(() => callGemini({}, { fetchImpl, ...fast }), /LLM API error: 503/);
  assert.equal(fetchImpl.calls, 3);
}));

test("errors that a new try cannot fix are NOT tried again", withKey(async () => {
  for (const status of [400, 401, 403, 404]) {
    const fetchImpl = fakeFetch([response(status, { error: { message: "no" } }), response(200, OK)]);
    await assert.rejects(() => callGemini({}, { fetchImpl, ...fast }), new RegExp(`LLM API error: ${status}`));
    assert.equal(fetchImpl.calls, 1, `status ${status}`);
  }
}));

test("retries: 0 turns the retries off", withKey(async () => {
  const fetchImpl = fakeFetch([response(503), response(200, OK)]);
  await assert.rejects(() => callGemini({}, { fetchImpl, retries: 0, ...fast }), /503/);
  assert.equal(fetchImpl.calls, 1);
}));

test("a missing key stops at once, without any request", async () => {
  const saved = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  try {
    const fetchImpl = fakeFetch([response(200, OK)]);
    await assert.rejects(() => callGemini({}, { fetchImpl, ...fast }), /GEMINI_API_KEY is not set/);
    assert.equal(fetchImpl.calls, 0);
  } finally {
    if (saved !== undefined) process.env.GEMINI_API_KEY = saved;
  }
});

test("the retry options go through complete()", withKey(async () => {
  const fetchImpl = fakeFetch([response(503), response(200, OK)]);
  const result = await complete([{ role: "user", text: "hi" }], [], { fetchImpl, ...fast });
  assert.equal(result.text, "Hi!");
  assert.equal(fetchImpl.calls, 2);
}));

test("the agent answers after a temporary API error (full path with fake fetch)", withKey(async () => {
  const fetchImpl = fakeFetch([response(503), response(200, OK)]);
  const client = { complete: (messages, tools, options) => complete(messages, tools, { ...options, fetchImpl, ...fast }) };

  assert.equal(await runAgent("Hello", { client }), "Hi!");
  assert.equal(fetchImpl.calls, 2);
}));

test("if the API stays down, the agent shows a clear message", withKey(async () => {
  const fetchImpl = fakeFetch([response(503), response(503), response(503)]);
  const client = { complete: (messages, tools, options) => complete(messages, tools, { ...options, fetchImpl, ...fast }) };

  const answer = await runAgent("Hello", { client });

  assert.match(answer, /could not get an answer from the language model: LLM API error: 503/);
}));

test("the pause after a 429 is longer than after a 503", withKey(async () => {
  const pauses = [];
  const realSetTimeout = globalThis.setTimeout;
  globalThis.setTimeout = (fn, ms) => { pauses.push(ms); return realSetTimeout(fn, 0); };
  try {
    await callGemini({}, { fetchImpl: fakeFetch([response(503), response(200, OK)]), retryDelayMs: 10 });
    await callGemini({}, { fetchImpl: fakeFetch([response(429), response(200, OK)]), retryDelayMs: 10 });
  } finally {
    globalThis.setTimeout = realSetTimeout;
  }
  assert.deepEqual(pauses, [10, 50]);
}));

test("a long API error message is cut at a word boundary", withKey(async () => {
  const longText = "You exceeded your current quota, please check your plan and billing details. For more information on this error, head to: https://aistudio.google.com/docs/rate-limits.";
  const fetchImpl = fakeFetch([response(429, { error: { message: longText } })]);
  await assert.rejects(
    callGemini({}, { fetchImpl, retries: 0 }),
    (err) => {
      assert.match(err.message, /^LLM API error: 429 \(You exceeded your current quota/);
      assert.match(err.message, /\.\.\.\)$/);
      assert.ok(err.message.length < 170);
      return true;
    },
  );
}));

test("shortenDetail keeps short text and cuts long text without breaking a word", () => {
  assert.equal(shortenDetail("short  text\n here"), "short text here");
  const cut = shortenDetail("word ".repeat(60), 20);
  assert.ok(cut.endsWith("..."));
  assert.match(cut, /^(word )*word\.\.\.$/);
});
