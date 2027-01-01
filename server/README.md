# Placemento Backend Server

The Node.js API of the Placemento placement management system, written in TypeScript with Express 5, MongoDB and JWT authentication.

## 🚀 Features

- **REST API** - JSON routes for sign-in, users, companies, experiences and statistics
- **JWT Authentication** - Token sign-in; the user is reloaded from the database on every request
- **Password Security** - bcrypt password hashing and a strength check
- **Email Services** - Nodemailer sends the one-time passwords (OTP) for a password reset
- **Database Management** - MongoDB with Mongoose ODM
- **Comprehensive Logging** - Winston logging system
- **CORS Support** - One allowed browser origin
- **Environment Configuration** - dotenv configuration management
- **Database Fallback** - Atlas + Local MongoDB connection options
- **API Rate Limiting** - Request rate limiting middleware
- **Input Validation** - Comprehensive data validation

## 📋 Prerequisites

Before running the server, ensure you have:

- **Node.js** 22 (22.22.2 or later) or 24 (24.15 or later)
- **pnpm** 12 (`corepack enable` picks up the version pinned in the root `package.json`)
- **MongoDB** (Docker, a local replica set or MongoDB Atlas). Not needed for `pnpm demo`
- **Git** for version control

## 🛠️ Installation

1. **Clone the repository**

   ```bash
   git clone https://github.com/MCA-NITW/placemento.git
   cd placemento
   ```

2. **Install dependencies** at the root, which covers the server and the client

   ```bash
   pnpm install
   ```

