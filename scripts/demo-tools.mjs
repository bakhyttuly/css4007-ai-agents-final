// Demo of the core tools WITHOUT the LLM. No API key or network needed.
// Run: node scripts/demo-tools.mjs
//
// For every example it does what the agent will do in week 13:
// 1) validate the arguments, 2) run the tool only if they are valid.
import { getCourseInfo, calculateGpa } from "../src/tools.mjs";
import { validateArgs } from "../src/validate.mjs";

const TOOLS = {
  get_course_info: getCourseInfo,
  calculate_gpa: calculateGpa,
};

const examples = [
  ["get_course_info", { course_id: "AI101" }],
  ["get_course_info", { course_id: " cs201 " }],
  ["get_course_info", { course_id: "XYZ999" }], // valid id, but no such course
  ["get_course_info", { course_id: "A1" }], // invalid id format
  [
    "calculate_gpa",
    {
      grades: [
        { grade: "A", credits: 5 },
        { grade: "B", credits: 6 },
        { grade: "A-", credits: 3 },
      ],
    },
  ],
  ["calculate_gpa", { grades: [{ grade: "Z", credits: 3 }] }], // invalid grade
];

for (const [tool, args] of examples) {
  console.log(`\n${tool}(${JSON.stringify(args)})`);
  const check = validateArgs(tool, args);
  if (!check.ok) {
    console.log(`  REJECTED by validation: ${check.error}`);
    continue;
  }
  console.log(`  result: ${JSON.stringify(TOOLS[tool](args))}`);
}
