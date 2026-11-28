// Week 13, step 1: send ONE question to Gemini together with the tool
// descriptions, and print what the API returns. Nothing is executed.
//
// Run: node --env-file=.env scripts/probe-gemini-tools.mjs "How many credits is AI101?"
import { toolDeclarations } from "../src/tool-declarations.mjs";

const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) {
  console.error("GEMINI_API_KEY is not set");
  process.exit(1);
}

const model = process.env.GEMINI_MODEL ?? "gemini-3.5-flash-lite";
const question = process.argv[2] ?? "How many credits is AI101 and when is its exam?";
const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

const body = {
  contents: [{ role: "user", parts: [{ text: question }] }],
  tools: [{ functionDeclarations: toolDeclarations }],
};

let res;
try {
  res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": apiKey },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(30000),
  });
} catch (err) {
  console.error(`Network error: ${err.message}`);
  process.exit(1);
}

const data = await res.json().catch(() => null);
console.log(`Question: ${question}`);
console.log(`HTTP status: ${res.status}`);

if (!res.ok) {
  console.log("Error from API:", JSON.stringify(data?.error ?? data, null, 2));
  process.exit(1);
}

const candidate = data?.candidates?.[0];
console.log(`finishReason: ${candidate?.finishReason}`);
console.log("parts returned by the model:");
console.log(JSON.stringify(candidate?.content?.parts ?? data, null, 2));
