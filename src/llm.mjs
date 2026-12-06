const DEFAULT_MODEL = "gemini-3.5-flash-lite";
const TIMEOUT_MS = 30000;

// Temporary API errors. A new try can help: rate limit and server errors.
const RETRY_STATUSES = new Set([429, 500, 502, 503, 504]);

// A rate limit (429) usually needs a longer pause than a server error.
const RATE_LIMIT_PAUSE_FACTOR = 5;
const MAX_DETAIL_LENGTH = 120;

// Cut a long API message at a word boundary, so it does not end in the middle of a word.
export function shortenDetail(text, max = MAX_DETAIL_LENGTH) {
  const clean = String(text).replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  const lastSpace = cut.lastIndexOf(" ");
  return (lastSpace > max / 2 ? cut.slice(0, lastSpace) : cut).replace(/[\s.,;:(]+$/, "") + "...";
}

const sleep = (ms) => (ms > 0 ? new Promise((resolve) => setTimeout(resolve, ms)) : Promise.resolve());

// One request to the API. The error has `retryable = true` if a new try can help.
async function sendRequest(url, body, apiKey, fetchImpl) {
  let res;
  try {
    res = await fetchImpl(url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (err) {
    const message =
      err?.name === "TimeoutError"
        ? `Network error: no response within ${TIMEOUT_MS / 1000} seconds`
        : `Network error: ${err.message}`;
    throw Object.assign(new Error(message), { retryable: true });
  }

  if (!res.ok) {
    let detail = "";
    try {
      detail = (await res.json())?.error?.message ?? "";
    } catch {
      // the error body is not JSON, the status code is enough
    }
    const message = `LLM API error: ${res.status}${detail ? ` (${shortenDetail(detail)})` : ""}`;
    throw Object.assign(new Error(message), { retryable: RETRY_STATUSES.has(res.status), status: res.status });
  }

  return res.json();
}

/**
 * Send one generateContent request to the Gemini API and return the parsed JSON.
 *
 * Temporary problems (network error, timeout, 429, 500, 502, 503, 504) are tried
 * again up to `retries` times, with a pause that grows: 1 s, 2 s, ... (5 s, 10 s, ... after a 429 rate limit)
 * Other problems stop at once: missing key, 400, 401, 403, 404.
 * `fetchImpl` and `retryDelayMs` can be replaced in tests.
 */
export async function callGemini(body, { fetchImpl = fetch, retries = 2, retryDelayMs = 1000 } = {}) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY is not set");

  const model = process.env.GEMINI_MODEL ?? DEFAULT_MODEL;
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

  for (let attempt = 0; ; attempt++) {
    try {
      return await sendRequest(url, body, apiKey, fetchImpl);
    } catch (err) {
      if (!err.retryable || attempt >= retries) throw err;
      const factor = err.status === 429 ? RATE_LIMIT_PAUSE_FACTOR : 1;
      await sleep(retryDelayMs * (attempt + 1) * factor);
    }
  }
}

/** Week 11: send one plain question and return the text answer. */
export async function ask(prompt, options) {
  const data = await callGemini({ contents: [{ role: "user", parts: [{ text: prompt }] }] }, options);
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error("LLM returned an empty response");
  return text;
}
