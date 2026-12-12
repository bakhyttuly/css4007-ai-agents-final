# Semester Week 15 Progress Report

## Completed Work

This week I worked on reliability. I started on 6 December 2026, at the end of week 14, and finished on 12 December. All levels need failure handling, better validation and more tests, so I did the following.

1. **Rate limit (429).** The Gemini API returned 429 during the week 14 demo. In `src/llm.mjs` the pause before a new try is now 5 times longer after a 429 (5 s, then 10 s) than after a server error. A long API error message is cut at a word boundary (`shortenDetail`), so it does not end in the middle of a word.
2. **User input.** The agent refuses a question longer than 2000 characters before it calls the LLM. Empty text, spaces only and values that are not strings were already refused. I added tests for these cases and for odd text (emoji, HTML, SQL-like text, "ignore all rules").
3. **Limits in the agent loop.** The agent runs at most 5 tool calls in one step. Each extra call gets an error result, because Gemini wants an answer for every call. If the LLM keeps sending bad arguments, every failure is logged and the loop stops at the step limit.
4. **Broken data.** `get_course_info` returns "Course data is not available right now" if `courses.json` is missing or broken. The message has no file path.
5. **Language.** In a demo run the LLM answered an English question in Hungarian. I made the language rule in the system prompt stricter. After the change the English question gets an English answer and the Russian question gets a Russian answer.

I added 14 tests this week (86 -> 100).

## Important Commits

- Commit hash: 7d8b2c3
- Description: Wait longer after a 429 and shorten long API error messages
- Link: https://github.com/bakhyttuly/css4007-ai-agents-final/commit/7d8b2c3

- Commit hash: 5239282
- Description: Refuse very long questions and test odd input and repeated failures
- Link: https://github.com/bakhyttuly/css4007-ai-agents-final/commit/5239282

- Commit hash: cb3fbf4
- Description: Handle a broken data file and too many tool calls in one step
- Link: https://github.com/bakhyttuly/css4007-ai-agents-final/commit/cb3fbf4

- Commit hash: c9c3ee5
- Description: Make the language rule in the system prompt stricter
- Link: https://github.com/bakhyttuly/css4007-ai-agents-final/commit/c9c3ee5

## Current Functionality

`npm test` runs 100 tests (90 are mine, 10 are from the starter) with a fake LLM and a fake `fetch`, and all pass. The agent now handles these failures with a clear message and no crash: wrong arguments from the LLM, an unknown tool name, a tool that throws, a missing course, a broken data file, an invalid or empty LLM answer, a temporary API error (retry), an API that stays down (also on the second step of the loop), too many tool calls in one step, a very long question, and the step limit. Every tool call, also a failed one, is written to `logs/tool-calls.jsonl`. On 12 December I ran `scripts/demo-agent.mjs` with the real Gemini API and all five normal scenarios worked: AI101 (5 credits, exam on 24 December 2026), GPA 3.5, XYZ999 "not available", AI101 + CS201 with 3 tool calls in a row (11 credits, GPA 3.45), and a question without tools. This time there was no 429.

## Problems Encountered

1. The LLM answered "Tell me about course A1" in Hungarian, although the prompt said to answer in the language of the user.
2. I found two places without a test and without a clear message: a broken data file (the error would show a file path) and an LLM that asks for many tools in one step.
3. I could not make the real API return a 429 on purpose, so the longer pause for 429 is tested only with a fake `fetch`.

## Solutions

1. The prompt now says "same language as the user message ... never switch to another language". I ran the English and the Russian question again and both answers were in the right language. A test checks that the prompt has this rule. The LLM can still make a mistake, because a prompt is not a guarantee.
2. I added the clear error for a broken data file and the limit of 5 tool calls per step, each with tests.
3. The tests count the real pauses (10 ms after a 503, 50 ms after a 429) with a fake timer. The real 429 stays a known limit of the free Gemini quota.

## What I Learned

Reliability is mostly about the cases I do not see at first: the demo with the real API showed a wrong language and a rate limit that the fake LLM could never show. Every limit needs a clear message for the user and a log entry, not only a stop. A prompt rule helps, but only tests with a fake LLM give an exact result, so I need both kinds of checks. Giving an error result for each extra tool call keeps the conversation valid for the API.

## Next Week

Week 16 (evaluation): make a table of 20-30 questions with the expected answer, run them with the real Gemini API, record the results, analyze the failures and improve the agent. Update the documentation and write the week 16 report.
