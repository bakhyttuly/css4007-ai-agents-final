// End-to-end demo of the agent with the REAL Gemini API.
// Run: node --env-file=.env scripts/demo-agent.mjs
//
// For each question it prints the tool calls (what the LLM chose and what the
// tool returned) and the final answer. Tool calls are also saved to
// logs/tool-calls.jsonl.
import { runAgent } from "../src/agent.mjs";
import { createLogger } from "../src/log.mjs";

const scenarios = [
  ["Course question (uses get_course_info)", "How many credits is AI101 and when is its exam?"],
  ["GPA question (uses calculate_gpa)", "My grades: A (5 credits), B (6 credits), A- (3 credits). What is my GPA?"],
  ["Unknown course (data is not available)", "Tell me about course XYZ999"],
  ["Two tools in one question (multi-step workflow)", "How many credits are AI101 and CS201 together, and what is my GPA if I get A in AI101 and B in CS201?"],
  ["Badly written course id (LLM asks the user, or validation rejects it)", "Tell me about course A1"],
  ["No tool needed", "Hi, what can you do?"],
];

const logger = createLogger({ file: "logs/tool-calls.jsonl" });

for (const [title, question] of scenarios) {
  console.log(`\n=== ${title}`);
  console.log(`Question: ${question}`);
  const before = logger.entries.length;

  const answer = await runAgent(question, { logger });

  const calls = logger.entries.slice(before);
  if (calls.length === 0) console.log("Tool calls: none");
  for (const entry of calls) {
    console.log(`Tool call: ${entry.tool}(${JSON.stringify(entry.arguments)})`);
    console.log(`  result: ${JSON.stringify(entry.result)}`);
    if (entry.error) console.log(`  error: ${entry.error}`);
  }
  console.log(`Answer: ${answer}`);
}

console.log(`\nDone. ${logger.entries.length} tool calls saved to logs/tool-calls.jsonl`);
