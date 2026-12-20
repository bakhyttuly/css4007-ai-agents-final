import { readFileSync } from "node:fs";
import { parseGrade } from "./grades.mjs";

const COURSES_FILE = new URL("../data/courses.json", import.meta.url);

// Read the mock course list from data/courses.json.
export function loadCourses(file = COURSES_FILE) {
  return JSON.parse(readFileSync(file, "utf8")).courses;
}

const DATA_ERROR = "Course data is not available right now";

// Returns the course list, or null if the data file is missing or broken.
// The error has no file path, so it is safe to show to the user.
function readCourses(courses, load) {
  if (courses === undefined) {
    try {
      courses = load();
    } catch {
      return null;
    }
  }
  return Array.isArray(courses) ? courses : null;
}

// Tool 1: information about one course.
// Returns { ok: true, course } or { ok: false, error } if the course does not exist.
export function getCourseInfo({ course_id }, courses, load = loadCourses) {
  const id = course_id.trim().toUpperCase();
  courses = readCourses(courses, load);
  if (!courses) return { ok: false, error: DATA_ERROR };
  const course = courses.find((item) => item.id === id);
  if (!course) return { ok: false, error: `Course ${id} was not found` };
  return { ok: true, course };
}

// Tool 3 (week 16): list courses, optionally only with the exam in one month
// ("2027-01") and/or with an instructor whose name contains all words of the search.
// Added after the evaluation: the agent could not answer "Which exams are in January?"
// or "What courses are there?", because get_course_info needs an exact id.
// Returns { ok: true, count, courses }. No match is not an error: count is 0.
export function findCourses({ exam_month, instructor } = {}, courses, load = loadCourses) {
  courses = readCourses(courses, load);
  if (!courses) return { ok: false, error: DATA_ERROR };

  const words = instructor === undefined ? null : nameWords(instructor);
  const found = courses.filter(
    (course) =>
      (!exam_month || course.exam_date.startsWith(exam_month)) &&
      (!words || instructorMatches(course.instructor, words)),
  );
  return { ok: true, count: found.length, courses: found };
}

// Titles are left out of the instructor search: the LLM can send "Prof. Sadykov"
// while the data has "Prof. Daniyar Sadykov", or "Dr. Omarova" for "Dr. Madina Omarova".
const TITLES = new Set(["dr", "prof", "professor", "mr", "mrs", "ms", "miss"]);

function nameWords(text) {
  return text
    .toLowerCase()
    .split(/[\s.,]+/)
    .filter((word) => word && !TITLES.has(word));
}

// Every word of the search must be in the name, in any order ("Kassym Yerlan" works too).
// A search with only a title ("Dr.") matches nobody, it does not return all courses.
function instructorMatches(name, words) {
  const lower = name.toLowerCase();
  return words.length > 0 && words.every((word) => lower.includes(word));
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
