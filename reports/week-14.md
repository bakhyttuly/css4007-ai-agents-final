# Semester Week 14 Progress Report

## Completed Work

I finished the tool-calling workflow and the tool error handling. I added a log of tool calls (`src/log.mjs`): every call is saved with the time, tool, arguments, result and error in `logs/tool-calls.jsonl`. I added a check of the LLM output (`src/validate-output.mjs`): a tool call needs a name and arguments, and a final answer must not be empty. I added a retry in `src/llm.mjs`: after a network error, a timeout, or the status 429, 500, 502, 503 or 504 the request is tried again up to 2 times. I wrote `tests/agent-workflow.test.mjs` (the agent loop with a fake LLM) and `scripts/demo-agent.mjs` (six questions with the real Gemini API). I added 29 tests.

## Important Commits

- Commit hash: 5b318f0
- Description: Add tool call log written to a JSON Lines file
- Link: https://github.com/bakhyttuly/css4007-ai-agents-final/commit/5b318f0

- Commit hash: 05a8ea0
- Description: Check the LLM output before using it
- Link: https://github.com/bakhyttuly/css4007-ai-agents-final/commit/05a8ea0

- Commit hash: 1d91f27
- Description: Retry the Gemini request after temporary errors
- Link: https://github.com/bakhyttuly/css4007-ai-agents-final/commit/1d91f27

- Commit hash: 127466e
- Description: Add end-to-end agent demo and workflow tests
- Link: https://github.com/bakhyttuly/css4007-ai-agents-final/commit/127466e

## Current Functionality

The workflow is complete: question -> LLM -> tool choice -> argument validation -> tool run -> result back to the LLM -> answer, and every tool call is logged. `npm test` runs 86 tests (76 are mine, 10 are from the starter) with a fake LLM and a fake `fetch`, and all pass. I ran the demo with the real Gemini API. For AI101 the LLM calls `get_course_info` (5 credits, exam on 24 December 2026). For my grades the LLM calls `calculate_gpa` (3.5). For XYZ999 the tool returns "not found" and the answer says the information is not available. For "credits of AI101 and CS201 together, and my GPA with A and B" the LLM makes 3 tool calls in a row and answers 11 credits and GPA 3.45. For "Hi, what can you do?" no tool is called. Errors are handled: wrong arguments go back to the LLM as an error, a tool error becomes an error result, a wrong LLM answer gives a clear message, and an API failure gives a clear message.

## Problems Encountered

During the demo the Gemini API returned 429 (quota exceeded). My 2 retries were not enough, so the agent showed its error message, and the API text in it is cut in the middle of a word. Also, for "Tell me about course A1" the LLM did not call the tool (it asked for a valid id, or the API returned 429), so the real API run does not show the validation rejecting a wrong id.

## Solutions

The agent did not crash on the 429: it showed a clear message, as planned. I renamed the A1 demo scenario so that it does not promise more than the real API shows. The rejection of a wrong id is covered by tests with the fake LLM, including a test where the LLM sees the validation error, fixes the id and gets the result.

## What I Learned

A real API can fail in ways I did not plan, and the real run shows how the model acts (for example, it can ask the user instead of calling the tool). A fake LLM gives exact tests, and the real API gives the real behavior, so I need both. A log with one JSON line per tool call is simple and easy to read. Checking the LLM output before using it turns a strange answer into a clear message.

## Next Week

Reliability (week 15): improve the retry for 429 (longer pause) and cut the API error message at a word boundary, add tests for strange input and several failures in a row, and improve the validation. Write the week 15 report.
