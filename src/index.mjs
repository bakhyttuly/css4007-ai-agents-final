import { runAgent } from "./agent.mjs";
import { createLogger } from "./log.mjs";

// All words after the script name form the question, so quotes are not required.
const question = process.argv.slice(2).join(" ") || "Hi! What can you do?";

// Every tool call is saved to logs/tool-calls.jsonl (one JSON object per line).
const logger = createLogger({ file: "logs/tool-calls.jsonl" });

// Also print every tool call to stderr, so we can see what the LLM chose.
const onToolCall = (call, result) => {
  console.error(`[tool] ${call.name}(${JSON.stringify(call.arguments)}) -> ${JSON.stringify(result)}`);
};

console.log(await runAgent(question, { logger, onToolCall }));
