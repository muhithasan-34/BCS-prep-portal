# BCS preparation portal

React (Vite) + Express + MongoDB, MVC structure. See README.md for details.

## Commands
- `npm run dev`: development with live reload
- `npm test`: run after every server change
- `npm run build`: run after every client change

## Code rules
- Put server logic in controllers/services, not in routes.
- All interface text goes in `client/src/locales.js`, in both Bangla and English.
- Server messages go in `server/config/messages.js`.
- Use the CSS variables in `styles.css` for colours. Check light and dark themes.
- Pages must work well on mobile.
- Do not add new packages without asking me.

## Question rules
- Never invent a question and label it as a real BCS question.
- Work out every answer independently. If it is disputed or outdated, leave it out and tell me.
- Keep questions in the language they were set in, with options in the source order.
- Write explanations in our own words.
- For facts that can change, include the month and year.
- Follow the format in `server/seed/papers.js`.

## Safety
- Never send the answer key to the browser before the server has marked the answer.
- Never commit `.env` or passwords, and never delete `.data/`.
- Do not run seed or test scripts against the live database.
- Ask me before pushing or deploying.

## How to talk to me
- Use simple language and keep it short.
- Tell me what you changed and how you tested it.
