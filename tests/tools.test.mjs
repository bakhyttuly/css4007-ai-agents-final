import test from "node:test";
import assert from "node:assert/strict";
import { getCourseInfo } from "../src/tools.mjs";

test("get_course_info returns course data for a known id", () => {
  const result = getCourseInfo({ course_id: "AI101" });
  assert.equal(result.ok, true);
  assert.equal(result.course.credits, 5);
  assert.equal(result.course.exam_date, "2026-12-24");
  assert.ok(result.course.instructor);
});

test("get_course_info accepts lowercase ids with spaces", () => {
  assert.equal(getCourseInfo({ course_id: " ai101 " }).course.id, "AI101");
});

test("get_course_info reports an unknown course instead of inventing data", () => {
  const result = getCourseInfo({ course_id: "XYZ999" });
  assert.equal(result.ok, false);
  assert.match(result.error, /XYZ999 was not found/);
  assert.equal(result.course, undefined);
});

test("get_course_info: a missing or broken data file gives a clear error, not a crash", () => {
  const broken = () => {
    throw new Error("ENOENT: no such file C:\\secret\\path\\courses.json");
  };
  const result = getCourseInfo({ course_id: "AI101" }, undefined, broken);
  assert.deepEqual(result, { ok: false, error: "Course data is not available right now" });
  assert.doesNotMatch(result.error, /secret|ENOENT/);
});

test("get_course_info: course data that is not a list gives a clear error", () => {
  const result = getCourseInfo({ course_id: "AI101" }, { oops: true });
  assert.equal(result.ok, false);
  assert.match(result.error, /not available/);
});
