// Grade scale: letter grades -> grade points on a 4.0 scale.
export const GRADE_POINTS = {
  "A": 4.0,
  "A-": 3.67,
  "B+": 3.33,
  "B": 3.0,
  "B-": 2.67,
  "C+": 2.33,
  "C": 2.0,
  "C-": 1.67,
  "D+": 1.33,
  "D": 1.0,
  "F": 0,
};

/**
 * Convert a letter grade ("A-", "b+") or grade points (3.5 or "3.5")
 * to a number from 0 to 4.0. Returns null if the grade is not valid.
 */
export function parseGrade(grade) {
  if (typeof grade === "number") {
    return Number.isFinite(grade) && grade >= 0 && grade <= 4 ? grade : null;
  }
  if (typeof grade !== "string") return null;

  const value = grade.trim().toUpperCase();
  if (Object.hasOwn(GRADE_POINTS, value)) return GRADE_POINTS[value];
  if (/^\d+(\.\d+)?$/.test(value)) {
    const number = Number(value);
    return number >= 0 && number <= 4 ? number : null;
  }
  return null;
}
