import { complete } from "./model-client.mjs";
import { toolDeclarations } from "./tool-declarations.mjs";
import { executeToolCall, tools } from "./execute.mjs";
import { createLogger } from "./log.mjs";
import { validateModelResponse } from "./validate-output.mjs";

// Instructions for the LLM. It is sent with every request.
export const SYSTEM_PROMPT = [
  "You are an academic advisor assistant for university students.",
  "Use get_course_info for questions about a specific course (credits, exam date, instructor).",
  "Use calculate_gpa for GPA calculations, never calculate GPA yourself.",
  "Use find_courses when the user asks about courses without a course id: the list of courses, exams in a month, the courses of a teacher, or a comparison of all courses.",
  "Never guess or make up course data or numbers. If a tool returns an error or no data,",
  "tell the user that the information is not available and say why.",
  "For general questions that need no tools (for example what you can do), answer directly and shortly.",
  "Answer in the same language as the user message: an English question gets an English answer, a Russian question gets a Russian answer. Never switch to another language.",
].join(" ");

// A longer question is refused before it is sent to the LLM (saves quota, avoids abuse).
export const MAX_QUESTION_LENGTH = 2000;

// More tool calls than this in one step are not run (the LLM gets an error for each extra call).
export const MAX_TOOL_CALLS_PER_STEP = 5;

/**
 * The agent loop.
 *
 *   user question -> LLM -> (tool call -> run tool -> result -> LLM) ... -> final answer
 *
 * The loop repeats while the LLM asks for tools. When the LLM answers with
 * text and no tool call, that text is the final answer. `maxSteps` stops the
 * loop if the LLM keeps calling tools forever. The function always returns a string.
 */
export async function runAgent(userMessage, options = {}) {
  const {
    client = { complete }, // the LLM (a fake one is used in tests)
    toolFunctions = tools,
    declarations = toolDeclarations,
    maxSteps = 5,
    logger = createLogger(), // records every tool call
    onToolCall = () => {}, // called after every tool run: (call, result)
  } = options;

  if (typeof userMessage !== "string" || !userMessage.trim()) {
    return "Please enter a question.";
  }
  if (userMessage.length > MAX_QUESTION_LENGTH) {
    return `Your question is too long (${userMessage.length} characters). Please keep it under ${MAX_QUESTION_LENGTH} characters.`;
  }

  const messages = [{ role: "user", text: userMessage.trim() }];

  for (let step = 0; step < maxSteps; step++) {
    let response;
    try {
      response = await client.complete(messages, declarations, { system: SYSTEM_PROMPT });
    } catch (err) {
      return `Sorry, I could not get an answer from the language model: ${err.message}`;
    }

    // Check the LLM output before we use it.
    const check = validateModelResponse(response);
    if (!check.ok) {
      return `Sorry, the language model returned an invalid answer (${check.error}). Please try again.`;
    }

    // No tool call: the text is the final answer.
    if (!response.toolCalls?.length) {
      return response.text.trim();
    }

    // Tool calls: keep the model message, run each tool, add the results.
    messages.push({ role: "assistant", text: response.text, toolCalls: response.toolCalls, raw: response.raw });
    for (const [index, call] of response.toolCalls.entries()) {
      const result =
        index < MAX_TOOL_CALLS_PER_STEP
          ? executeToolCall(call, toolFunctions)
          : { ok: false, error: `Too many tool calls in one step (the limit is ${MAX_TOOL_CALLS_PER_STEP}); this call was not run` };
      logger.record({
        tool: call.name,
        arguments: call.arguments,
        result,
        error: result.ok === false ? result.error : null,
      });
      onToolCall(call, result);
      messages.push({ role: "tool", id: call.id, name: call.name, result });
    }
  }

  return `Sorry, I could not finish in ${maxSteps} steps. Please try a simpler question.`;
}
