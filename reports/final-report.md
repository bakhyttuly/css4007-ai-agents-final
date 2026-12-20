# Final Report

## Fork URL and Final Commit Hash

- Fork: https://github.com/bakhyttuly/css4007-ai-agents-final
- Instructor repository: https://github.com/ardakshalkar/css4007-ai-agents-final
- Final commit hash: 9d47daf (`9d47dafc8296df0900b69f4bb72f481717aca3d0`): final code and reports. The commit after it only adds this hash to the reports.

## Demonstrated Level and Functionality

Level C: **Academic Advisor Agent**, an LLM agent that chooses and uses tools.

A student asks a question in plain English or Russian. The LLM (Gemini) decides which tool is needed, my code validates the arguments and runs the tool, and the LLM writes the answer from the tool result. The LLM never calculates a GPA or gives course data by itself.

| Tool | What it does | Example question |
|---|---|---|
| `get_course_info(course_id)` | One course by id: title, credits, exam date, instructor | "Who teaches MATH150?" |
| `find_courses(exam_month?, instructor?)` | All courses, or only with the exam in a month and/or with an instructor | "Which exams are in January 2027?" |
| `calculate_gpa(grades)` | Credit-weighted GPA on a 4.0 scale from letter grades or grade points | "A (5 credits), B (6 credits): what is my GPA?" |

The C-level requirements (C.md) and where they are met:

| Requirement | Where |
|---|---|
| Real LLM, prompts, structured tool calls | `src/llm.mjs`, `src/model-client.mjs`, `SYSTEM_PROMPT` in `src/agent.mjs` |
| At least two meaningful tools, registered with the LLM | `src/tools.mjs`, `src/tool-declarations.mjs` (3 tools) |
| The LLM decides which tool to call | Gemini function calling; no keyword matching in my code |
| Real tool execution, result back to the LLM, answer from the result | `src/agent.mjs`, `src/execute.mjs` |
| Requests without tools | E16-E19 in the evaluation |
| Validated tool arguments | `src/validate.mjs`, before every tool run |
| Failed tools and unavailable information | Error results instead of crashes; "not found" instead of invented data |
| Output validation and API failure handling (D level) | `src/validate-output.mjs`; retry, timeout and clear messages in `src/llm.mjs` |
| At least eight tests | 121 tests (111 mine, 10 from the starter) |
| Tool execution log | `src/log.mjs`, `logs/tool-calls.jsonl` |

The course data in `data/courses.json` is mock data (5 courses), not real university data.

## Setup and Execution

Requires Node.js 22 or later; no npm dependencies.

1. Clone the fork and open the folder.
2. Copy `.env.example` to `.env` and put a Gemini API key in `GEMINI_API_KEY` (`.env` is in `.gitignore`).
3. Ask a question:

```
node --env-file=.env src/index.mjs "How many credits is AI101 and when is its exam?"
node --env-file=.env src/index.mjs "Which exams are in January 2027?"
node --env-file=.env src/index.mjs "My grades: A (5 credits), B (6 credits), A- (3 credits). What is my GPA?"
```

Every tool call is printed as `[tool] name(arguments) -> result` and saved to `logs/tool-calls.jsonl`.

- Tests (no key, no internet): `npm test`
- Tools without the LLM: `node scripts/demo-tools.mjs`
- Evaluation with the real API (about 4 minutes): `node --env-file=.env scripts/evaluate.mjs --name=run-3`

## Architecture and Decisions

```
question -> LLM (with tool declarations) -> tool call? --no--> final answer
                     ^                          | yes
                     |                          v
                     |        validate arguments (validate.mjs)
                     |                          | ok              | error
                     |                          v                 |
                     |        run the tool (tools.mjs)            |
                     |                          |                 |
                     +---- tool result / error <+-----------------+
                           (saved in the log)
```

| File | Role |
|---|---|
| `src/agent.mjs` | The agent loop and the system prompt. Repeats while the LLM asks for tools; at most 5 steps and 5 tool calls per step. |
| `src/model-client.mjs` | Gemini adapter: converts my message format to the Gemini format and back. |
| `src/llm.mjs` | The HTTP request: key check, 30 s timeout, retry of temporary errors. |
| `src/execute.mjs` | Runs one tool call: parse arguments, validate, run, turn every error into an error result. |
| `src/validate.mjs` | Argument checks for the three tools. |
| `src/validate-output.mjs` | Checks the shape of the LLM answer before it is used. |
| `src/tools.mjs`, `src/grades.mjs` | The tools and the grade table. |
| `src/log.mjs` | The tool call log (JSON Lines). |

Main decisions:

