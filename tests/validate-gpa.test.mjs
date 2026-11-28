import test from "node:test";
import assert from "node:assert/strict";
import { validateArgs } from "../src/validate.mjs";

test("validation accepts a correct list of grades", () => {
  const grades = [
    { grade: "A", credits: 5 },
    { grade: "B+", credits: 3 },
    { grade: 3.5, credits: 4 },
  ];
  assert.deepEqual(validateArgs("calculate_gpa", { grades }), { ok: true });
});

test("validation rejects a missing, empty or non-list grades value", () => {
  assert.equal(validateArgs("calculate_gpa", {}).ok, false);
  assert.equal(validateArgs("calculate_gpa", { grades: [] }).ok, false);
  assert.equal(validateArgs("calculate_gpa", { grades: "A" }).ok, false);
});

test("validation rejects invalid grade values", () => {
  for (const grade of ["Z", 5, -1, "4.5", "constructor", null, undefined]) {
    const result = validateArgs("calculate_gpa", { grades: [{ grade, credits: 3 }] });
    assert.equal(result.ok, false, `grade ${JSON.stringify(grade)}`);
    assert.match(result.error, /grades\[0\]\.grade/);
  }
});

test("validation rejects invalid credits", () => {
  for (const credits of [0, -2, "5", 31, NaN, null, undefined]) {
    const result = validateArgs("calculate_gpa", { grades: [{ grade: "A", credits }] });
    assert.equal(result.ok, false, `credits ${String(credits)}`);
    assert.match(result.error, /grades\[0\]\.credits/);
  }
});

test("validation rejects items that are not objects and points at the bad item", () => {
  assert.equal(validateArgs("calculate_gpa", { grades: ["A"] }).ok, false);
  const result = validateArgs("calculate_gpa", { grades: [{ grade: "A", credits: 3 }, { grade: "Q", credits: 3 }] });
  assert.match(result.error, /grades\[1\]/);
});
