import { readFileSync } from "node:fs";
import { parseGrade } from "./grades.mjs";

const COURSES_FILE = new URL("../data/courses.json", import.meta.url);

// Read the mock course list from data/courses.json.
export function loadCourses(file = COURSES_FILE) {
  return JSON.parse(readFileSync(file, "utf8")).courses;
}

// Tool 1: information about one course.
// Returns { ok: true, course } or { ok: false, error } if the course does not exist.
export function getCourseInfo({ course_id }, courses, load = loadCourses) {
  const id = course_id.trim().toUpperCase();
  if (courses === undefined) {
    try {
      courses = load();
    } catch {
      // missing or broken data file: a clear error, not a crash and not a file path
      return { ok: false, error: "Course data is not available right now" };
    }
  }
  if (!Array.isArray(courses)) return { ok: false, error: "Course data is not available right now" };
  const course = courses.find((item) => item.id === id);
  if (!course) return { ok: false, error: `Course ${id} was not found` };
  return { ok: true, course };
}

// Tool 2: credit-weighted GPA on a 4.0 scale.
// `grades` is a list like [{ grade: "A", credits: 5 }, ...].
// The arguments must already be validated (week 12, step 4).
export function calculateGpa({ grades }) {
  let totalCredits = 0;
  let totalPoints = 0;
  for (const { grade, credits } of grades) {
    totalPoints += parseGrade(grade) * credits;
    totalCredits += credits;
  }
  const gpa = Math.round((totalPoints / totalCredits) * 100) / 100;
  return { ok: true, gpa, total_credits: totalCredits, courses_counted: grades.length };
}
