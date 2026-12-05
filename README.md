# Store Ratings – Full Stack Internship Challenge

A web application where customers can rate registered stores from 1 to 5. A common login page directs users to the appropriate dashboard according to their role.

## Tech stack

- Frontend: React, Vite, JavaScript and CSS
- Backend: Node.js and Express.js
- Database: PostgreSQL
- Authentication: server-side sessions with HTTP-only cookies; passwords hashed using Node's scrypt function

## Features

| System administrator | Normal user | Store owner |
| --- | --- | --- |
| Dashboard with total users, stores and ratings | Sign up and log in | Log in |
| Add users (including admins and owners) and stores | Search stores by name and address | View the average rating of the assigned store |
| Filter and sort user and store lists | View overall rating and personal rating | View customers who have rated the store |
| View user details and store owner rating | Submit and modify a rating | Change password |
| Assign an owner to a store | Change password | Log out |
| Log out | Log out | |

## Setup instructions

### Prerequisites

Install Node.js 20 or above, npm and PostgreSQL. Make sure the PostgreSQL service is running. All commands below should be run from the extracted `store-rating-app` folder unless stated otherwise.

### 1. Create a database

Open pgAdmin's Query Tool while connected to the default `postgres` database, or use the `psql` command line. Run:

```sql
CREATE DATABASE store_ratings;
```

### 2. Start the backend

```bash
cd backend
npm install
```

Copy `.env.example` to a file called `.env` in the same folder. On Windows Command Prompt use `copy .env.example .env`; on PowerShell use `Copy-Item .env.example .env`; on macOS/Linux use `cp .env.example .env`.

Edit `DATABASE_URL` in `.env` to match your PostgreSQL username and password. For example:

```env
PORT=5000
DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@localhost:5432/store_ratings
COOKIE_SECURE=false
```

If the database password contains URL-reserved characters, URL-encode the password in the connection string. Run:

```bash
npm run db:setup
npm run dev
```

The setup command creates the tables and inserts sample data. It is safe to run again with the unchanged demo data. The backend listens on port 5000.

### 3. Start the frontend

Open another terminal in the project root:

```bash
cd frontend
npm install
npm run dev
```

Open **http://localhost:5173** in your browser. The frontend forwards API requests to the backend using the Vite proxy. Keep both terminals running. If you change the backend port, also update the proxy in `frontend/vite.config.js`.

## Demo accounts

All three sample accounts have the password `Demo@123`.

| Role | Email |
| --- | --- |
| System administrator | admin@example.com |
| Normal user | user@example.com |
| Store owner | owner@example.com |

These are local demo credentials only. The database starts with three users, two stores and one submitted rating of 4. The sample store owner is assigned to Green Basket Grocery Store.

## Database design

- `users`: ID, name, unique email, password hash, address and role.
- `stores`: ID, name, unique email, address and optional owner ID referencing `users`.
- `ratings`: user ID, store ID, score and update time. A composite primary key ensures one rating per user per store. A check constraint restricts the score to 1–5.
- `sessions`: hashed session token, user ID and expiry date.

The average rating is calculated from the ratings table instead of storing a separate average value. Foreign keys keep the related records consistent. Parameterized queries are used to access the database.

```text
users  (1) ---- (many) ratings (many) ---- (1) stores
users  (1) ---- (0 or 1) stores [owner_id]
users  (1) ---- (many) sessions
```

## API routes

All routes use the `/api` prefix.

| Method | Endpoint | Access |
| --- | --- | --- |
| POST | /auth/signup | Public, normal users only |
| POST | /auth/login | Public |
| GET | /auth/me | Logged in |
| POST | /auth/logout | Public / logged in |
| PUT | /auth/password | Logged in |
| GET | /admin/dashboard | Admin |
| GET / POST | /admin/users | Admin |
| GET / POST | /admin/stores | Admin |
| PUT | /admin/stores/:id/owner | Admin |
| GET | /stores | Normal user |
| PUT | /stores/:id/rating | Normal user |
| GET | /owner/dashboard | Store owner |

## Project structure

```text
store-rating-app/
  backend/
    database/          SQL schema and setup script
    src/               API routes, database, authentication, validation
    test/              Validation and password tests
    .env.example
    package.json
  frontend/
    src/               React screens, reusable table, forms and CSS
    index.html
    vite.config.js
    package.json
  README.md
  TESTING.md
```

## Design decisions

- An administrator can create store owner accounts and assign them to a store. The challenge describes an owner's store in the singular, so one owner can manage one store. Stores can be unassigned initially.
- Role filtering applies to users; stores have no user role. Stores can be filtered by name, email and address by the admin. Customers can search by name and address.
- Names for both stores and users follow the 20–60 character rule. Addresses are required and limited to 400 characters. Passwords follow the challenge's 8–16 character, uppercase and special-character rules.
- An unrated store displays "Not rated" rather than a zero rating. Submitting another rating updates the existing record rather than creating a duplicate.
- Filtering and sorting are implemented in the reusable React table for this small project. Authorization and validation are enforced on the backend, not just in the UI.
- This is a local internship demo, not a production deployment. Use HTTPS, secure cookies, non-demo accounts, rate limiting and server-side pagination before deploying publicly.

## Tests

From the `backend` folder, run `npm test`. See `TESTING.md` for a manual test checklist and verification status.

To build the frontend for serving through Express, run `npm run build` from `frontend`, then `npm start` from `backend` and visit `http://localhost:5000`. The frontend build must be created before starting the Express server.
