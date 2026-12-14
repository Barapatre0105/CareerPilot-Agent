# CareerPilot: AI Job Search and Career Assistant

CareerPilot lets a logged-in user upload a resume, search live job listings, see a transparent match score and skill gap for each job, save jobs, track applications, and get notified when new matching jobs appear. A single LangGraph agent (Gemini) chooses tools; Python functions fetch the data and calculate the scores.

## Features

- Register, login, JWT-protected APIs
- Resume upload (PDF or DOCX, max 5 MB) with skill and experience extraction
- Live job search through Adzuna or JSearch, with short-term caching
- Explainable match score, matched skills and missing skills per job
- Saved jobs and an application tracker (saved, applied, interview, offer, rejected)
- Chat agent with tools: `search_jobs`, `get_resume`, `match_jobs`, `skill_gap`, `save_job`, `list_applications`
- Job alerts, background checks (APScheduler) and live notifications (WebSocket)

## Architecture

```
React (Vite)  --REST + WebSocket-->  FastAPI
                                       |
                                       +-- LangGraph agent <-> Gemini
                                       |     tools -> job API, resume, match service, DB
                                       +-- PostgreSQL
                                       +-- APScheduler -> alerts -> notifications -> WebSocket
```

Key rule: the LLM picks tools and writes explanations. Jobs, salaries and scores always come from Python code and real API data.

## Project structure

```
careerpilot/
├── backend/    FastAPI app (routes, services, agent, providers, models, tests)
├── frontend/   React app (pages, components, hooks)
└── docker-compose.yml
```

## Match score rule

1. Normalize skills (lowercase, trim, synonyms).
2. Required skills come from the job title and description, matched against a known skills list.
3. A skill counts double if it is in the title or appears more than twice.
4. Score = weight of matched skills / weight of all required skills x 100.
5. If a job has no recognizable skills, the app shows "Not enough information".

## Setup with Docker (recommended)

1. Copy the environment file and fill in your keys:
   ```
   cp backend/.env.example backend/.env
   ```
   Set at least `JWT_SECRET`, `GEMINI_API_KEY`, and the key for your chosen job API.
2. Start everything:
   ```
   docker compose up --build
   ```
3. Open the app at http://localhost:5173 and the API docs at http://localhost:8000/docs.

Migrations run automatically when the backend container starts.

## Local setup without Docker

**Backend**
```
cd backend
python -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env            # then edit; use a local PostgreSQL URL
alembic upgrade head
uvicorn app.main:app --reload
```

**Frontend**
```
cd frontend
npm install
npm run dev
```

## Environment variables

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string |
| `JWT_SECRET` | Secret for signing tokens |
| `FRONTEND_URL` | Only origin allowed by CORS |
| `GEMINI_API_KEY` | LLM key |
| `JOB_API_PROVIDER` | `adzuna` or `jsearch` |
| `ADZUNA_APP_ID`, `ADZUNA_APP_KEY`, `ADZUNA_COUNTRY` | Adzuna credentials and country code |
| `JSEARCH_API_KEY` | JSearch credential |
| `JOB_SEARCH_CACHE_MINUTES` | How long identical searches are cached |
| `ALERT_CHECK_INTERVAL_HOURS` | How often alerts are checked |
| `MATCH_NOTIFY_THRESHOLD` | Default minimum score for notifications |
| `MAX_RESUME_MB` | Upload size limit |
| `MAX_AGENT_STEPS` | Maximum agent steps per request |

Never commit `.env`. API keys live only in environment variables.

## API overview

| Area | Endpoints |
|---|---|
| Auth | `/api/auth/*` |
| Profile | `GET/PUT /api/profile` |
| Resume | `POST /api/resume/upload`, `GET /api/resume`, `PATCH /api/resume/{id}/activate`, `DELETE /api/resume/{id}` |
| Jobs | `POST /api/jobs/search`, `GET /api/jobs`, `POST /api/jobs/match`, `POST/DELETE /api/jobs/save`, `GET /api/jobs/saved` |
| Applications | `GET/POST /api/applications`, `PATCH /api/applications/{id}` |
| Alerts | `GET/POST/PATCH/DELETE /api/alerts` |
| Notifications | `GET /api/notifications`, `PATCH /api/notifications/{id}/read`, `WS /ws/notifications` |
| Chat | `POST /api/chat`, `GET /api/conversations` |

Full interactive docs are at `/docs`.

## Running tests

```
cd backend
pytest
```

Tests cover skill extraction, match scoring, job API clients (mocked), ownership checks, agent tool choice, and the alert job.

## Security and privacy notes

- JWT auth, bcrypt password hashing, input validation, CORS limited to the frontend URL
- Rate limiting on chat and job search
- Every query is filtered by the logged-in user; `user_id` is injected by the backend into agent tools and is never chosen by the LLM
- Deleting a resume deletes the file and its extracted data
- Job and resume text is treated as data, never as instructions

## Deployment notes

- Run a single backend instance, because APScheduler runs inside the FastAPI process. Move to Celery if you need several workers.
- Before choosing a job API, check its current free limits, allowed use and country coverage (India).
- Set `FRONTEND_URL` to your deployed frontend address and `VITE_API_URL` to your deployed backend `/api` URL.

## Roadmap (version 2)

Resume rewriting, cover letter generation, ChromaDB semantic matching, Celery workers.

## Screenshots

Add screenshots of the Dashboard, Job Search, Resume Analyzer and Tracker here.
