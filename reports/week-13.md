# Semester Week 13 Progress Report

## Completed Work

I started this week on 28 November 2026, after I finished week 12.

I connected the two tools to the Gemini API. `src/tool-declarations.mjs` describes the tools for the LLM. `src/model-client.mjs` sends the conversation and the tool descriptions to Gemini and reads the answer (text or a tool call). `src/execute.mjs` takes a tool call from the LLM, validates the arguments and runs the tool. `src/agent.mjs` is the agent loop: the LLM chooses a tool, my code runs it, the result goes back to the LLM, and the LLM writes the final answer. I changed `src/index.mjs` to run the agent. I also changed `src/llm.mjs` so the request code can be used by both `ask` and the agent. Before writing the agent I made a small script, `scripts/probe-gemini-tools.mjs`, to see what Gemini returns for a tool call. I added 30 tests.

## Important Commits

- Commit hash: (add after committing)
- Description: Add Gemini adapter with function calling and tool declarations
- Link: https://github.com/bakhyttuly/css4007-ai-agents-final/commit/(add after committing)

- Commit hash: (add after committing)
- Description: Add tool execution and agent loop with tests
- Link: https://github.com/bakhyttuly/css4007-ai-agents-final/commit/(add after committing)

## Current Functionality

`node --env-file=.env src/index.mjs "question"` runs the agent with the real Gemini API. I tested the four examples from the proposal. For "How many credits is AI101 and when is its exam?" the LLM calls `get_course_info` and answers 5 credits and exam on 24 December 2026. For my grades A (5), B (6), A- (3) the LLM calls `calculate_gpa` and the answer is 3.5. For "Tell me about course XYZ999" the tool returns "not found" and the LLM says the information is not available. For "Hi, what can you do?" no tool is called. Every tool call is printed in the console. `npm test` runs 57 tests (47 are mine, 10 are from the starter) with a fake LLM, and all pass. The agent stops after 5 steps, and it shows a clear message if the LLM fails. There is no log file yet, and I did not test many different questions with the real API.

## Problems Encountered

I did not know what Gemini returns when it wants to call a tool. Also, the Gemini answer has an `id` for the call and a `thoughtSignature`, and the API needs them back when I send the tool result.

## Solutions

I sent one request first (`scripts/probe-gemini-tools.mjs`) and looked at the real answer before I wrote the agent. The adapter keeps the whole model answer and sends it back unchanged, and it sends the tool result with the same `id`. I put a real Gemini answer in the tests.

## What I Learned

The LLM does not run the tool. It only returns the tool name and the arguments. My code validates them, runs the tool and sends the result back, and then the LLM writes the answer. The agent is a loop that repeats until the LLM answers with text, and it needs a step limit. A fake LLM in the tests lets me test the agent without a key and without internet. The tool gives the exact result, but how the answer sounds depends on the LLM.

## Next Week

Save every tool call to a log file. Handle errors better: retry when the API has a temporary error, and check the LLM output (valid JSON in the tool call, not empty answer). Add more tests and update the README.
