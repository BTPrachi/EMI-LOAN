# Loan Management System API

A REST API for administering customers, loans, EMI schedules, repayments, and dashboard summaries. The backend is built with Node.js, Express, TypeScript, PostgreSQL, and JWT authentication.

## Features

- Admin authentication with bcrypt password hashing and JWT tokens
- Customer creation, listing, details, and updates
- Loan creation, approval, rejection, disbursement, and closing
- Automatic flat-interest EMI calculation
- Repayment schedules, payment history, and outstanding balances
- Dashboard metrics and recent loan applications
- PostgreSQL transactions for disbursement and repayment operations
- Protected customer and loan endpoints

## Tech Stack

- Node.js
- Express
- TypeScript
- PostgreSQL with `pg`
- JSON Web Tokens
- bcrypt
- CORS
- dotenv

## Project Structure

```text
backend/
  src/
    config/       # PostgreSQL connection
    controllers/  # HTTP and business logic
    middleware/   # JWT authentication
    models/       # Database table initialization
    routes/       # Express route definitions
    services/     # EMI calculation
    app.ts        # Express app configuration
    server.ts     # Database setup and server startup
    seedAdmin.ts  # Admin account seeding
postman/
  collections/
  environments/
  globals/
  flows/
```

## Prerequisites

- Node.js 18 or later
- npm
- PostgreSQL 13 or later
- An existing PostgreSQL database

## Installation

```bash
cd backend
npm install
```

Create `backend/.env`:

```env
PORT=5000

DB_USER=postgres
DB_HOST=localhost
DB_NAME=postgres
DB_PASSWORD=your_postgres_password
DB_PORT=5432

JWT_SECRET=replace_with_a_long_random_secret
JWT_EXPIRES_IN=1d

ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=change_this_password
```

Keep `.env` out of source control and use a strong, random `JWT_SECRET`.

## Database Setup

The server automatically creates:

- `admin_schema`
- Admin, customer, loan, and installment tables
- Loan and installment indexes

Start PostgreSQL and run:

```bash
cd backend
npm run dev
```

Seed or update the configured admin account:

```bash
npm run seed:admin
```

The seed script uses `ADMIN_EMAIL` and `ADMIN_PASSWORD` and updates the password if the admin already exists.

## Running the API

Development mode with automatic reload:

```bash
cd backend
npm run dev
```

Production build:

```bash
npm run build
npm start
```

The default API address is `http://localhost:5000`.

Health check:

```bash
curl http://localhost:5000/
```

## Authentication

Log in with the seeded admin credentials:

```bash
curl -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"admin@example.com\",\"password\":\"change_this_password\"}"
```

Use the returned token for protected routes:

```http
Authorization: Bearer <token>
```

Customer and loan routes require an admin JWT.

## API Routes

Base URL: `http://localhost:5000/api`

### Authentication

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/auth/login` | No | Login as admin |
| `GET` | `/auth/dashboard` | Admin | Authentication check |

### Dashboard

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/dashboard` | No | Dashboard totals and recent applications |

### Customers

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/customers` | Admin | Add a customer |
| `GET` | `/customers` | Admin | List all customers |
| `GET` | `/customers/:id` | Admin | Get a customer |
| `PUT` | `/customers/:id` | Admin | Update a customer |

Customer request body:

```json
{
  "full_name": "John Doe",
  "email": "john@example.com",
  "phone": "555-0100",
  "address": "123 Main Street",
  "monthly_income": 5000,
  "employment_type": "Salaried"
}
```

### Loans

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/loans` | Admin | Create a pending loan |
| `GET` | `/loans` | Admin | List all loans |
| `GET` | `/loans/:id` | Admin | Get loan and installments |
| `PATCH` | `/loans/:id/approve` | Admin | Approve a pending loan |
| `PATCH` | `/loans/:id/reject` | Admin | Reject a pending loan |
| `PATCH` | `/loans/:id/disburse` | Admin | Disburse an approved loan |
| `PUT` | `/loans/close/:loanId` | Admin | Close a fully paid loan |

Loan request body:

```json
{
  "customer_id": 1,
  "principal_amount": 100000,
  "flat_interest_rate": 10,
  "tenure_months": 12
}
```

### Repayments

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/repayments/schedule/:loanId` | No | Generate an EMI schedule |
| `GET` | `/repayments/schedule/:loanId` | No | Get a loan repayment schedule |
| `GET` | `/repayments/all-schedules` | No | Get all repayment schedules |
| `POST` | `/repayments/pay/:installmentId` | No | Record an EMI payment |
| `GET` | `/repayments/history/:loanId` | No | Get a loan payment history |
| `GET` | `/repayments/balance/:loanId` | No | Get a loan outstanding balance |

Record a payment:

```json
{
  "paymentDate": "2026-01-01"
}
```

The payment date must match the installment's due date.

## Loan Workflow

1. Add a customer.
2. Create a loan for the customer. Its status is `pending`.
3. Approve or reject the loan.
4. Disburse an approved loan.
5. Generate or verify the EMI schedule.
6. Record payments on each installment's due date.
7. Close the loan after every installment is paid.

Loan statuses:

- `pending`
- `approved`
- `rejected`
- `disbursed`
- `closed`

## Postman

Postman assets are stored in `postman/`:

- `collections/`: API collections
- `environments/`: environment variables
- `globals/`: shared variables
- `flows/`: API flow definitions
- `specs/`: API specifications
- `mocks/`: mock definitions

Import the relevant collection and environment into Postman, set the base URL to `http://localhost:5000`, and add the JWT token to protected requests.

