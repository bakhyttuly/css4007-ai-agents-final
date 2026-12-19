// Week 16 evaluation: runs every question of data/eval-cases.json through the
// agent with the REAL Gemini API and checks the tool calls and the answer.
//
// Run:  node --env-file=.env scripts/evaluate.mjs --name=run-1
// Options:
//   --name=run-1      results go to reports/eval-runs/run-1.json and run-1.md
//   --only=E01,E05    run only these cases
//   --interval=5000   at least this many ms between two API requests (free tier: 15 per minute)
//   --resume          keep the finished cases of an earlier run with the same name,
//                     run only the missing ones and the ones with an API error
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { runAgent, MAX_QUESTION_LENGTH } from "../src/agent.mjs";
import { complete } from "../src/model-client.mjs";
import { createLogger } from "../src/log.mjs";
import { checkCase, isApiError, createThrottledClient, cell, describeExpected } from "./eval-lib.mjs";

const options = Object.fromEntries(
  process.argv.slice(2).map((arg) => {
    const [key, value = "true"] = arg.replace(/^--/, "").split("=");
    return [key, value];
  }),
);
const name = options.name ?? "run";
const interval = Number(options.interval ?? 5000);
const only = options.only ? options.only.split(",") : null;

const { cases } = JSON.parse(readFileSync(new URL("../data/eval-cases.json", import.meta.url), "utf8"));
const outDir = "reports/eval-runs";
const jsonFile = `${outDir}/${name}.json`;
const mdFile = `${outDir}/${name}.md`;
mkdirSync(outDir, { recursive: true });

const model = process.env.GEMINI_MODEL ?? "gemini-3.5-flash-lite";
let results = {};
if (options.resume && existsSync(jsonFile)) {
  results = JSON.parse(readFileSync(jsonFile, "utf8")).results;
}

const client = createThrottledClient({ complete }, interval);
const logger = createLogger({ file: "logs/tool-calls.jsonl" });

// A question just over the limit, to check that it is refused before the LLM.
const LONG_QUESTION = "Tell me about AI101. ".repeat(Math.ceil((MAX_QUESTION_LENGTH + 100) / 20));

for (const testCase of cases) {
  if (only && !only.includes(testCase.id)) continue;
  const old = results[testCase.id];
  if (old && old.status !== "api-error") continue;

  const question = testCase.question === "LONG_QUESTION" ? LONG_QUESTION : testCase.question;
  const before = logger.entries.length;
  const started = Date.now();
  const answer = await runAgent(question, { client, logger });
  const calls = logger.entries.slice(before).map((entry) => ({
    tool: entry.tool,
    arguments: entry.arguments,
    result: entry.result,
  }));

  const { pass, problems } = checkCase(testCase, { answer, calls });
  const status = isApiError(answer) ? "api-error" : pass ? "pass" : "fail";
  results[testCase.id] = { status, problems, answer, calls, seconds: (Date.now() - started) / 1000 };
  console.log(`${testCase.id} ${status.toUpperCase()}${problems.length ? " - " + problems.join("; ") : ""}`);

  // Save after every case, so a stopped run can go on with --resume.
  writeFileSync(jsonFile, JSON.stringify({ name, model, date: new Date().toISOString(), results }, null, 2) + "\n");
}

// Markdown table in the columns of templates/evaluation-report.md.
const rows = cases
  .filter((testCase) => results[testCase.id])
  .map((testCase) => {
    const r = results[testCase.id];
    const tools = r.calls.length
      ? r.calls.map((c) => `${c.tool}(${JSON.stringify(c.arguments)})`).join(", ")
      : "no tool";
    const input = testCase.question === "LONG_QUESTION" ? `(${LONG_QUESTION.length} characters)` : testCase.question;
    return `| ${testCase.id} | ${cell(testCase.requirement)} | ${cell(input)} | ${cell(describeExpected(testCase))} | ${cell(r.answer)} | ${r.status.toUpperCase()} | ${cell(tools)} |`;
  });

const counts = { pass: 0, fail: 0, "api-error": 0 };
for (const r of Object.values(results)) counts[r.status]++;

const failures = cases
  .filter((testCase) => results[testCase.id] && results[testCase.id].status !== "pass")
  .map((testCase) => `- ${testCase.id} (${results[testCase.id].status}): ${results[testCase.id].problems.join("; ") || "API error"}`);

const markdown = [
  `# Evaluation run: ${name}`,
  "",
  `Model: \`${model}\`. Date: ${new Date().toISOString().slice(0, 10)}. Command: \`node --env-file=.env scripts/evaluate.mjs --name=${name}\`.`,
  "",
  `Result: **${counts.pass} pass, ${counts.fail} fail, ${counts["api-error"]} API error** (of ${Object.keys(results).length} cases).`,
  "",
  "| ID | Requirement | Input | Expected | Actual | Pass/Fail | Evidence (tool calls) |",
  "|---|---|---|---|---|---|---|",
  ...rows,
  "",
  "## Cases that did not pass",
  "",
  ...(failures.length ? failures : ["None."]),
  "",
].join("\n");
writeFileSync(mdFile, markdown);

console.log(`\n${counts.pass} pass, ${counts.fail} fail, ${counts["api-error"]} API error. Saved ${mdFile} and ${jsonFile}`);
