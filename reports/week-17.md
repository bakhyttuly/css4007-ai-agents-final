# Semester Week 17 Progress Report

## Completed Work

Week 17 is the final submission. I wrote the final report (`reports/final-report.md`): fork URL and final commit hash, the demonstrated level and how each C-level requirement is met, setup and execution, the architecture and the main decisions, the evaluation results and limitations, tool selection evidence from real Gemini calls, and the AI assistance disclosure. I updated the README status to week 17.

In a final check of the project I tried the tools with names and inputs that the evaluation did not use. Two problems were fixed:

1. **Instructor search.** `find_courses` with `"Dr. Omarova"`, `"Prof. Sadykov"`, `"Ms Temirova"` or `"Kassym Yerlan"` returned no courses, because it looked for the whole text in the name. Now titles are left out and every word must be in the name, in any order. A search with only a title ("Dr.") finds nobody instead of all courses. 2 tests were added (119 -> 121).
2. **Question without quotes.** `node src/index.mjs Which exams are in January 2027` used only the first word. Now all words after the script name form the question.

## Important Commits

- Commit hash: FINAL_HASH
- Description: Fix instructor search, accept questions without quotes, write final report and week 17 report
- Link: https://github.com/bakhyttuly/css4007-ai-agents-final/commit/FINAL_HASH

## Current Functionality

The final version is the same agent as in week 16: three tools (`get_course_info`, `find_courses`, `calculate_gpa`) chosen by Gemini, validated arguments, tool results sent back to the LLM, a log of every tool call, retry of temporary API errors and clear messages for every failure. `npm test` runs 121 tests (111 are mine, 10 are from the starter) and all pass. The instructor search now also finds names with a title or in another order. The last evaluation with the real Gemini API passed 27 of 27 questions.

## Problems Encountered

The final window has only two days and the defense is on 21 December at 13:00, so the final report had to be ready before it. The final commit hash can only be known after the last commit. The free Gemini tier allows 15 requests per minute, so the demonstration must not send many questions at once. The final check found that the instructor search failed for names with a title ("Prof. Sadykov"): the LLM could then tell the user that a teacher has no courses, which is wrong. The evaluation did not show it, because there the LLM sent "Madina Omarova".

## Solutions

I changed the instructor search to compare words without titles and added tests for the names that failed. I prepared the final report in advance and committed it on 21 December before the defense, then added the final commit hash. For the demonstration I ask the questions one at a time with `src/index.mjs`, and I do not run the evaluation before the defense, so the quota is free for the demo.

## What I Learned

An evaluation only checks the questions in it: the instructor search passed all evaluation questions and still failed for "Prof. Sadykov". Trying other inputs directly on the tool found it. A final report must point to evidence in the repository: the tool selection evidence comes from saved real API runs, not from memory. Being able to explain the architecture (question -> LLM -> tool call -> validation -> tool -> result -> answer) and what happens on each failure is as important as the working code.

## Next Week

This is the last week. After the defense I submit the fork URL and the final commit hash.
