// Gemini adapter for the agent:
//   complete(messages, tools, options) -> { text, toolCalls, raw }
//
// The agent uses its own simple message format:
//   { role: "user", text }
//   { role: "assistant", text, toolCalls: [{ id, name, arguments }], raw }
//   { role: "tool", id, name, result }
// This file converts it to the Gemini format and back.

import { callGemini } from "./llm.mjs";

export function toGeminiContents(messages) {
  const contents = [];
  for (const message of messages) {
    if (message.role === "user") {
      contents.push({ role: "user", parts: [{ text: message.text }] });
    } else if (message.role === "assistant") {
      // `raw` is the exact list of parts Gemini returned. We send it back
      // unchanged, because it contains the thoughtSignature that the API
      // needs together with the tool result.
      const parts = message.raw ?? [
        ...(message.text ? [{ text: message.text }] : []),
        ...(message.toolCalls ?? []).map((call) => ({
          functionCall: { id: call.id, name: call.name, args: call.arguments },
        })),
      ];
      contents.push({ role: "model", parts });
    } else if (message.role === "tool") {
      const functionResponse = { name: message.name, response: { result: message.result } };
      if (message.id) functionResponse.id = message.id; // same id as the function call
      const part = { functionResponse };
      const last = contents.at(-1);
      // Results of several calls from one step go into one message.
      if (last?.role === "user" && last.parts.every((p) => p.functionResponse)) {
        last.parts.push(part);
      } else {
        contents.push({ role: "user", parts: [part] });
      }
    }
  }
  return contents;
}

export function toGeminiTools(tools) {
  if (!tools?.length) return undefined;
  return [{ functionDeclarations: tools }];
}

export function parseGeminiResponse(data) {
  if (data?.promptFeedback?.blockReason) {
    throw new Error(`Request was blocked by the model: ${data.promptFeedback.blockReason}`);
  }
  const parts = data?.candidates?.[0]?.content?.parts ?? [];
  const text = parts
    .filter((part) => typeof part.text === "string" && !part.thought)
    .map((part) => part.text)
    .join("");
  const toolCalls = parts
    .filter((part) => part.functionCall)
    .map((part) => ({
      id: part.functionCall.id,
      name: part.functionCall.name,
      arguments: part.functionCall.args ?? {},
    }));
  return { text, toolCalls, raw: parts };
}

// options: system (system prompt) and request options for callGemini (fetchImpl, retries, retryDelayMs)
export async function complete(messages, tools = [], { system, ...requestOptions } = {}) {
  const body = { contents: toGeminiContents(messages) };
  const geminiTools = toGeminiTools(tools);
  if (geminiTools) body.tools = geminiTools;
  if (system) body.systemInstruction = { parts: [{ text: system }] };

  const data = await callGemini(body, requestOptions);
  return parseGeminiResponse(data);
}