3. **Environment Configuration** Create a `.env` file in the server directory:

   ```env
   # Database Configuration
   # With the Docker database below: mongodb://localhost:27017/placemento?replicaSet=rs0&directConnection=true
   DB_CONNECTION_STRING=mongodb+srv://<username>:<password>@cluster.mongodb.net/placemento
   LOCAL_DB_CONNECTION_STRING=mongodb://localhost:27017/placemento

   # JWT Configuration
   JWT_SECRET=your_super_secure_jwt_secret_key_here
   JWT_SALT_ROUNDS=10

   # Email Configuration (Gmail, only for password reset emails)
   EMAIL_ID=your-email@gmail.com
   EMAIL_PASSWORD=your-app-password

   # Server Configuration
   PORT=5000
   NODE_ENV=development
   ```

   The server stops at startup when `DB_CONNECTION_STRING`, `JWT_SECRET` or `JWT_SALT_ROUNDS` is missing. All variables are listed under
   [Environment Variables](#-environment-variables).

4. **Database Setup**

   ```bash
   # A local MongoDB replica set in Docker; placement updates run in transactions, which need one
   docker compose up -d

   # Load the demo data; refuses a database that already has users
   pnpm seed
   ```

   `pnpm seed --reset` deletes every user, company, experience and OTP first. Never run it against a real batch.

## 🚀 Running the Server

Run these at the root of the repository.

### Development Mode

```bash
pnpm --filter server dev
```

Starts the API with `tsx watch`, which restarts it on file changes. `pnpm dev` starts the client as well.

### Production Mode

```bash
pnpm --filter server build
pnpm --filter server start
```

Compiles to `server/dist` and runs `node dist/index.js`.

### Available Scripts

Each one runs as `pnpm --filter server <script>`:

- `dev` - Development server with hot reload
- `build` - Compile the TypeScript to `dist/`
- `start` - Run the compiled server
- `seed` - Load the demo data into the configured database
- `demo` - The API on an in-memory MongoDB with the demo data, no `.env` needed
- `test` - Server tests

## 🏗️ Project Structure

```
server/
├── src/
│   ├── controllers/      # Route handlers: auth, company, experience, stats, user
│   ├── middleware/       # JWT and role checks
│   ├── models/           # Mongoose schemas: Company, Experience, Otp, User
│   ├── routes/           # Route tables, one file per resource
│   ├── seed/             # Demo data and the seed and demo scripts
│   ├── types/            # Shared TypeScript types
│   ├── utils/            # Rate limits, Winston logger, signup validation
│   ├── app.ts            # Express app: middleware and routes
│   └── index.ts          # Entry point: environment check, database, port
├── tests/                # Vitest and Supertest
├── .env                  # Environment variables, not in git
├── package.json          # Dependencies and scripts
└── tsconfig.json
```

## 🔌 API Endpoints

Every route is mounted under `/api/v1` and also at the root, so `/api/v1/users/view` and `/users/view` are the same route. `/health` exists only at
the root.

Apart from the authentication routes and `/health`, a request needs an `Authorization: Bearer <token>` header from a verified account. The roles are
`student`, `placementCoordinator` and `admin`; "staff" below means the last two.

### Authentication Routes (`/auth`)

- `POST /auth/signup` - Create an account; staff has to verify it before the first sign-in
- `POST /auth/login` - Sign in and get a token
- `POST /auth/verify-email` - Send an OTP to a registered email address
- `POST /auth/verify-otp` - Check an OTP
- `POST /auth/reset-password` - Set a new password with the OTP

### User Routes (`/users`)

- `GET /users/view` - All users; students get the verified ones, without academic scores
- `GET /users/view/:id` - One user; students only themselves
- `PUT /users/update/:id` - Update academic scores and job location; students only their own
- `PUT /users/change-password` - Change your own password
- `PUT /users/verify/:id` - Verify a user, or take the verification back (staff; for an admin account only an admin)
- `PUT /users/role/:id` - Change a user's role (admin)
- `PUT /users/company/:id` - Set the company a student is placed at (staff)
- `PUT /users/companyLocation/:id` - Set the job location; students only their own
- `DELETE /users/delete/:id` - Delete a user (staff; an admin account only by an admin)

### Company Routes (`/companies`)

- `GET /companies/view` - All companies
- `GET /companies/view/:id` - One company
- `POST /companies/add` - Create a company (staff)
- `PUT /companies/update/:id` - Update a company (staff)
- `DELETE /companies/delete/:id` - Delete a company and reset the students placed there (staff)

### Experience Routes (`/experiences`)

- `GET /experiences/view` - All experiences
- `GET /experiences/view/:tag` - Experiences with one tag
- `GET /experiences/user/:id` - Experiences of one student, by roll number
- `POST /experiences/add` - Add an experience
- `PUT /experiences/update/:id` - Update your own experience
- `DELETE /experiences/delete/:id` - Delete your own experience
- `POST /experiences/comment/add/:id` - Comment on an experience
- `DELETE /experiences/comment/delete/:id/:commentId` - Delete a comment by its position; students only on their own experiences

### Statistics Routes (`/stats`)

- `GET /stats/dashboard` - Short summary for the home page: students placed, companies, highest and average CTC
- `GET /stats/ctc` - Highest CTC offered and placed, and the average
- `GET /stats/company` - Companies by status, profile and type of offer, and the top locations
- `GET /stats/student` - Accounts in total (staff included), eligible, placed and verified

### Utility Routes

- `GET /health` - Uptime and database state
- `GET /token-check` - Verify JWT token validity

## 🗄️ Database Models

The schemas in `src/models/` are the source of truth, and the [data model figure](../README.md#data-model) shows how they relate. The links are plain
values (roll number, company id, email), not Mongoose refs.

- **User** - name, email, roll number, password hash, batch, role, verification, PG, UG, HSC and SSC scores, backlogs, gap years, and the offer in
  `placedAt`
- **Company** - name, status, type of offer, profile, CTC and its breakup, bond, cutoffs, locations and the roll numbers of the selected students
- **Experience** - company name, author, content, tags, rating, difficulty, interview process, tips and comments
- **Otp** - email, the hashed code and the number of tries; MongoDB deletes it after 10 minutes

## 🔐 Authentication & Security

### JWT Authentication

- Tokens expire after 7 days, and a password change or reset ends the ones from before it
- Middleware validates tokens on protected routes and rejects deleted or unverified accounts

### Password Security

- bcrypt hashing with the cost in `JWT_SALT_ROUNDS`
- At least 6 characters with an uppercase letter, a lowercase letter and a number
- Reset by an emailed OTP of eight letters and digits (never 0, O, 1, I or L; capital or small does not matter), which is stored hashed and stops
  working after 10 minutes or five tries

### API Security

- Security headers from Helmet
- CORS for the one origin in `CORS_ORIGIN`
- Rate limiting to prevent abuse
- JSON bodies up to 10 kb
- Input validation; the sign-in fields are turned into text, which blocks MongoDB operator injection

## 📧 Email Service

The server sends one kind of email, the OTP for a password reset. It goes out through the Gmail account in `EMAIL_ID` and `EMAIL_PASSWORD`.

## 📊 Logging

Winston logging system captures:

- Server startup
- Database connections
- Sign-ups, sign-ins, wrong passwords and OTPs, and refused roles
- Changes to users, companies and experiences
- Errors

Logs are written to:

- `server/logs/<date>-combined.log` - One file per day, kept for 14 days
- Console output

`LOG_LEVEL` sets the level of the console. The default is `info`, in production `warn`. The log file always gets `info` and above.

## 🔧 Database Configuration

### MongoDB Atlas (Primary)

- `DB_CONNECTION_STRING`, tried first. It can also name a local replica set

### Local MongoDB (Fallback)

- `LOCAL_DB_CONNECTION_STRING`, tried when the primary cannot be reached
- Without any database the API still starts, and `/health` shows the state
- After a lost connection the server tries again after 5 seconds

## 🚦 Rate Limiting

API endpoints are protected with rate limiting per IP address. The routes of one row are counted together:

| Routes                                                           | Limit                      |
| ---------------------------------------------------------------- | -------------------------- |
| Everything except `/health`                                      | 300 requests per 5 minutes |
| Most write routes                                                | 100 requests per 5 minutes |
| `/auth/signup`, `/auth/login`                                    | 10 requests per 15 minutes |
| `/auth/verify-email`, `/auth/verify-otp`, `/auth/reset-password` | 5 requests per 15 minutes  |

Behind a reverse proxy, set `TRUST_PROXY` to the number of proxies. Otherwise all clients share one limit.

## 🧪 Testing

### Server Tests

```bash
pnpm --filter server test
```

Runs the Vitest and Supertest suite against an in-memory MongoDB replica set. The first run downloads a `mongod` binary. `pnpm check` runs it together
with the format check, the type checks and the client tests.

### Database Seeding

```bash
pnpm seed
```

Populates the database with sample data for development.

## 🐛 Error Handling

Comprehensive error handling includes:

- Centralized error middleware
- Structured error responses
- Logging of server errors

## 📈 Performance

- Database connection pooling, up to 10 connections
- List routes read plain objects instead of full Mongoose documents

## 🤝 Contributing

See [CONTRIBUTING.md](../CONTRIBUTING.md) for the workflow and the coding standards.

## 📝 Environment Variables

| Variable                     | Description                                                                  | Default                                   |
| ---------------------------- | ---------------------------------------------------------------------------- | ----------------------------------------- |
| `DB_CONNECTION_STRING`       | Primary MongoDB URI                                                          | required                                  |
| `JWT_SECRET`                 | JWT signing secret                                                           | required                                  |
| `JWT_SALT_ROUNDS`            | bcrypt cost for password hashes                                              | required                                  |
| `LOCAL_DB_CONNECTION_STRING` | Fallback MongoDB URI                                                         | `mongodb://localhost:27017/mca-placement` |
| `EMAIL_ID`                   | Gmail address that sends the OTP emails                                      | -                                         |
| `EMAIL_PASSWORD`             | Its app password                                                             | -                                         |
| `PORT`                       | Server port                                                                  | 5000                                      |
| `CORS_ORIGIN`                | Allowed browser origin                                                       | `http://localhost:3000`                   |
| `LOG_LEVEL`                  | Log level of the console                                                     | `info`, in production `warn`              |
| `TRUST_PROXY`                | Number of reverse proxies in front of the server                             | -                                         |
| `NODE_ENV`                   | `production` raises the console log level, `test` switches rate limiting off | -                                         |

## 🐳 Docker Support

`docker compose up -d` at the root starts the local MongoDB replica set. It has no password and answers only on this computer. There is no image for
the server.

## 📋 API Response Format

### Success Response

A single record comes back as it is, and a list under its name (`{ "companies": [...] }`). A change answers with the saved record, a message or both:

```json
{
	"message": "Company of Asha updated successfully"
}
```

The authentication routes answer with a list of messages, and `POST /auth/login` adds the token in `data.token`:

```json
{
	"data": { "token": "<token>" },
	"messages": ["Login successful"]
}
```

### Error Response

The HTTP status says what kind of error it is, and the body lists the reasons:

```json
{
	"errors": ["Company not found"]
}
```

Two kinds of answers differ. The limit on write routes sends its 429 as plain text. A request the server cannot read gets a 500 instead of a 400: bad
JSON, no JSON where it is needed, a body over 10 kb, or a broken `%` escape in the path.

## 🔄 Database Connection Flow

1. **Primary**: Attempt MongoDB Atlas connection
2. **Fallback**: Try local MongoDB if Atlas fails
3. **Retry**: Automatic reconnection on disconnection
4. **Monitoring**: Connection status logging

## 📊 Statistics System

The stats system provides:

- CTC metrics
- Company-wise analytics
- Student placement data
- A summary for the home page

## 🛡️ Security Best Practices

- Never commit `.env` files
- Use strong JWT secrets
- Implement input validation
- Enable CORS selectively
- Monitor for security vulnerabilities
- Regular dependency updates

## 📞 Support

For backend-related issues:

1. Check the newest file in `server/logs/`
2. Verify environment configuration
3. Test database connectivity with `/health`
4. Open an issue on [GitHub](https://github.com/MCA-NITW/placemento/issues)

---

**Built with ❤️ for efficient placement management**
