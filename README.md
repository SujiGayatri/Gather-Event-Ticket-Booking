# Gather — Event Ticket Booking System
A React/Tailwind SPA with an Express REST API and persistent SQLite storage. Customers register, search upcoming events, book tickets and cancel their own bookings. Administrators manage events and inventory.

## Local setup (Windows PowerShell)
Install Node.js 22.13+ (Node 22 LTS recommended). SQLite is built into Node; no separate database installation is needed.

Terminal 1:
```powershell
cd backend
npm install
Copy-Item .env.example .env
notepad .env
npm run dev
```
Replace the example JWT secret and admin password with strong private values before starting. The admin is seeded on first startup; registration always creates ordinary users. Database file `backend/events.sqlite` is created automatically. On subsequent startups changing the seed password does not reset an existing account.

Terminal 2 (from project root):
```powershell
cd frontend
npm install
npm run dev
```
Open the Vite URL (usually http://localhost:5173). Sign in as the configured admin, create a future event, then sign out and register a customer. Book and cancel tickets. Use `VITE_API_URL` to override the default API base URL.

## Architecture
`backend/src/db.js` owns the schema and transaction helper; `app.js` implements validation, authorization and API handlers; `server.js` handles startup and admin seeding. `frontend/src/api.js` wraps HTTP requests; `App.jsx` contains auth, event cards, editor and booking views. Prices are stored as integer paise; booking totals are snapshots. Booking and cancellation run inside SQLite immediate transactions to avoid partial updates and overselling. Deleted events are soft-deleted to preserve historical records; deletion is blocked while confirmed bookings exist (an additional safety decision). Event codes are normalized to uppercase and remain reserved after deletion. Dates are stored as UTC ISO strings. Date-only search filters use UTC days.

## API
| Method | Path | Access |
|---|---|---|
| POST | /api/auth/register, /api/auth/login | Public |
| GET | /api/events, /api/events/search | Authenticated |
| POST | /api/events | Admin |
| PUT, DELETE | /api/events/:id | Admin |
| POST | /api/events/:id/book | Authenticated |
| POST | /api/events/:id/add-seats | Admin |
| GET | /api/bookings/me | Authenticated |
| POST | /api/bookings/:id/cancel | Booking owner |

Search parameters: `name`, `venue`, `category`, `from`, `to`, `minPrice`, `maxPrice`. Protected requests require `Authorization: Bearer TOKEN`. Event fields: `code`, `name`, `venue`, `category`, `date`, `price`, `seats`.

## Tests
From backend: `npm test`. To save a report in PowerShell: `npm test 2>&1 | Tee-Object -FilePath ../docs/test-report.txt`. From frontend: `npm run build`. Tests use temporary on-disk databases, not production data. See docs/test-report.txt for verification status.

## Screenshots
Pending local verification: capture login, admin dashboard, customer event search and My Bookings. Save in docs/screenshots and embed here before submission.

## My AI Usage
ChatGPT generated the initial architecture, backend, frontend, tests and setup documentation in response to my request for a complete implementation under a tight deadline. The initial implementation and tests were generated in the same session, not through a verified test-first development sequence. AI reduced initial coding effort but generated code still requires independent review, execution, security checks and debugging. I must be able to explain the transaction boundaries, authentication and validation decisions. Add my actual local verification results, changes and personal reflection here before submitting. Complete AI session history belongs in `prompts/` as required by the assessment.

## Submission workflow
Create a fresh Git repository. Do not fabricate TDD history. For subsequent improvements, write a failing test, run it, commit it, implement the fix, rerun and commit, then refactor and rerun. Include the AI co-author trailer on every AI-assisted commit: `Co-authored-by: ChatGPT <AI@users.noreply.github.com>`. Do not commit secrets, databases or node_modules. Add genuine screenshots, test report and unedited AI chat history before sharing the repository.
