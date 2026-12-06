// Check of the LLM output. The tool ARGUMENTS are checked later, in validate.mjs.
// Here we check the shape of the whole answer from the model:
//   - a tool call needs a tool name and arguments (a JSON object or a JSON string)
//   - an answer without tool calls is the final answer and must not be empty

function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

/**
 * Returns { ok: true } or { ok: false, error: "reason" }.
 * `response` is what the model client returns: { text, toolCalls, raw }.
 */
export function validateModelResponse(response) {
  if (!isPlainObject(response)) {
    return { ok: false, error: "the answer is not an object" };
  }

  const { toolCalls } = response;
  if (toolCalls !== undefined && !Array.isArray(toolCalls)) {
    return { ok: false, error: "toolCalls is not a list" };
  }

  if (toolCalls?.length) {
    for (const [index, call] of toolCalls.entries()) {
      if (!isPlainObject(call)) {
        return { ok: false, error: `tool call ${index} is not an object` };
      }
      if (typeof call.name !== "string" || !call.name.trim()) {
        return { ok: false, error: `tool call ${index} has no tool name` };
      }
      if (typeof call.arguments !== "string" && !isPlainObject(call.arguments)) {
        return { ok: false, error: `tool call ${index} has no arguments (need a JSON object or a JSON string)` };
      }
    }
    return { ok: true };
  }

  // No tool calls: this is the final answer.
  if (typeof response.text !== "string" || !response.text.trim()) {
    return { ok: false, error: "the final answer is empty" };
  }
  return { ok: true };
}
