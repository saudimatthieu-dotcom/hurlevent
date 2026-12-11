# Librairie Hurlevent

![CI](https://github.com/saudimatthieu-dotcom/Hurlevent_library/actions/workflows/ci.yml/badge.svg)

Website for Hurlevent, an independent bookshop at 238 rue de Belleville, Paris 20e.

Customers can see the shop's events and picks, browse books by category, and reserve a book online to collect and pay for in the shop (click & collect, no online payment). The booksellers edit the site's content (events, picks, hours, texts, photos) in Sanity Studio, and handle reservations and the catalogue in a private admin area.

## Features

**For customers**

- Home page: live "open / closed" status, upcoming events, the booksellers' picks, opening hours
- Book catalogue by category, plus a search across French-language books
- Online reservation (name, phone, optional email), paid on collection
- An AI assistant in a chat box on every page: it suggests books from the shop's own catalogue, picks and events, explains or compares books on request, remembers the conversation, and never invents a title
- French and English versions of the site (`/` and `/en`), with a language switch in the header

**For the booksellers: Sanity Studio** (`studio/`, hosted on sanity.studio, in French)

- Events ("rencontres"): title, date, time, description, photo or poster
- Picks ("coups de cœur"): ISBN, title, author, the bookseller's note, optional photo; a duplicate ISBN is refused
- Booksellers ("les libraires"): portrait, role, a short presentation in French and English, display order
- Shop info: weekly opening hours, a temporary message ("Fermé exceptionnellement…"), home photo, tagline and About text, in French and English
- Changes are drafts until published; the site shows them on the next page load

**For the booksellers: admin area** (`/admin`, sign-in required, in French)

- An email to the shop for every new reservation (Resend's HTTP API), with the customer as reply-to; a failed email never blocks the reservation
- Reservations: mark as ready, collected or cancelled, with an undo button for a misclick; call or email the customer in one tap
- Catalogue: add a book from the search into a category, remove

## Stack

- **Frontend:** Next.js (pages router, i18n routing), React, TypeScript, CSS Modules
- **Backend:** Express, TypeScript, PostgreSQL with Prisma, bcrypt + uid2 tokens, express-rate-limit
- **Content (headless CMS):** Sanity (Studio with TypeScript schemas, queried with GROQ over plain `fetch`). Editorial content lives in Sanity; the shop's own logic (catalogue, reservations, accounts) stays in PostgreSQL
- **Tests:** Jest (with `@swc/jest`), with the AI model client, Prisma and Google Books mocked
- **External API:** Google Books (book search and book descriptions, proxied by the backend so the API key stays private), Open Library (covers), Groq (language model for the assistant)

## Structure

```
hurlevent/
├── frontend/          Next.js site
│   ├── pages/         /, /livres, /admin, 404
│   ├── components/    React components (site and admin)
│   ├── styles/        one CSS module per component
│   ├── locales/       French and English text (fr.ts, en.ts)
│   ├── data/          default opening hours (used until they are published in Sanity)
│   ├── types/         TypeScript types
│   └── utils/         helpers (opening status, API calls, Sanity queries, translations)
├── studio/            Sanity Studio
│   ├── schemaTypes/   event, pick, siteSettings (singleton) and their field types
│   └── structure.ts   the Studio's menu
└── backend/           Express API
    ├── routes/        books, reservations, admins, catalog, assistant
    ├── prisma/        schema and migrations
    ├── models/        Prisma client
    ├── modules/       validation, admin check, Sanity queries, AI assistant (agent loop, tools) and its tests
    ├── scripts/       createAdmin, changePassword, seed, askAssistant (try the assistant), copyFromMongo (one-off migration)
    └── types/         TypeScript types
```

## Getting started

Node version is set in `.nvmrc` (run `nvm use`).

**Backend**

```bash
cd backend
npm install
cp .env.example .env                              # then fill in the values (DATABASE_URL = your PostgreSQL)
npx prisma migrate deploy                         # create the tables
npx tsx scripts/createAdmin.ts EMAIL PASSWORD     # a bookseller account (10+ characters)
npx tsx scripts/changePassword.ts EMAIL PASSWORD  # change it later (also signs out the old sessions)
npx tsx scripts/seed.ts                           # optional: a demo catalogue
npm run dev                                       # http://localhost:4000
```

**Sanity Studio**

```bash
cd studio
npm install
npx sanity login
npx sanity init --bare --project-name "Hurlevent" --dataset-default   # once: creates the project, prints its id
cp .env.example .env                              # then put the project id in it
npm run dev                                       # http://localhost:3333
```

**Frontend**

```bash
cd frontend
npm install
cp .env.example .env.local                        # SANITY_PROJECT_ID = the same id as studio/.env
npm run dev                                       # http://localhost:3000
```

**Backend and database with Docker**

```bash
cp backend/.env.example backend/.env             # then fill in the values (DATABASE_URL is set by compose)
docker compose up --build                         # or: podman-compose up --build
```

PostgreSQL 17 starts first, the migrations are applied, then the API answers on http://localhost:4000. The database is also published on port 5433 of your machine, and its data stays in the `pgdata` volume.

## API

Routes marked 🔒 need an admin token (in the URL for `GET`, in the JSON body otherwise).

| Method | Route                          | Description |
| ------ | ------------------------------ | ----------- |
| GET    | `/books/search?q=...`          | Search French-language books |
| POST   | `/reservations`                | Create a reservation (status `pending`) |
| GET    | `/reservations/:token` 🔒      | List reservations, newest first |
| PUT    | `/reservations/:id/status` 🔒  | Set status: `pending`, `ready`, `collected`, `cancelled` |
| POST   | `/admins/signin`               | Bookseller sign-in, returns the token |
| GET    | `/catalog`                     | List the catalogue |
| POST   | `/catalog` 🔒                  | Add a book to the catalogue |
| DELETE | `/catalog/:id` 🔒              | Remove a book from the catalogue |
| POST   | `/assistant`                   | Ask the assistant (`{ "message": "...", "history": [...] }`: message 1 to 500 characters, up to 10 earlier turns) |

Sign-in and reservations are limited to 10 requests per 15 minutes per IP, search to 60 per minute, the assistant to 15 questions per 15 minutes.

## AI assistant

The assistant answers customers' questions about books, picks and events, in the customer's language. It uses tool calling with the Groq API (`groq-sdk`), and the agent loop is written by hand, with no framework.

How it works:

1. The customer's message goes to the model, with the last 10 turns of the conversation and four read-only tools:
   - `search_catalog`: the shop's catalogue (title, author, category). Every word of the query must match, and punctuation is ignored.
   - `list_picks`: the booksellers' favourites and their notes (from Sanity).
   - `list_upcoming_events`: author meetings and signings (from Sanity, with today's date as a GROQ parameter).
   - `get_book_details`: a book's description from Google Books, by ISBN. Only used when the customer asks for details or a comparison.
2. When the model asks for a tool, the backend validates the arguments with zod, runs the query, and sends the result back.
3. This repeats until the model gives its answer, with a maximum of 6 iterations. If the limit is hit, the answer is cut off or the model returns an empty text, a polite fallback message is returned (the first two cases are logged).
4. The system prompt tells the model to recommend only books returned by the tools, to summarise descriptions instead of inventing content, and to say so when nothing matches.

The conversation history comes from the browser, so a visitor could edit it. That only affects their own conversation: every tool is read-only and the size limits still apply.

Setup: put `GROQ_API_KEY` in `backend/.env` (never commit it), and `SANITY_PROJECT_ID` for the events and picks. `GROQ_MODEL` is optional and defaults to `openai/gpt-oss-120b`.

Try it from the terminal:

```bash
npx tsx scripts/askAssistant.ts "Je cherche un polar"
```

Tests (Jest, 21 tests: the agent loop and its limits, the conversation history, the search, the book details tool, the Sanity tools and the reservation email). The model client, Prisma, Google Books, Sanity and Resend are mocked, so no API key or database is needed:

```bash
npm test
```

## Deployment

**Backend** (e.g. Render): root directory `backend`, build command `npm install --include=dev && npm run build`, start command `npx prisma migrate deploy && npm start`. Environment: `DATABASE_URL` (a hosted PostgreSQL), `GOOGLE_BOOKS_API_KEY`, `GROQ_API_KEY` (the assistant), `FRONTEND_URL` (the site's address, so only it can call the API), `SANITY_PROJECT_ID` and `SANITY_DATASET` (the assistant's events and picks), `RESEND_API_KEY`, `RESERVATION_EMAIL_TO` and `RESERVATION_EMAIL_FROM` (the reservation email; optional), `NODE_ENV=production` (stops the assistant from logging what customers type).

**Daily stock import**: the till software (Medialog) drops a stock file on Tite-Live's FTP once a day. The site reads it every night and shows « En rayon » on the books in stock. Backend environment: `STOCK_FTP_HOST`, `STOCK_FTP_USER`, `STOCK_FTP_PASSWORD`, `STOCK_FTP_PATH` (the file, or a folder: then its newest file is used), `STOCK_FTP_SECURE=true` (optional, for FTPS), and `STOCK_IMPORT_SECRET` (a long random string, e.g. `openssl rand -hex 32`). A GitHub Action (`.github/workflows/import-stock.yml`) calls `POST /stock/import` every morning; it needs two repository secrets (Settings → Secrets and variables → Actions): `API_URL` (the backend's address) and `STOCK_IMPORT_SECRET` (the same value as on the backend). To import by hand: Actions tab → Import stock → Run workflow, or, in `backend/`, `npx tsx scripts/importStock.ts path/to/file.txt` for a local file (no FTP). `/admin` shows the date of the last import, with a warning after 36 hours without one.

**Frontend** (e.g. Netlify, which reads `netlify.toml`): base directory `frontend`. Environment: `NEXT_PUBLIC_API_URL` (the backend's address), `SANITY_PROJECT_ID`, `SANITY_DATASET`, `NEXT_PUBLIC_STUDIO_URL` (the Studio's address, linked from `/admin`).

**Studio**: `npm run deploy` in `studio/` hosts it on `https://<name>.sanity.studio` (free). Invite the booksellers in sanity.io/manage → Members (Administrator: the Free plan has no Editor role).
