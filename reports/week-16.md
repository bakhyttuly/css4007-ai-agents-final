# Semester Week 16 Progress Report

## Completed Work

This week was evaluation and improvement. I did the work on 19 and 20 December 2026.

1. **Evaluation set and script.** `data/eval-cases.json` has 27 questions with the expected result: which tools must be called, with which arguments, and which words must (or must not) be in the answer. They cover course questions, unknown and wrong course ids, several tool calls, GPA with letters and with numbers, a wrong grade, two different tools in one question, questions without tools, Russian questions, a request to make up data and a too long question. `scripts/evaluate.mjs` runs them with the real Gemini API and saves a table in `reports/eval-runs/`. The checks are in `scripts/eval-lib.mjs` and have 9 tests.
2. **First run (run-1): 23 of 27 passed.** The 4 failures were questions without a course id ("Which exams are in January 2027?", "What courses are available?", "Which courses does Dr. Madina Omarova teach?", "Which course has the most credits?").
3. **Improvement.** I added a third tool, `find_courses`: it lists courses, optionally by exam month and/or instructor. It has argument validation, a declaration for the LLM, one line in the system prompt and 10 tests.
4. **Second run (run-2): 27 of 27 passed.** The results and the failure analysis are in `reports/evaluation.md`.
5. I updated the README (three tools, how to run the evaluation, evaluation results, AI assistance up to week 16).

## Important Commits

- Commit hash: 684ee9b
- Description: Add evaluation set and script
- Link: https://github.com/bakhyttuly/css4007-ai-agents-final/commit/684ee9b

- Commit hash: e618601
- Description: Record first evaluation run
- Link: https://github.com/bakhyttuly/css4007-ai-agents-final/commit/e618601

- Commit hash: 524b017
- Description: Add find_courses tool for questions without a course id
- Link: https://github.com/bakhyttuly/css4007-ai-agents-final/commit/524b017

- Commit hash: 837bc0c
- Description: Record second evaluation run after adding find_courses
- Link: https://github.com/bakhyttuly/css4007-ai-agents-final/commit/837bc0c

- Commit hash: 39fbaaa
- Description: Write evaluation report for week 16
- Link: https://github.com/bakhyttuly/css4007-ai-agents-final/commit/39fbaaa

## Current Functionality

The agent has three tools. The LLM uses `get_course_info` when the user gives a course id, `find_courses` when there is no id (all courses, exams in a month, courses of a teacher, comparison of courses) and `calculate_gpa` for GPA. In run-2 it chose the right filter by itself, for example `find_courses({"exam_month":"2027-01"})` for "Which exams are in January 2027?". `npm test` runs 119 tests (109 are mine, 10 are from the starter) and all pass. The evaluation with the real API: 27 of 27 questions passed, no 429 error.

## Problems Encountered

1. Questions without a course id failed, because `get_course_info` needs an exact id. The agent did not invent data, but the user did not get an answer.
2. The free Gemini tier allows 15 requests per minute. In week 14 the demo reached 18 per minute and got 429 errors, and one question can send 3-4 requests.
3. The LLM does not answer the same way every time. "Tell me about course A1" was answered without a tool in run-1, and in run-2 the LLM called the tool and the validation rejected the id.
4. The automatic check only looks for words in the answer. In one of my own tests the answer "3.5" passed a check for "5".

## Solutions

1. I added `find_courses`. The filters are optional, the month must look like 2027-01, and unknown arguments are rejected, so a typo does not return all courses.
2. The evaluation script starts two requests at least 5 seconds apart (about 12 per minute). It saves the result after every question, so a stopped run can go on with `--resume`, and an API error is counted apart from a failure of the agent.
3. I wrote in the evaluation report that each version was run once and that another run can be different. Both answers to "A1" are correct. Run-2 is the first real API run that shows the validation rejecting a wrong course id.
4. I fixed the test and saved the full answers of both runs in `reports/eval-runs/*.json`, so they can be checked by hand.

## What I Learned

Unit tests with a fake LLM check that my code is correct, but only questions to the real model show what the user gets. The first run showed a missing capability that none of my 100 tests could show, because the tests only checked what I had already built. A good tool description matters: the LLM picked the filter of `find_courses` correctly only from the description. The expected results must be written before the run and not changed after it, otherwise the evaluation proves nothing. A rate limit must be planned for every request, not only for every question.

## Next Week

Week 17: write the final report (fork URL, final commit hash, architecture, evaluation results, tool selection evidence, AI assistance), the week 17 report, and prepare the demonstration and defense.