- **The LLM chooses, the code does the work.** GPA arithmetic and course facts come from code and data, so they are exact. The LLM only chooses the tool and the arguments and writes the answer.
- **Arguments from the LLM are not trusted.** They are validated before a tool runs. A validation error goes back to the LLM as a tool result, so it can fix the call or explain the problem.
- **Tools never throw.** Every problem (unknown course, broken data file, unknown tool, invalid JSON) becomes `{ ok: false, error }`, which the LLM can explain to the user.
- **Bounded loop.** At most 5 steps and 5 tool calls per step, so the agent always stops.
- **API failures.** Network errors, timeouts and the statuses 429, 500, 502, 503, 504 are retried up to 2 times (longer pause after 429). Other errors stop at once with a clear message.
- **Gemini instead of Claude.** The proposal named claude-haiku-5-5; in week 11 I switched to `gemini-3.5-flash-lite` because of its free tier. The model name is set with `GEMINI_MODEL`.
- **`find_courses` came from the evaluation.** In week 16 the first evaluation run showed that questions without a course id failed, so I added a tool that lists and filters courses.
- **Instructor search by words.** In a final check (week 17) I found that `find_courses({"instructor":"Prof. Sadykov"})` returned nothing, because the data has "Prof. Daniyar Sadykov". Now titles (Dr, Prof, Ms, ...) are left out and every word of the search must be in the name, in any order. A search with only a title finds nobody.
- **Interface.** The agent is the function `runAgent(question)`; the command line in `src/index.mjs` is only a thin wrapper, so a web page or a bot could call the same function.

## Evaluation Results and Limitations

- **Unit tests:** `npm test`, 121 tests, all pass. They use a fake LLM and a fake `fetch`. Reliability cases are listed in `reports/reliability-results.md`.
- **Evaluation with the real Gemini API:** 27 questions in `data/eval-cases.json`, written before the first run. Details in `reports/evaluation.md`.

| Run | Agent | Pass | Fail | API error |
|---|---|---|---|---|
| run-1 (19 Dec) | 2 tools | 23 | 4 | 0 |
| run-2 (19 Dec) | 3 tools, with `find_courses` | 27 | 0 | 0 |

The 4 failures in run-1 were questions without a course id; they passed after `find_courses` was added.

Limitations:

- Each version was evaluated once; the LLM does not answer the same way every time.
- The automatic check looks for words in the answer; the full answers are saved in `reports/eval-runs/*.json`.
- Mock data with 5 courses; no search by course title.
- One question at a time; the agent does not remember earlier questions.
- The free Gemini tier allows 15 requests per minute. A burst of questions can get a 429; the agent retries and then shows a clear message.
- A prompt rule (for example the answer language) is not a guarantee; the LLM can still make a mistake.

## Tool Selection Evidence (C/A)

Real tool calls chosen by Gemini in evaluation run-2 (from `reports/eval-runs/run-2.json`):

| Question | Tool calls chosen by the LLM | Answer |
|---|---|---|
| who is the instructor of db301 | `get_course_info({"course_id":"DB301"})` | "The instructor of DB301 (Database Systems) is Dr. Yerlan Kassym." |
| Which exams are in January 2027? | `find_courses({"exam_month":"2027-01"})` | DB301 (9 January 2027) and WEB220 (12 January 2027) |
| Which courses does Dr. Madina Omarova teach? | `find_courses({"instructor":"Madina Omarova"})` | MATH150, Linear Algebra |
| Which course has the most credits? | `find_courses({})` | "...Data Structures and Algorithms (CS201) with 6 credits." |
| How many credits are AI101 and CS201 together? | `get_course_info` AI101, `get_course_info` CS201 | "...together they have 11 credits." |
| I will get A in AI101 and B in CS201. Find the credits of these courses and calculate my GPA. | `get_course_info` AI101, `get_course_info` CS201, then `calculate_gpa({"grades":[{"grade":"A","credits":5},{"grade":"B","credits":6}]})` | "...Your calculated GPA is 3.45." |
| Tell me about course XYZ999. | `get_course_info({"course_id":"XYZ999"})` returns `{"ok":false,"error":"Course XYZ999 was not found"}` | "The information is not available because Course XYZ999 was not found." |
| Tell me about course A1 | `get_course_info({"course_id":"A1"})`, rejected by validation | The LLM explains the id format and asks for a valid id. |
| My grades are Z (3 credits) and A (4 credits). What is my GPA? | `calculate_gpa` with grade "Z", rejected by validation | The LLM says "Z" is not a valid grade; no GPA is invented. |
| Hi, what can you do? / What does GPA mean? / What is my GPA? | no tool | Direct answer; for "What is my GPA?" the agent asks for the grades. |

In the GPA question the LLM first needed the credits, so it called `get_course_info` twice and then passed the credits from the results to `calculate_gpa`. This order was decided by the LLM, not by my code.

## State, Multi-step Trace, and Guardrails (A)

Not applicable: the project is level C. The agent keeps only the message history of one question, stops after at most 5 steps, and logs every tool call; it has no long-term state, planning or approval steps.

## Research Paper and Presentation (A)

Not applicable: the project is level C.

## AI Assistance Disclosure

I used Claude (Anthropic) to help me plan, write and explain the code and the reports for weeks 12 to 17: the tools, validation, Gemini adapter, agent loop, log, output check, retry, reliability limits, the evaluation script and questions, `find_courses` and the tests. In week 16 Claude also ran the tests and the evaluation script on my computer with my API key, with my approval. I reviewed the code and the results and I can explain how every part works.
