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
