# Gather

Gather is an event ticket booking application built with React, Vite, Tailwind CSS, Lucide React, Express and SQLite. Customers can search by name, venue, category, date and price, confirm a ticket quantity and total, and cancel their own upcoming bookings. Administrators sign in through a separate entrance to manage inventory, including past events. Dashboard totals cover all active events. Available seats count only upcoming inventory.

## Run on Windows

Install Node.js 22.13 or later with npm. SQLite is included with Node. Open PowerShell in the project root.

```powershell
cd backend
npm.cmd ci
Copy-Item .env.example .env
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
notepad .env
```

For a fresh checkout, paste the generated value into JWT_SECRET. Set ADMIN_EMAIL to your chosen administrator email and ADMIN_PASSWORD to a strong private password. Keep existing local configuration when returning to a configured workspace. PORT defaults to 5000 and DB_PATH defaults to events.sqlite relative to the backend directory. Startup provisions the administrator once. Subsequent starts preserve existing accounts. Customer registration always assigns the user role. To reset an existing administrator password, set ADMIN_EMAIL and the new ADMIN_PASSWORD in backend/.env, then run npm.cmd run admin:reset-password from backend. The command updates that administrator in the configured database, and the next login uses the new password immediately.

```powershell
npm.cmd run seed
npm.cmd start
```

Seeding is optional. It adds four upcoming demo events and skips codes already added that day. In a second PowerShell terminal from the project root, start Vite.

```powershell
cd frontend
npm.cmd ci
npm.cmd run dev
```

Open the local URL printed by Vite. For a different backend address set VITE_API_URL in frontend/.env to the full API base including /api. Use **Admin Login** with the configured account. Use **Customer Login** and **Create an account** to try the customer workflow.

## Design and storage

React manages the login, events, bookings and admin hash routes. The shared API client attaches the bearer token. Express checks the token and looks up the account role on protected requests. The SQLite schema and transaction helper are in backend/src/db.js. Domain handlers are in auth.js, events.js and bookings.js. See [the interview guide](PROJECT_EXPLANATION.md) for the request flow and design decisions.

| Table | Stored data |
|---|---|
| users | ID, name, unique email, bcrypt password hash, role |
| events | ID, unique uppercase code, name, venue, category, UTC date/time, unit price in paise, available seats, deletion flag |
| bookings | ID, user and event foreign keys, ticket quantity, original total in paise, booking time, confirmed or cancelled status |

## API reference

All paths below begin with /api. Protected endpoints require an Authorization header with a Bearer token. JSON responses use rupees for prices. Errors include a message.

| Method | Path | Access and behavior |
|---|---|---|
| POST | /auth/register | Public. Accepts name, email and password |
| POST | /auth/login | Public. Accepts email, password and optional role (user or admin). Returns user and eight-hour token |
| GET | /events | Authenticated. Upcoming events |
| GET | /events/search | Authenticated. Filters by name, venue, category, from, to, minPrice and maxPrice |
| GET | /admin/events | Administrator. Filtered inventory plus unfiltered overview |
| POST | /events | Administrator. Creates an event with code, name, venue, category, date, price and seats |
| PUT | /events/:id | Administrator. Updates supplied event fields |
| DELETE | /events/:id | Administrator. Soft-deletes an event when it has no confirmed bookings |
| POST | /events/:id/add-seats | Administrator. Accepts a positive integer seats |
| POST | /events/:id/book | Authenticated. Accepts a positive integer tickets |
| GET | /bookings/me | Authenticated. Returns the caller’s booking history |
| POST | /bookings/:id/cancel | Owner. Cancels a confirmed booking before the event starts |

Date-only search bounds use UTC days. Booking and cancellation change inventory and booking records in a single immediate transaction. Deleted event codes stay reserved.

## Verification

Run npm.cmd test from backend for the Vitest and Supertest suite. Run npm.cmd test from frontend for the Chrome workflow and npm.cmd run build for the production bundle. The browser test needs installed Chrome, both packages’ dependencies and free local ports 15201 and 15202. Set CHROME_CHANNEL to msedge to use installed Edge. Set GATHER_SCREENSHOTS to 1 to regenerate screenshots. Tests use disposable databases and synthetic accounts.

The API suite passed 18 tests. The browser suite passed one end-to-end scenario covering admin event creation, customer registration, persisted login, booking confirmation, cancellation and restored seats. Vite produced the production bundle. [API results](docs/test-report.txt) · [Browser results](docs/browser-test-report.txt) · [Build output](docs/build-report.txt)

## Screenshots

![Customer and administrator login](docs/screenshots/login.png)
![Administrator inventory](docs/screenshots/admin.png)
![Customer event catalogue](docs/screenshots/events.png)
![Customer booking history](docs/screenshots/bookings.png)

## My AI Usage

ChatGPT generated the initial Gather application, API tests and documentation. Codex inspected that baseline against the assessment, added failing role and inventory tests, implemented the fixes, and used a real Chrome workflow to develop and verify the two portals. Codex also reorganized the API, ran the suites and production build, captured screenshots and prepared this documentation. The first Git commit imports the supplied project. The test-first evidence applies to the subsequent portal work.

**Personal Reflection**

Using AI tools helped me accelerate development and complete the application within a limited timeframe. During manual testing, I identified an administrator authentication issue despite the automated tests passing. I used Codex to investigate the issue and subsequently verified the administrator login.

I also manually tested event creation, search, filtering, ticket booking, duplicate event code validation, sold-out restrictions, cancellation, and seat restoration. All these manual test scenarios passed.

This experience helped me understand the importance of combining AI-assisted development with manual verification, automated testing, and human judgment rather than relying solely on AI-generated results.

## Submission

Place complete original AI conversations or public conversation share links in prompts/ and complete the reflection before submission. Commit the finished material with the relevant AI co-author trailers. Submit a public repository link or create and verify a private Git bundle from the repository root.

```powershell
git bundle create your-full-name.bundle --all
git bundle verify your-full-name.bundle
```
