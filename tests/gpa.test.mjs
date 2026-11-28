import test from "node:test";
import assert from "node:assert/strict";
import { calculateGpa } from "../src/tools.mjs";
import { parseGrade } from "../src/grades.mjs";

test("calculate_gpa computes the credit-weighted GPA from letter grades", () => {
  const result = calculateGpa({
    grades: [
      { grade: "A", credits: 5 },
      { grade: "B", credits: 6 },
      { grade: "A-", credits: 3 },
    ],
  });
  // (4.0*5 + 3.0*6 + 3.67*3) / 14 = 3.5007
  assert.equal(result.ok, true);
  assert.equal(result.gpa, 3.5);
  assert.equal(result.total_credits, 14);
  assert.equal(result.courses_counted, 3);
});

test("calculate_gpa accepts numeric grade points", () => {
  const result = calculateGpa({ grades: [{ grade: 4, credits: 2 }, { grade: "2.0", credits: 2 }] });
  assert.equal(result.gpa, 3);
});

test("credits are weights: a bigger course counts more", () => {
  const result = calculateGpa({ grades: [{ grade: "A", credits: 1 }, { grade: "F", credits: 3 }] });
  assert.equal(result.gpa, 1);
});

test("parseGrade maps letters and numbers, and rejects bad values", () => {
  assert.equal(parseGrade("a-"), 3.67);
  assert.equal(parseGrade("F"), 0);
  assert.equal(parseGrade(3.5), 3.5);
  assert.equal(parseGrade("4.5"), null);
  assert.equal(parseGrade("Z"), null);
  assert.equal(parseGrade("constructor"), null);
  assert.equal(parseGrade(undefined), null);
});
