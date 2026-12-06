# Semester Week 14 Progress Report

## Completed Work

This week I finished the tool-calling workflow and the tool error handling (the C-level goals for week 14). I made four changes.

1. **Tool call log.** `src/log.mjs` has `createLogger`. Every tool call is saved with the time, the tool name, the arguments, the result and the error. The log is kept in memory and also written to `logs/tool-calls.jsonl` (one JSON object per line). `src/index.mjs` and the demo use it. The `logs/` folder is in `.gitignore`.
2. **Check of the LLM output.** `src/validate-output.mjs` checks the answer of the model before the agent uses it: a tool call needs a tool name and arguments (a JSON object or a JSON string), and a final answer must not be empty. If the check fails, the agent shows a clear message and runs no tool.
3. **Retry on temporary API errors.** `src/llm.mjs` tries the request again (up to 2 more times, pause 1 s, then 2 s) after a network error, a timeout, or the status 429, 500, 502, 503, 504. Errors that a new try cannot fix (missing key, 400, 401, 403, 404) stop at once.
4. **Workflow tests and a demo.** `tests/agent-workflow.test.mjs` tests the agent loop with a fake LLM: two tool calls in one step, one good and one bad call together, tools one after another, recovery after a validation error, and the whole path with the real Gemini adapter and a fake `fetch`. `scripts/demo-agent.mjs` sends six questions to the real Gemini API and prints every tool call and the final answer.

The error handling now covers all the cases of the C level: the LLM sends wrong arguments (the validation error goes back to the LLM), the tool does not find the data (the result is `ok: false` and the LLM says the information is not available), the tool throws an error (it becomes an error result), the LLM answer has a wrong shape (clear message), the API has a temporary error (retry), and the API stays down (clear message).

## Important Commits

- Commit hash: 43d1412
- Description: Add tool call log written to a JSON Lines file
- Link: https://github.com/bakhyttuly/css4007-ai-agents-final/commit/43d1412

- Commit hash: de0b6a5
- Description: Check the LLM output before using it
- Link: https://github.com/bakhyttuly/css4007-ai-agents-final/commit/de0b6a5

- Commit hash: f2fb2d8
- Description: Retry the Gemini request after temporary errors
- Link: https://github.com/bakhyttuly/css4007-ai-agents-final/commit/f2fb2d8

- Commit hash: c34d417
- Description: Add end-to-end agent demo and workflow tests
- Link: https://github.com/bakhyttuly/css4007-ai-agents-final/commit/c34d417

## Current Functionality

The workflow is complete: user question -> LLM -> tool choice -> argument validation -> tool run -> result back to the LLM -> final answer, and every tool call goes to the log. `npm test` runs 86 tests (76 are mine, 10 are from the starter) with a fake LLM and a fake `fetch`, and all pass. In week 13 there were 57 tests.

I ran `node --env-file=.env scripts/demo-agent.mjs` with the real Gemini API on 6 December 2026:

| Question | What the LLM did | Answer |
|---|---|---|
| How many credits is AI101 and when is its exam? | `get_course_info("AI101")` | 5 credits, exam on 24 December 2026 |
| My grades: A (5), B (6), A- (3). GPA? | `calculate_gpa(...)` | GPA 3.5 (14 credits) |
| Tell me about course XYZ999 | `get_course_info("XYZ999")` returned "not found" | the information is not available |
| Credits of AI101 and CS201 together, and my GPA with A in AI101 and B in CS201? | 3 tool calls in one question: `get_course_info` twice, then `calculate_gpa` | 11 credits, GPA 3.45 |
| Hi, what can you do? | no tool | the LLM describes its two functions |

The fourth question shows that the LLM can use several tools for one question, and that the numbers in the answer come from the tool results (3.45 = (4.0 x 5 + 3.0 x 6) / 11). The log file had one line for each tool call. A question in Russian ("Расскажи про курс AI101") also works: the LLM calls the tool and answers in Russian.

What is not done yet: I do not have many more tests with the real API than these examples, and the README still has to be updated at the end of the project (week 17).

## Problems Encountered

1. In the demo the question "Tell me about course A1" (a wrong course id) did not reach my validation. The LLM did not call the tool: in the first run it asked the user for a valid id, and in the second run the API returned 429. So the real API run does not prove that validation rejects a wrong id. The validation is proved by the tests with the fake LLM, where the model does call the tool with a wrong id.
2. The Gemini API returned `429` (quota or rate limit) in the middle of the demo, and again when I repeated the question. My two retries were not enough, so the agent showed its error message. The message was correct, but it is long and the API text is cut in the middle of a word.
3. A tool call with a wrong argument must not stop the whole agent, and one bad call must not hide a good call from the same step.

## Solutions

1. I renamed the demo scenario so that it does not promise something the real API does not do ("the LLM asks the user, or validation rejects it"). I kept the validation tests with the fake LLM as the evidence, including a test where the LLM sees the validation error, fixes the arguments and gets the result.
2. I kept the retry as it is (2 retries) and noted the 429 as a known limit of the free quota. I will decide in week 15 if a longer pause for 429 is useful, and I will shorten the API message.
3. `executeToolCall` turns every problem into a result object with `ok: false` and the error text. The agent logs it, sends it back to the LLM and goes on. Tests check this for one good and one bad call in the same step.

## What I Learned

A real API can fail in a way that I do not plan: the 429 appeared by itself, and it was the best test of the error handling. A fake LLM in the tests lets me check the exact behaviour, but only the real API shows how the model really acts, for example that it asks the user about a bad id and does not call the tool. A log in a JSON Lines file is simple and useful: one line per tool call, easy to read and to count. Checking the LLM output before use is cheap, and it means that a strange answer gives a clear message and not a crash.

## Next Week

Week 15 (reliability): add more failure tests (for example a very long or strange user input, a tool result that the LLM ignores, and several failures in a row), improve the validation, and decide about the 429 pause and a shorter API error message. A tool that throws, the step limit and bad arguments already have tests. Write the week 15 report.
