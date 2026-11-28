import test from "node:test";
import assert from "node:assert/strict";
import { validateArgs } from "../src/validate.mjs";

test("validation accepts a correct course id", () => {
  assert.deepEqual(validateArgs("get_course_info", { course_id: "AI101" }), { ok: true });
  assert.equal(validateArgs("get_course_info", { course_id: " math150 " }).ok, true);
});

test("validation rejects malformed course ids", () => {
  for (const bad of ["A1", "123", "AI-101", "AI1012", "", "AI 101", 101, null]) {
    const result = validateArgs("get_course_info", { course_id: bad });
    assert.equal(result.ok, false, `id ${JSON.stringify(bad)}`);
    assert.ok(result.error);
  }
});

test("validation rejects a missing course_id", () => {
  assert.equal(validateArgs("get_course_info", {}).ok, false);
});

test("validation rejects arguments that are not an object", () => {
  for (const bad of ["AI101", null, undefined, 5, ["AI101"]]) {
    assert.equal(validateArgs("get_course_info", bad).ok, false);
  }
});

test("validation rejects unknown tool names", () => {
  assert.equal(validateArgs("delete_everything", {}).ok, false);
  assert.equal(validateArgs("toString", {}).ok, false);
  assert.equal(validateArgs(undefined, {}).ok, false);
});
