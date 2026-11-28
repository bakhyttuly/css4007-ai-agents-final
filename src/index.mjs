import { runAgent } from "./agent.mjs";

const question = process.argv[2] ?? "Hi! What can you do?";

// Print every tool call to stderr, so we can see what the LLM chose.
const onToolCall = (call, result) => {
  console.error(`[tool] ${call.name}(${JSON.stringify(call.arguments)}) -> ${JSON.stringify(result)}`);
};

console.log(await runAgent(question, { onToolCall }));
