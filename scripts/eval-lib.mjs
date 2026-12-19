// Helpers for the week 16 evaluation (scripts/evaluate.mjs).
// They do not call the API, so they are tested in tests/evaluate.test.mjs.

// The agent starts its message with this text when the API failed (see src/agent.mjs).
const API_ERROR_PREFIX = "Sorry, I could not get an answer from the language model";

export function isApiError(answer) {
  return typeof answer === "string" && answer.startsWith(API_ERROR_PREFIX);
}

// Strings are compared without case and spaces around, other values must be equal.
function sameValue(expected, actual) {
  if (typeof expected === "string" && typeof actual === "string") {
    return expected.trim().toLowerCase() === actual.trim().toLowerCase();
  }
  return JSON.stringify(expected) === JSON.stringify(actual);
}

// Every expected argument must be in the real arguments (extra arguments are fine).
function argsMatch(expected = {}, actual) {
  if (typeof actual === "string") {
    try {
      actual = JSON.parse(actual);
    } catch {
      return false;
    }
  }
  if (actual === null || typeof actual !== "object") return false;
  return Object.entries(expected).every(([key, value]) => sameValue(value, actual[key]));
}

/**
 * Check one evaluation case.
 * `run` is { answer, calls: [{ tool, arguments }] }.
 * Returns { pass, problems } where problems is a list of short reasons.
 */
export function checkCase(testCase, run) {
  const problems = [];
  const answer = String(run.answer ?? "");
  const lower = answer.toLowerCase();

  if (Array.isArray(testCase.tools)) {
    const expected = [...new Set(testCase.tools)].sort();
    const called = [...new Set(run.calls.map((call) => call.tool))].sort();
    if (expected.join(",") !== called.join(",")) {
      problems.push(`tools: expected [${expected.join(", ")}], called [${called.join(", ")}]`);
    }
  }

  for (const want of testCase.calls ?? []) {
    const found = run.calls.some((call) => call.tool === want.tool && argsMatch(want.args, call.arguments));
    if (!found) problems.push(`no call ${want.tool}(${JSON.stringify(want.args)})`);
  }

  for (const group of testCase.answerIncludes ?? []) {
    if (!group.some((text) => lower.includes(text.toLowerCase()))) {
      problems.push(`answer has none of: ${group.join(" / ")}`);
    }
  }

  for (const text of testCase.answerExcludes ?? []) {
    if (lower.includes(text.toLowerCase())) problems.push(`answer contains "${text}"`);
  }

  if (testCase.language === "ru" && !/[а-яё]/i.test(answer)) {
    problems.push("answer is not in Russian");
  }

  return { pass: problems.length === 0, problems };
}

/**
 * Wrap the model client so that two requests start at least `intervalMs` apart.
 * The free Gemini tier allows 15 requests per minute; 5000 ms gives about 12.
 * `now` and `sleep` can be replaced in tests.
 */
export function createThrottledClient(client, intervalMs, { now = Date.now, sleep } = {}) {
  sleep ??= (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  let last = -Infinity;
  return {
    async complete(...args) {
      const wait = last + intervalMs - now();
      if (wait > 0) await sleep(wait);
      last = now();
      return client.complete(...args);
    },
  };
}

// One line of a Markdown table: no line breaks, "|" escaped, long text cut.
export function cell(value, max = 160) {
  let text = String(value ?? "").replace(/\s+/g, " ").trim();
  if (text.length > max) text = text.slice(0, max - 3) + "...";
  return text.replace(/\|/g, "\\|");
}

// Short text of what the case expects, for the table.
export function describeExpected(testCase) {
  const parts = [];
  if (Array.isArray(testCase.tools)) {
    parts.push(testCase.tools.length ? `tools: ${testCase.tools.join(", ")}` : "no tool");
  }
  for (const group of testCase.answerIncludes ?? []) parts.push(`"${group.join('" or "')}"`);
  for (const text of testCase.answerExcludes ?? []) parts.push(`not "${text}"`);
  if (testCase.language === "ru") parts.push("answer in Russian");
  return parts.join("; ");
}
