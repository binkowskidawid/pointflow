# @pointflow/auth

<div align="center">
  <p><strong>The source of truth for identity, multi-tenant session authentication, and audit logging.</strong></p>
  <img src="https://img.shields.io/badge/nestjs-11.x-e0234e" alt="NestJS 11" />
  <img src="https://img.shields.io/badge/transport-TCP_/_Kafka-blue" alt="TCP/Kafka Transport" />
  <img src="https://img.shields.io/badge/orm-Drizzle-yellow" alt="Drizzle ORM" />
  <img src="https://img.shields.io/badge/session-Redis-red" alt="Redis Sessions" />
</div>

## 🚀 Overview

The Auth Service is the central identity provider for PointFlow. It manages user accounts, validates passwords through the shared Argon2id helper in `@pointflow/utils`, and creates **stateful Redis sessions** instead of issuing JWTs. Each successful login stores a session in Redis (TTL 7 days) and returns a `csrfToken` for double-submit CSRF protection. It operates in a hybrid mode: responding synchronously to API Gateway requests via TCP and emitting domain events to Kafka when users are registered or updated.

## ✨ Key Responsibilities

- **Identity Provider**: Acts as the single source of truth for user accounts across all tenants.
- **Session Management**: Creates and destroys stateful Redis sessions (`session:{32-byte-hex}`) with a 7-day sliding-window TTL (renewed on every authenticated request).
- **Session Limit**: Enforces a maximum of **5 concurrent sessions per user** via a `user_sessions:{userId}` sorted set; the oldest session is automatically revoked when the limit is exceeded.
- **CSRF Token Issuance**: Generates a per-session `csrfToken` (32-byte hex via `crypto.randomBytes`) returned on login and refreshable via `SESSION.GET_CSRF`.
- **Password Security**: Handles robust password hashing through the shared Argon2id helper from `@pointflow/utils`.
- **Auth Audit Log**: Writes best-effort `LOGIN_SUCCESS`, `LOGIN_FAILED`, and `LOGOUT` events to the `auth_events` CockroachDB table via Drizzle ORM; records include `ipAddress` and `userAgent` from the originating HTTP request (propagated via `RequestMetadata` through the TCP chain).
- **Multi-tenancy**: Ensures strict user isolation per `tenantId` (the same email can exist in different tenants).
- **Event Producer**: Emits `user.created` events to Kafka to synchronize other services (Read Models).

## 🛠️ Tech Stack

- **Framework**: NestJS 11 Microservices (Hybrid: TCP + Kafka)
- **Session Store**: Redis (ioredis) — stateful sessions, 7-day TTL
- **Security**: `@pointflow/utils` shared Argon2id helper, `crypto.randomBytes` for session/CSRF IDs
- **Database**: CockroachDB v25.2.x (Dedicated `pf_auth` database)
- **ORM**: Drizzle ORM `0.45.x` with Postgres.js driver
- **Logging**: Pino (`nestjs-pino`) with pino-seq transport → Seq log viewer

## 🏗️ Development

The Auth Service listens on TCP for internal service communication and connects to Kafka for event broadcasting.

Password hashing is centralised in `packages/utils/src/hashPassword.ts`, so the auth flow and database seed use the same Argon2id parameters.

### 1. Configuration

Copy the `.env.example` file to create your local `.env`.

```bash
cp .env.example .env
```

### 2. Start

```bash
# Start the service in watch mode (from the monorepo root)
pnpm --filter @pointflow/auth run dev
```

Remember to run database migrations from the monorepo root (`pnpm run db:migrate`) before initiating the Auth Service to ensure the `auth_events` audit table exists.

## 📦 Message Patterns (TCP)

| Pattern                 | Payload                                         | Description                                                                   |
| ----------------------- | ----------------------------------------------- | ----------------------------------------------------------------------------- |
| `auth.user.login`       | `{ identifier, password, tenantId, metadata? }` | Validates credentials, creates Redis session, returns `sessionId`+`csrfToken` |
| `auth.session.delete`   | `{ sessionId, metadata? }`                      | Deletes Redis session (logout); `metadata` populates `userAgent`/`ipAddress`  |
| `auth.session.get_csrf` | `{ sessionId }`                                 | Returns `{ csrfToken }` for the given session                                 |