## Backend and Database Q&A

These answers cover the backend and database only; frontend structure is outside this README's scope.

### 1. How is authentication and authorization handled, and how should it be secured?

The current backend has a single admin role. Admin passwords are stored as bcrypt hashes (the seed script uses a cost factor of 12). Login issues a signed JWT containing the admin ID and `admin` role; the middleware verifies the token and role for customer and loan routes. The token is returned to the client and is expected in the `Authorization: Bearer` header. Tokens expire after `JWT_EXPIRES_IN`, which defaults to one day.

For production, keep this role-based approach if there is only one admin permission level; add explicit permissions if roles grow. Require HTTPS, use a long random secret stored in a secrets manager, shorten token lifetime as appropriate, rate-limit login, validate request bodies, and avoid logging credentials or tokens. The login controller currently logs the submitted email and password, which must be removed. Configure CORS with the specific trusted frontend origin(s), not a wildcard/reflected origin. Apply authentication to every sensitive route: repayment routes and the dashboard route are currently public, unlike customer and loan routes. Consider refresh/revocation support if administrators need immediate logout or token invalidation.

### 2. How are the backend and database structured, and why these libraries and relationships?

The backend is organized as an Express REST API: route modules map endpoints to controllers, controllers handle HTTP and business logic, middleware verifies admin JWTs, and the EMI service contains a calculation helper. TypeScript adds static checking; `pg` provides PostgreSQL connection pooling and parameterized queries; `bcrypt` hashes passwords; `jsonwebtoken` signs and verifies tokens; and `dotenv` loads local environment configuration.

PostgreSQL fits the relational data and transactional workflows. The current relationships are one customer to many loans, one loan to many installments, and (as used by the repayment controller) one installment to a payment. Foreign keys, unique customer emails, unique `(loan_id, installment_number)`, check constraints, and indexes enforce some integrity. However, the schema initializer does not currently create the `payments` table even though the controller reads and writes it. Add a migration for that table, including an installment foreign key and a unique constraint on `installment_id` for one payment per installment, before using repayment endpoints.

### 3. How are EMI amounts, rounding, and loan status transitions handled?

Loan creation calculates flat interest and total repayment using PostgreSQL `NUMERIC`, rounds interest to two decimal places, and stores the rounded monthly EMI. Disbursement creates installments in a transaction and adjusts the final installment to make the schedule sum to the loan total. The separate `calculateEMI` service instead converts values to integer paise and distributes leftover paise across the earliest installments. These are two different calculation paths and should be unified and tested, especially for fractional rates and tenures that do not divide the total evenly.

The service-generated schedule also attempts to insert an `emi_amount` column that is absent from the current installments table. The disbursement schedule's month-date calculation should also be checked for end-of-month dates. Loan transitions are intended to be `pending` to `approved` or `rejected`, `approved` to `disbursed`, and `disbursed` to `closed`. Approval/rejection updates are conditional on `pending`; disbursement and closing verify the current state, and closing requires every installment to be paid.

### 4. How are duplicate payments and simultaneous requests handled?

The payment handler starts a database transaction, locks the installment and its loan with `FOR UPDATE`, rejects a non-disbursed loan or non-pending installment, inserts the payment, conditionally changes the installment from `pending` to `paid`, and commits both changes together. Competing requests for the same installment therefore serialize; after the first commit, the next request sees a paid installment and is rejected. Disbursement and schedule generation similarly lock the loan.

This protection depends on the missing `payments` table being created correctly. Enforce one payment per installment with a database `UNIQUE` constraint as a final safeguard, and keep the payment insert and installment update in the same transaction. The current payment API has no idempotency key and is not authenticated, so it is not production-ready for real payment processing.

### 5. How was AI-generated code reviewed and tested, and what issues were found?

Review should verify generated code against the route middleware, SQL schema, transaction boundaries, and edge cases rather than relying on a successful response alone. In this code review, several implementation mismatches were identified: payment endpoints and the dashboard lack authentication; the login handler logs credentials; the payment table is referenced but not initialized; the schedule generator references an undefined `emi_amount` column; and two EMI calculation paths use different rounding rules. These should be corrected and covered with tests for authorization, duplicate/concurrent payments, transaction rollback, rounding, and loan-state transitions.

The current `package.json` defines a TypeScript build but no automated test script or test framework. No automated test results are claimed here. At minimum, run `npm run build` and add integration tests against PostgreSQL before release.

### 6. How should this application be deployed and secured, and what limitations remain?

Deploy behind a TLS-terminating reverse proxy or managed ingress, run the compiled Node.js application as a non-root service, and use a managed PostgreSQL instance with private network access, least-privilege credentials, encrypted backups, and tested restore procedures. Store secrets outside source control, restrict CORS, authenticate all sensitive routes, add request validation and rate limits, centralize sanitized logs and monitoring, and use versioned database migrations rather than relying only on startup-time `CREATE TABLE IF NOT EXISTS`.

Remaining limitations in the current code include public repayment/dashboard endpoints, credential logging, no configured automated tests, no payment-table initializer, the schedule-column and EMI-rounding mismatches, and no payment-provider integration, idempotency mechanism, token revocation, or documented migration/backup process. Resolve these before production use.
