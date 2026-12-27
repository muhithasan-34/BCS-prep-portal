# বৃত্ত ভরাট: BCS preliminary preparation portal

React + Node.js/Express + MongoDB. One app, one server, MVC structure.

## Run it

1. Install [Node.js](https://nodejs.org) 22 LTS or newer.
2. Open a terminal in this folder and run:

```
npm install
npm start
```

3. Open http://localhost:5000 and create an account. **The first account becomes the admin**, so create yours first.

You do not need to install MongoDB. The first start downloads a local copy (several hundred MB, once) and fills it with
the syllabus and questions. Data is kept in `.data/`; back that folder up, and do not delete it.

To use your own MongoDB or Atlas instead, copy `.env.example` to `.env` and set `MONGODB_URI`.

| Command | What it does |
| --- | --- |
| `npm start` | Builds the interface and runs the app |
| `npm run dev` | Development with live reload at http://localhost:5173 |
| `npm test` | All automated tests, on a temporary database |
| `npm run reset-password -- someone@example.com` | Sets a new password for someone who forgot theirs |
| `npm run seed` | Loads the built-in content without starting the app (stop the app first if it uses the local MongoDB) |

## Updating from an older version

Stop the app (Ctrl+C), then run `npm install` and `npm start` again. The first start adds the new questions to your
database. Accounts, results, bookmarks and questions you edited are kept.
Version 2.1 replaces 180 past questions that had the numbers of another book; old results still show them.

## What a candidate can do

- Read past BCS papers by exam and subject, or take the larger ones against the clock
- Take a full model test: 200 questions in 2 hours (or 100 in 1), in the official mark distribution, 0.5 off per wrong answer
- Study 44 topics, each with guidance and questions; quizzes put real BCS questions first
- Sit a daily exam with a merit list; follow progress, streak, mistakes and bookmarks
- Report a mistake in any question
- Switch light/dark theme and Bangla/English; change name and password; delete the account

An admin also gets: search, add, edit and remove questions; candidates' reports; CSV import.

## About the questions: please read

5,236 questions: **3,197 from real BCS exams**, 209 from other government job exams, 1,830 practice questions. Each shows
its label.

| Exam | Questions here |
| --- | --- |
| 45th / 44th / 43rd / 41st / 40th / 38th | 162 / 172 / 167 / 162 / 152 / 147 of 200 |
| 37th / 36th / 35th / 26th | 170 / 151 / 183 / 180 of 200 |
| 42nd / 39th (special) | 95 / 87 of the 100 general questions; the medical part is not in this syllabus |
| 34th / 33rd / 32nd / 31st / 30th / 29th / 28th | 88 / 95 / 93 / 92 / 88 / 90 / 88 of 100 |
| 27th / 25th / 24th / 23rd / 22nd | 88 / 83 / 83 / 93 / 84 of 100 |
| 46th | 29, the ones our sources print with their options |
| 21st | 66; the source ends at question 81 |
| 10th-18th, 20th | 17 to 24 each: the Bangla section, for some also English literature |
| 19th | 4 |
| Other jobs | Social Services 2006, 2010, 2013, 2016 and Youth Development 2022, 209 in all |

- Missing from the sources: the other subjects of the 10th to 20th, questions 82-100 of the 21st, and questions 10-20 of the
  36th. The 24th is the exam that counted, not the cancelled one.
- Real questions were typed from the scanned question bank, the 10th-45th English literature file, the 47th BCS special issue
  and the governance files. Options keep the order printed there. Numbers for the 43rd follow the book, not the exam sheet;
  the numbers of the 10th to 20th and the 46th are only a running count.
- Another 94 questions were asked in the 46th BCS, but the source prints only the answer. Their wrong options are our own, so
  they are labelled practice and the explanation says so.
- Every answer was worked out again instead of copying the book's key, which had errors. Where a question had a disputed
  answer, outdated facts or needed a picture, it was left out. BPSC does not publish an official key for all papers, so
  **have a subject teacher review the bank before many people rely on it.**
- Explanations were written for this app; they are not the publishers' text.
- Current-affairs questions describe events up to June 2026; those that can change show the month of their facts. Go through
  them again before each exam.

More papers can be added in `server/seed/data/past/<exam number>.txt` (one line per question, format in
`server/seed/papers.js`), other job exams in `server/seed/data/jobs/`, or as CSV from the admin page. Put the exam number in `bcs_no`. `topic` is the slug in the topic's
address (`/topics/physics` is `physics`); all are listed at the end of this file.

## Theme and language

- `client/src/lib/theme.jsx`: ThemeContext, `useTheme()`. Follows the device until the user chooses. Colours are CSS
  variables at the top of `styles.css`.
- `client/src/lib/language.jsx`: LanguageContext, `useLanguage()`. All interface text is in `client/src/locales.js`,
  Bangla and English side by side. Server messages are in `server/config/messages.js`.
- Exam questions stay in the language they were set in.

## Structure

```
server/
  models/        Model: users, subjects, topics, questions, attempts, daily exams, per-question history
  controllers/   Controller: one file per area
  routes/        URL to controller map
  services/      Grading, question selection, daily exam rota, Bangladesh dates
  middleware/    Login, admin check, error handling
  seed/          Built-in content (data/*.txt) and calculated maths questions (generators.js)
  tests/         Automated tests
client/src/      View: React pages and components
```

Built-in content is loaded when it changes. Questions edited or removed in the admin page stay as you left them.

## How marking works

- The answer key never reaches the browser until the server has marked the answer.
- Quiz answers are saved as they are chosen. Closing the page or losing the connection does not lose them.
- The server's clock decides when time is up. Answers sent later are ignored; saved ones are marked.
- Daily exams take 0.5 marks off per wrong answer. In quizzes this is optional. Time is 36 seconds per question.

## Putting it online

The interface runs on Vercel, the API on Railway, the data in MongoDB Atlas. Vercel passes `/api` on to Railway, so the
browser sees one address and login cookies work without extra settings.

1. **Atlas**: Network Access must allow `0.0.0.0/0`, because Railway's address changes. Use a long database password.
2. **Railway**: new project from this repository. Settings: build command `echo API only`, start command `npm run serve`,
   healthcheck path `/api/health`. Variables: `NODE_ENV=production`, `BEHIND_VERCEL=1`, `MONGODB_URI`, and `JWT_SECRET`
   (long and random). Then generate a public domain.
3. **`vercel.json`**: put the Railway domain in the first rewrite and push.
4. **Vercel**: import this repository. All settings come from `vercel.json`; no variables are needed.

**The first account in an empty database becomes the admin**, so register before sharing the address. A local copy with the
same `MONGODB_URI` uses the live data. Password reset by email is not built, because it needs a mail service; use
`npm run reset-password`. `/api/health` answers uptime checks.

To run everything on one server instead, set the same variables without `BEHIND_VERCEL`, run `npm start` and serve it over
HTTPS behind a reverse proxy.

## Troubleshooting

- **Could not prepare the database** on the first start: the MongoDB download was blocked or interrupted. Run `npm start`
  again, or install MongoDB Community Server and set `MONGODB_URI=mongodb://127.0.0.1:27017/bcs_prep` in `.env`.
- **Windows did not allow the downloaded MongoDB program to run** (or `spawn UNKNOWN`): Windows security blocks the
  unsigned local copy. Use a free MongoDB Atlas database: put its connection string after `MONGODB_URI=` in `.env`.
- **Port 5000 is in use**: set `PORT=5050` in `.env`.
- Stop the app with Ctrl+C, so the database closes cleanly.

## Topic slugs

- বাংলা ভাষা ও সাহিত্য: `synonyms-antonyms`, `sandhi-samas`, `sounds-words`, `usage-terminology`, `ancient-medieval`, `modern-literature`
- English Language and Literature: `parts-of-speech`, `idioms-phrases`, `vocabulary`, `grammar-corrections`, `writers-works`, `ages-quotations`
- বাংলাদেশ বিষয়াবলি: `history-ancient-1947`, `language-liberation`, `constitution`, `government-politics`, `economy-agriculture`, `people-culture`
- আন্তর্জাতিক বিষয়াবলি: `organizations`, `world-history`, `security-geopolitics`, `environment-diplomacy`
- ভূগোল, পরিবেশ ও দুর্যোগ ব্যবস্থাপনা: `bangladesh-geography`, `physical-geography`, `environment-disaster`
- সাধারণ বিজ্ঞান: `physics`, `chemistry`, `biology`, `modern-science`
- কম্পিউটার ও তথ্যপ্রযুক্তি: `hardware`, `number-systems`, `software-database`, `network-internet`
- গাণিতিক যুক্তি: `arithmetic`, `algebra`, `series-progressions`, `geometry`, `sets-probability`
- মানসিক দক্ষতা: `verbal-reasoning`, `number-series`, `problem-solving`, `coding-spatial`
- নৈতিকতা, মূল্যবোধ ও সুশাসন: `values-ethics`, `good-governance`
