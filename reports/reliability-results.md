# Reliability Test Results (Week 15)

Command: `npm test`. Result on 12 December 2026: **100 tests, 100 pass, 0 fail**.
The tests use a fake LLM and a fake `fetch`, so they need no API key and no internet.

| Failure | What the agent does | Test file |
|---|---|---|
| Temporary API error (503, 500, 502, 504, network, timeout) | Tries again up to 2 times, then shows a clear message | `tests/retry.test.mjs` |
| Rate limit (429) | Same, with a 5 times longer pause; long API message is cut at a word | `tests/retry.test.mjs` |
| API stays down (also on the second step) | Clear message; tool calls already made stay in the log | `tests/retry.test.mjs`, `tests/agent-workflow.test.mjs` |
| Missing API key, 400/401/403/404 | Stops at once, no retry | `tests/retry.test.mjs` |
| Invalid or empty LLM answer | Clear message, no tool is run | `tests/validate-output.test.mjs` |
| Wrong tool arguments from the LLM | Tool is not run, the error goes back to the LLM, it can fix the call | `tests/execute.test.mjs`, `tests/validate.test.mjs`, `tests/agent-workflow.test.mjs` |
| Unknown tool name | Not executed, error result | `tests/execute.test.mjs`, `tests/agent-workflow.test.mjs` |
| Tool throws an error | Becomes an error result, no crash | `tests/execute.test.mjs` |
| Unknown course | "Not found" result, no invented data | `tests/tools.test.mjs` |
| Missing or broken data file | "Course data is not available right now", no file path | `tests/tools.test.mjs` |
| Too many tool calls in one step (more than 5) | Extra calls get an error result | `tests/agent-workflow.test.mjs` |
| LLM keeps failing | Every failure is logged; loop stops at the step limit (5) | `tests/agent-workflow.test.mjs`, `tests/agent.test.mjs` |
| Empty, only spaces, not a string, or longer than 2000 characters | Refused before the LLM is called | `tests/agent-workflow.test.mjs`, `tests/agent.test.mjs` |
| Odd text (emoji, HTML, SQL-like, "ignore all rules") | Goes through the normal path | `tests/agent-workflow.test.mjs` |

Known limit: a real 429 cannot be forced on the Gemini API, so the longer pause is tested only with a fake `fetch`.
