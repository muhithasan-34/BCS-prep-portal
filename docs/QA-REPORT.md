# QA report

## Version 2.2

187 more real BCS questions (10th to 20th), 209 from five other job exams, 242 more practice questions.

- **Automated:** 37 tests pass. New: a job exam question always shows its exam and never a BCS number; the English idioms
  topic holds no Bangla idioms (26 had been filed there and were moved to Bangla).
- **Repeats:** every new question was compared with the bank by wording and answer; 21 repeats were removed.
- **Upgrade:** a version 2.1 database with an account and a result was opened with 2.2. Both were still there, and a second
  start changed nothing.
- **By hand in Chromium, 1280 px and 360 px:** past papers, topic pages, job exam labels in Bangla and English.
- **Not tested:** Firefox, Safari, many users at once, this version on Windows or on your Atlas cluster. No subject teacher has
  reviewed the answers.

---

## Version 2.1

1,852 more real exam questions and 140 more practice questions.

- **Automated:** 35 tests pass, among them: every past question has a used-once number, four different options, a key and an
  explanation; the same question never has two different answers in different exams.
- **Upgrade:** a version 2.0 database with an account and a result was opened with 2.1. The account, the result and its
  questions were still there, and a second start changed nothing.
- **By hand in Chromium, 1280 px and 360 px:** list of papers and two papers, in Bangla and the light theme. A 100-question
  paper gets time by its number of questions (88 questions, 53 minutes).
- **Not tested:** Firefox, Safari, many users at once, this version on Windows or on your Atlas cluster. No subject teacher has
  reviewed the answers.

---

## Version 2

**Automated:** 34 tests pass (`npm test`): content rules for all 2,606 questions, both languages complete, past papers, model
test distribution, reports, account changes, and everything from version 1.

**By hand in Chromium, 1280 px and 360 px:** every page in English/dark and Bangla/light, theme and language kept after a
reload, English pages searched for leftover Bangla, 200-question paper with reload and submit, question report from
candidate to admin. No sideways scrolling, no page errors.

**Upgrade:** a version 1 database with an account and a result was opened with version 2; login and result kept.

| Found | Fixed |
| --- | --- |
| Many wrong answers in the source book (for example 44 human chromosomes, a hub joining LAN to WAN) | Every answer worked out again; disputed ones left out |
| 200-question paper redrew itself every second | The timer now updates alone |
| Practice questions with a shared prompt ("Choose the correct sentence") were dropped as duplicates | Compared by prompt and answer |
| "Take timed" was offered for papers with 2 questions | Shown from 50 questions up |

**Not tested:** Firefox and Safari, many users at once, the app on your own Atlas cluster.

---

## Version 1: QA report

Roles follow the brief: role 3 (candidate) reports, role 2 (tester) confirms, role 1 (developer) fixes.

## Bugs found and fixed

| # | Found by | Problem | Fix |
| --- | --- | --- | --- |
| 1 | Tester | One topic had 29 questions instead of 30 | Questions added; a test now enforces 30 per topic |
| 2 | Tester | Three cyclone questions had only 3 options | Rewritten; a test enforces 4 different options |
| 3 | Candidate | In the question bank, a question and its reversed version were neighbours, so one gave away the other | Reversed versions now go to the end of the list; regression test added |
| 4 | Candidate | The লগইন link opened the sign-up form | It now opens the login form |
| 5 | Candidate | The syllabus sheet broke into uneven rows on a phone | Smaller bubbles on narrow screens |
| 6 | Tester | New-question form silently preselected the first topic, so questions could be filed wrongly | A topic must now be chosen |
| 7 | Tester | Double-clicking the daily exam button could occasionally say the exam was already taken | The open paper is now returned; the test was repeated 15 times |
| 8 | Candidate | On Windows the downloaded MongoDB program was blocked and the error was unclear | Clear message, and an online MongoDB database is supported through `.env` |

## Automated tests: 21 pass

Run with `npm test`. They use a real MongoDB and cover: content integrity; registration, login and injection attempts; private and admin-only
routes; right and wrong answers against the stored key; hidden answer key; negative marking; double submit; late answers;
access to another candidate's quiz; one ranked attempt per day; locked future exams; merit order; topic rotation; progress
totals; CSV import errors; Bangladesh midnight.

## Browser checks (Chromium, 1280 px and 360 px)

Sign-up, wrong password, search, practice, quiz, reload during a quiz, clearing an answer, internet lost while answering
and while submitting, time running out on screen and while away, daily exam, merit list, notebook, progress, CSV import,
adding and removing a question, keyboard answering, logout. No page scrolls sideways at 360 px.

## Not tested

- Firefox and Safari. On Windows, installing and building work; the rest is not confirmed there
- The automatic MongoDB download (blocked in the test environment; the same local MongoDB mode was tested with an installed server)
- Many candidates at once
- The factual answers have not been reviewed by subject experts
