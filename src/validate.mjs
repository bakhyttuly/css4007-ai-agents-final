// Argument validation for agent tools. It runs BEFORE a tool is executed,
// because the arguments come from the LLM and can be wrong.

import { parseGrade } from "./grades.mjs";

// 2-4 letters followed by 3 digits, for example AI101 or MATH150.
export const COURSE_ID_PATTERN = /^[A-Za-z]{2,4}\d{3}$/;
export const MAX_CREDITS = 30;
export const MAX_GRADES = 30;

function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

// Each check returns an error message, or null if the arguments are fine.
function checkCourseInfo(args) {
  if (typeof args.course_id !== "string") return "course_id must be a string";
  if (!COURSE_ID_PATTERN.test(args.course_id.trim())) {
    return "course_id must look like AI101 (2-4 letters followed by 3 digits)";
  }
  return null;
}

function checkGpa(args) {
  const { grades } = args;
  if (!Array.isArray(grades) || grades.length === 0) {
    return "grades must be a non-empty list";
  }
  if (grades.length > MAX_GRADES) return `grades must have at most ${MAX_GRADES} items`;

  for (const [index, item] of grades.entries()) {
    const position = `grades[${index}]`;
    if (!isPlainObject(item)) return `${position} must be an object with grade and credits`;
    if (parseGrade(item.grade) === null) {
      return `${position}.grade must be a letter (A, A-, B+, ... F) or a number from 0 to 4.0`;
    }
    const { credits } = item;
    if (typeof credits !== "number" || !Number.isFinite(credits) || credits <= 0 || credits > MAX_CREDITS) {
      return `${position}.credits must be a number greater than 0 and at most ${MAX_CREDITS}`;
    }
  }
  return null;
}

// Both filters are optional. Unknown arguments are rejected, so a typo does not
// silently return all courses.
export const EXAM_MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;
const MAX_NAME_LENGTH = 100;

function checkFindCourses(args) {
  for (const key of Object.keys(args)) {
    if (key !== "exam_month" && key !== "instructor") return `unknown argument: ${key}`;
  }
  const { exam_month, instructor } = args;
  if (exam_month !== undefined && (typeof exam_month !== "string" || !EXAM_MONTH_PATTERN.test(exam_month))) {
    return "exam_month must look like 2027-01 (year-month)";
  }
  if (instructor !== undefined) {
    if (typeof instructor !== "string" || !instructor.trim()) return "instructor must be a non-empty string";
    if (instructor.length > MAX_NAME_LENGTH) return `instructor must be at most ${MAX_NAME_LENGTH} characters`;
  }
  return null;
}

const CHECKS = {
  get_course_info: checkCourseInfo,
  calculate_gpa: checkGpa,
  find_courses: checkFindCourses,
};

/**
 * Check the arguments of a tool call.
 * Returns { ok: true } or { ok: false, error: "reason" }.
 */
export function validateArgs(toolName, args) {
  if (typeof toolName !== "string" || !Object.hasOwn(CHECKS, toolName)) {
    return { ok: false, error: `Unknown tool: ${String(toolName)}` };
  }
  if (!isPlainObject(args)) {
    return { ok: false, error: "Tool arguments must be a JSON object" };
  }
  const error = CHECKS[toolName](args);
  return error ? { ok: false, error } : { ok: true };
}
