# Semester Week 12 Progress Report

## Completed Work

I did this week late, on 28 November 2026 (semester week 13).

I made a file with mock courses, `data/courses.json` (5 courses). I wrote two functions in `src/tools.mjs`: `getCourseInfo` gives information about a course by its id, and `calculateGpa` calculates GPA from grades and credits. I wrote `src/grades.mjs` with the grade table (A = 4.0, B = 3.0 and so on). I wrote `src/validate.mjs` to check the arguments before a tool runs. I added 17 tests and a demo script, `scripts/demo-tools.mjs`.

## Important Commits

- Commit hash: (add after committing)
- Description: Add mock course data, core tool functions, validation, tests and demo
- Link: https://github.com/bakhyttuly/css4007-ai-agents-final/commit/(add after committing)

## Current Functionality

Both functions work and the tests pass. `npm test` runs 27 tests (17 are mine, 10 are from the starter). For a known course the function returns title, credits, exam date and instructor. For an unknown course it returns an error, it does not make up data. For grades A (5 credits), B (6 credits) and A- (3 credits) the GPA is 3.5. Bad arguments are rejected with a clear message, for example a wrong course id, an empty grade list, a grade like "Z" or credits less than 1. You can see all this with `node scripts/demo-tools.mjs`. The LLM does not use the tools yet. That is week 13.

## Problems Encountered

In the proposal the grades are numbers from 0 to 4.0, but in my example request the grades are letters (A, B, A-). If the LLM changes the letters to numbers by itself, it can make mistakes. I also understood that the arguments will come from the LLM, so I cannot trust them.

## Solutions

`calculateGpa` accepts both letters and numbers from 0 to 4.0. The letters are changed to numbers with a fixed table, so the result is always exact. I made validation a separate function, `validateArgs`. It returns `ok` or an error message, so the agent can check the arguments first and send the error back to the LLM. Checking the LLM output (valid JSON in the tool call, not empty answer) moves to week 13, because I need the agent and real model answers for it.

## What I Learned

The LLM can send wrong arguments, so I must check them before the tool runs. A tool should return an error object and not crash, so the LLM can explain the problem to the user. If the data does not exist, the tool must say "not found" and not guess.

## Next Week

Connect the two tools to the Gemini API (function calling) and let the LLM choose the tool. Validate the arguments, run the tool, send the result back to the LLM and save every tool call in a log. Add tests with a fake LLM.
