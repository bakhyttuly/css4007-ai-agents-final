import { getCourseInfo, calculateGpa, findCourses } from "./tools.mjs";
import { validateArgs } from "./validate.mjs";

// The tools that the LLM can call: name -> function.
export const tools = {
  get_course_info: getCourseInfo,
  calculate_gpa: calculateGpa,
  find_courses: findCourses,
};

/**
 * Run one tool call that came from the LLM: { id, name, arguments }.
 *
 * Steps: 1) read the arguments, 2) validate them, 3) run the tool.
 * It never throws. Every problem becomes { ok: false, error } so the
 * agent can send it back to the LLM and the LLM can explain it to the user.
 */
export function executeToolCall(call, toolFunctions = tools) {
  let args = call.arguments;

  // Arguments can come as a JSON string. They must be valid JSON.
  if (typeof args === "string") {
    try {
      args = JSON.parse(args);
    } catch {
      return { ok: false, error: "Tool arguments are not valid JSON" };
    }
  }

  const check = validateArgs(call.name, args);
  if (!check.ok) return { ok: false, error: check.error };

  if (!Object.hasOwn(toolFunctions, call.name)) {
    return { ok: false, error: `Unknown tool: ${call.name}` };
  }

  try {
    return toolFunctions[call.name](args);
  } catch (err) {
    return { ok: false, error: `Tool ${call.name} failed: ${err.message}` };
  }
}
