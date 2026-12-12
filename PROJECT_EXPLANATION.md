# Explaining Gather

## Follow a request

The browser loads frontend/src/main.jsx, which mounts App.jsx. App owns the current route, session, search filters and results. Auth.jsx handles both login choices and customer registration. EventCard.jsx displays inventory and the event editor. The shared api.js function sends JSON to Express and translates unsuccessful responses into errors the UI can display.

backend/src/server.js opens the on-disk SQLite file, provisions the configured admin and starts Express. app.js connects the authentication, event and booking handlers and translates known errors into HTTP responses.

## Who may do what?

Registering creates a user with the database default role. The backend hashes the password with bcrypt. At login it checks the password and compares the selected portal with the actual database role before issuing a signed token. Protected requests verify that signature and use the token subject to load the current account. Admin middleware then checks its role. The browser remembers the session in local storage and routes to the correct dashboard. Signing out clears that state.

## What happens to the last seat?

Suppose two customers each request the last seat. bookings.js starts a BEGIN IMMEDIATE transaction before reading availability. SQLite grants one writer access. The first request checks the event time and quantity, subtracts the seat and inserts a confirmed booking. After commit, the other request sees zero availability and receives a conflict. A failure before commit rolls back both writes.

## Why save the total?

Event prices can change. A booking saves its quantity and total at purchase time in integer paise. Two tickets bought at ₹125.50 therefore keep a total of 25,100 paise even if the administrator later changes the unit price. The API converts the stored total to rupees for display.

## How does cancellation work?

The handler loads the booking inside a transaction and checks ownership, status and the event start time. It changes the status to cancelled and adds precisely the original ticket quantity back to available seats. A second cancellation encounters the cancelled status and rolls back. The row stays in My Bookings so the customer retains a history.

## How can you check the design?

The API tests send HTTP requests to Express using Supertest. Each test opens its own on-disk database, which exercises SQLite constraints and transaction behavior. One test sends two competing purchases. Another changes an event price after purchase. The role tests also call privileged endpoints directly.

The browser test launches isolated API and Vite processes, opens Chrome and uses the same controls as a customer and administrator. Its final assertion checks that ten seats are available again after cancellation. The production build separately checks that the frontend compiles for distribution.
