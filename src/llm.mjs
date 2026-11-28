const DEFAULT_MODEL = "gemini-3.5-flash-lite";
const TIMEOUT_MS = 30000;

/**
 * Send one generateContent request to the Gemini API and return the parsed JSON.
 * Throws an Error with a clear message for a missing key, network error,
 * timeout or API error. `fetchImpl` can be replaced in tests.
 */
export async function callGemini(body, { fetchImpl = fetch } = {}) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY is not set");

  const model = process.env.GEMINI_MODEL ?? DEFAULT_MODEL;
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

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
    if (err?.name === "TimeoutError") {
      throw new Error(`Network error: no response within ${TIMEOUT_MS / 1000} seconds`);
    }
    throw new Error(`Network error: ${err.message}`);
  }

  if (!res.ok) {
    let detail = "";
    try {
      detail = (await res.json())?.error?.message ?? "";
    } catch {
      // the error body is not JSON, the status code is enough
    }
    throw new Error(`LLM API error: ${res.status}${detail ? ` (${detail.slice(0, 200)})` : ""}`);
  }

  return res.json();
}

/** Week 11: send one plain question and return the text answer. */
export async function ask(prompt, options) {
  const data = await callGemini({ contents: [{ role: "user", parts: [{ text: prompt }] }] }, options);
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error("LLM returned an empty response");
  return text;
}
