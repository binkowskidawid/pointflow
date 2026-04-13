# Changelog

All notable changes to PointFlow are documented here.

Format follows [Keep a Changelog](https://keepachangelog.com/en/1.0.0/).
PointFlow adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [Unreleased]

### Security

- **[HIGH] CSRF token rotated automatically every hour** — `SessionAuthGuard` checks `csrfRotatedAt`; if older than 1 hour, generates new `randomBytes(32)` token, persists it with `KEEPTTL` (preserving remaining session TTL), and returns the new value in the `X-CSRF-Token` response header; frontend must read this header and update its stored token
- **[HIGH] Absolute session age cap of 7 days** — `SessionData` now stores `createdAt` (Unix ms, set once at login); `SessionAuthGuard` rejects and deletes any session where `Date.now() - createdAt > 7 days`, regardless of sliding-window activity; prevents indefinitely-lived sessions for continuously active users
- **[MEDIUM] Session inactivity timeout reduced from 7 days to 1 hour** — Redis `SESSION_TTL_SECONDS` changed to `3600`; idle sessions now expire after 1 hour of inactivity; cookie `maxAge` remains 7 days (`MAX_SESSION_AGE_SECONDS`) so the browser does not purge the cookie prematurely
- **[MEDIUM] Sliding window now updates `user_sessions` sorted set score atomically** — `SessionAuthGuard` uses a Redis pipeline to run `EXPIRE` + `ZADD user_sessions:{userId} <now> <sessionId>` on every authenticated request; `enforceSessionLimit` evicts truly inactive sessions instead of the oldest-by-creation sessions
- **[MEDIUM] `rotateCsrfToken` updates `csrfRotatedAt` timestamp** — `SessionRepository.rotateCsrfToken` sets `csrfRotatedAt: Date.now()` in the session payload alongside the new token; prevents re-rotation on every request after the first rotation
- **[LOW] `SessionData` extended with `createdAt` and `csrfRotatedAt` fields** — `packages/types` `SessionData` interface updated; `createSession` parameter type narrowed to `Omit<SessionData, 'csrfToken' | 'createdAt' | 'csrfRotatedAt'>` — repository is the single source of these timestamps

- **[HIGH] Logout endpoint now requires active session** — removed `@Public()` from `POST /auth/logout`; unauthenticated callers receive `401` instead of being able to evict arbitrary sessions via a session ID
- **[HIGH] GET /csrf hardened with `X-Requested-With` check** — browser passive requests (navigations, `<img>` prefetch) can no longer trigger CSRF token issuance; header `X-Requested-With: pointflow` is required
- **[HIGH] sessionId validated against regex before Redis lookup** — `^[a-f0-9]{64}$` applied in `SessionAuthGuard` and `cookie.util.ts`; malformed values are rejected without touching Redis (prevents potential key injection)
- **[HIGH] `ipAddress` and `userAgent` now captured in auth_events audit log** — `RequestMetadata` propagated through the full chain: HTTP request → API Gateway → TCP message → Auth Service → `auth_events` CockroachDB table; previously always `null`
- **[MEDIUM] Sliding window session TTL** — `SessionAuthGuard` calls `redis.expire(sessionKey, 604800)` on every successful authenticated request; idle sessions still expire after 7 days, but active sessions renew automatically
- **[MEDIUM] Max 5 concurrent sessions per user** — `SessionRepository` maintains a `user_sessions:{userId}` sorted set (score = creation timestamp); when the limit is exceeded the oldest session is automatically revoked; prevents unbounded session accumulation
- **[MEDIUM] Frontend logout sends `X-CSRF-Token` header** — `logoutSession()` in `apps/web` now fetches the stored token and includes it in the `DELETE /auth/logout` request; `clearSession()` always runs in `finally` for resilience
- **[MEDIUM] `SessionData` type unified in `@pointflow/types`** — removed local duplicate in `session.repository.ts`; single source of truth exported from the shared types package
- **[LOW] `csrfToken` and `sessionId` added to Pino redaction list** — both values are now masked as `[REDACTED]` in all log output across API Gateway
- **[LOW] `parseCookie` extracted to shared `cookie.util.ts`** — eliminated duplication between `SessionAuthGuard` and `auth.controller.ts`; both helpers (`parseCookie`, `isValidSessionId`) tested from a single location

- **[CRITICAL] Replaced stateless JWT auth with stateful Redis session auth** — `accessToken`/`refreshToken` removed entirely; login now stores a session in Redis (key `session:{32-byte-hex}`, TTL 7 days) and returns a `csrfToken` in the response body; session cookie `pointflow_session` is HttpOnly + SameSite=strict; revocation is immediate (delete Redis key)
- **[HIGH] Added CSRF double-submit cookie protection** — `SessionAuthGuard` in API Gateway performs `timingSafeEqual(csrfFromRedis, csrfFromHeader)`; constant-time comparison eliminates timing oracle attacks
- **[HIGH] Added auth event audit log** — `auth_events` table in CockroachDB (Drizzle ORM) records `LOGIN_SUCCESS`, `LOGIN_FAILED`, and `LOGOUT` events with `userId`, `tenantId`, `ipAddress`, `userAgent`, `sessionId`; writes are best-effort (never block the main request)

### Added

- **Seq structured log viewer** — `datalust/seq:latest` single container in `infrastructure/docker-compose.yml`; UI at `http://localhost:5340`, CLEF ingestion at `http://localhost:5341`; `SEQ_URL` added to `turbo.json globalEnv`
- **`pino-seq` transport in all 4 NestJS services** — `api-gateway`, `auth`, `loyalty-engine`, and `notifications` stream structured JSON logs to Seq via `pino.multistream`; pino-pretty stream retained for local terminal output; ESM-only `pino-seq` loaded via `Function('return import("pino-seq")')()` to survive TypeScript CJS transpilation
- **`SessionRepository`** (`services/auth/src/session/session.repository.ts`) — creates, retrieves, and deletes Redis sessions; `sessionId` and `csrfToken` generated with `crypto.randomBytes(32).toString('hex')`
- **`SessionAuthGuard`** (`services/api-gateway/src/auth/session-auth.guard.ts`) — replaces `JwtAuthGuard`; reads `pointflow_session` cookie, fetches session from Redis, validates `X-CSRF-Token` header; respects `@Public()` decorator via `Reflector`
- **`RedisModule`** (`services/api-gateway/src/redis/redis.module.ts`) — `@Global()` ioredis client module for API Gateway, mirroring auth service Redis configuration
- **`auth-events` Drizzle schema** — new table added to `packages/drizzle-schemas/src/auth-events.schema.ts` and exported from package index
- **`SESSION.DELETE` and `SESSION.GET_CSRF` message patterns** — added to `AUTH_MESSAGES` in `@pointflow/contracts`

### Removed

- **Stateless JWT token issuance** — `JwtModule`, `TokenRepository`, Redis refresh token store, `AUTH_REFRESH_SECRET`, `AUTH_REFRESH_TOKEN_TTL_SECONDS` removed from auth service
- **`/api/v1/auth/refresh` endpoint** — no longer needed; session lifetime managed via Redis TTL
- **`PassportModule`, `JwtStrategy`, `JwtAuthGuard`** — removed from API Gateway; replaced by `SessionAuthGuard`
- **`accessToken` and `refreshToken`** — removed from `LoginResponseDto` in `@pointflow/contracts`; replaced by `sessionId` + `csrfToken`
- **`USER.REFRESH` and `USER.LOGOUT` message patterns** — removed from `AUTH_MESSAGES`

### [CRITICAL] Customer Portal — phone number moved from URL querystring to POST body\*\* — `GET /public/loyalty/card-status?phone=...` replaced with `POST /public/loyalty/card-status` with `@Body()`; phone (PII) no longer appears in server logs, browser history, Referer headers, or analytics pipelines

- **[CRITICAL] Added `CheckCardStatusDto` validation on public portal endpoint** — `@IsString @MinLength` guards via `class-validator` ensure malformed requests return `400` instead of an unhandled `TypeError` with stack trace in the `500` response body
- **[CRITICAL] Removed `passwordHash`, `twoFactorSecret`, `twoFactorEnabled` from `UserCreatedEvent`** — sensitive fields no longer published to Kafka or stored in downstream service databases (`loyalty-engine`, `notifications`); services use a `PASSWORD_HASH_PLACEHOLDER` sentinel for required NOT NULL columns
- **[CRITICAL] Fixed IDOR in loyalty endpoints** — `tenantId` extracted exclusively from JWT payload; request-supplied tenant values ignored entirely
- **[HIGH] Replaced `Math.random()` with `crypto.randomBytes()`** in `generateLoyaltyCardCode` — cryptographically secure RNG for all loyalty card codes
- **[HIGH] Replaced bcrypt with Argon2id** — stronger password hashing for auth and seed flows with modern password hashing defaults
- **[HIGH] Removed PII from JWT access token payload** — `email` and `name` no longer embedded; payload is `{ sub, role, tenantId }` only
- **[HIGH] Added global rate limiting** — `@nestjs/throttler` enforces 100 req/min per IP across all API Gateway routes
- **[HIGH] Added Redis-backed account lockout** — 5 consecutive login failures trigger a 1-hour block per `userId`; counter resets on successful login
- **[HIGH] Changed `SameSite` cookie attribute to `strict`** — refresh token cookie no longer sent on cross-site navigations
- **[HIGH] Synced frontend password validation with backend** — Zod schema updated to `min(12)` + uppercase, lowercase, digit, and special character requirements; `<FormDescription>` added to communicate requirements to users
- **[MEDIUM] Added Helmet middleware** to API Gateway — enforces `Content-Security-Policy`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `HSTS`, and `Referrer-Policy`
- **[MEDIUM] Added security headers** to Next.js via `next.config.ts` — CSP, X-Frame-Options, HSTS, X-Content-Type-Options, Referrer-Policy, Permissions-Policy
- **[MEDIUM] Added Pino log redaction** — `password`, `passwordHash`, `token`, `refreshToken`, `secret`, `twoFactorSecret` masked as `[REDACTED]` before any log output
- **[MEDIUM] Added structured security audit logging** — `LOGIN_SUCCESS`, `LOGIN_FAILED` (reason in log only, never in response), `TOKEN_REFRESH`, `TOKEN_REFRESH_FAILED`, `LOGOUT` emitted as Pino JSON events with `userId` and `tenantId`
- **[MEDIUM] CORS multi-origin whitelist** — origin callback with reject-by-default replaces single `CORS_ORIGIN` string; configured via `CORS_ORIGINS` env var (comma-separated list)
- **[MEDIUM] Server-side cookie forwarding** — `api-server.ts` forwards the `Cookie` header on SSR fetch calls via `next/headers`, enabling authenticated Server Component requests
- **[LOW] TCP microservices bind to `127.0.0.1`** — `auth` and `loyalty-engine` TCP transports no longer listen on all network interfaces; overridable via env for container deployments
- **[LOW] Fixed user enumeration vulnerability** — `login` returns identical `"Invalid credentials"` for both unknown-user and wrong-password cases; internal reason preserved in audit log only
- **[LOW] Fixed `getApiErrorMessage` array handling** — `extractSafeMessage()` processes `string[]` from NestJS `ValidationPipe`; `SAFE_MESSAGE_PATTERN` extended to allow `-`, `:`, `;`
- **[LOW] Fixed `ReactQueryDevtools` leaking into production bundle** — replaced bare `import()` with `React.lazy()` + `<Suspense>`; renders as `() => null` outside `development` environment
- **Verified `.env` files absent from git history** — `git log --all -- "*.env"` confirms no sensitive env files were ever committed

### Added

- **Customer Portal** — unauthenticated self-service page at `/{slug}` (dynamic Next.js route) where customers check their points balance, tier, and visit history using card code + phone number without any login
- **Public tier progress card** — real-time progress bar computed from `TIER_THRESHOLDS` and `NEXT_TIER` constants; shows `{n} pts to {NextTier}` or "Highest tier achieved!" for Diamond members
- **`packages/types` — `PublicCardView` and `PublicVisit` types** — minimal safe projection of card data for the public portal (no internal IDs, no operator data)
- **`packages/contracts` — `CheckCardStatusDto`** — shared DTO with `@IsString @MinLength` guards consumed by API Gateway's public endpoint
- **`services/loyalty-engine` — `TenantsRepository` and `TenantsModule`** — resolves tenant UUID from URL slug, enabling human-readable portal URLs
- **`services/loyalty-engine` — `resolvePublicCard` in `CardsService`** — fetches card by code+phone within the correct tenant, returns last 10 visits; throws generic `NotFoundException` on any mismatch (anti-enumeration)
- **`apps/web` — `publicApiClient`** — unauthenticated Axios instance (no JWT interceptors) for portal requests
- **`react-hook-form` + `zod` integration** — Refactored all dashboard forms (Card Registration, Visit Logging, Staff Creation) to use standardized schema-based validation and state management.
- **Tailwind CSS 4.0 `@theme` compatibility** — Manually defined Shadcn UI CSS variables (e.g., `--destructive`) in `globals.css` to fix invisible error messages in Tailwind 4 projects.
- **Form UX Hardening** — Disabled native HTML5 validation via `noValidate` to allow Zod-driven error reporting under input fields.
- **Improved Phone Input UX** — Switched phone fields to `inputMode="numeric"` and `type="text"` to ensure proper mobile keyboard behavior and clean Zod transformations.
- **Real-time Dashboard Stats** — Migrated stat cards to use specialized `cardsApi` and `visitsApi` endpoints with proper error handling and loading states.
- Monorepo foundation with Turborepo 2.8.12 and pnpm 10.x
- Shared TypeScript configurations: `base`, `nextjs`, `nestjs`
- Shared ESLint configuration (`@pointflow/eslint-config`)
- Project structure: `apps/`, `services/`, `packages/`, `infrastructure/`
- `@pointflow/contracts` — shared TypeScript contracts package for inter-service DTOs and Kafka event types (`PointsEarnedEvent`, `CreateVisitDto`, `CardTier`, `Currency`)
- `@pointflow/types` — pure domain models (`Visit` with `PromotionSnapshot` SettingSnapshot pattern, `LoyaltyCard`)
- `services/api-gateway` — Central entry point for all frontend requests, translating HTTP/REST to internal TCP/RPC.
- `apps/web` — Updated to use central `apiClient` and `API_ROUTES` for better maintainability.
- `@pointflow/drizzle-schemas` — Drizzle ORM schemas for `visits` and `loyalty_cards` tables with typed JSONB column
- Initial database migration `0000_icy_bedlam.sql` for CockroachDB v25.2
- `infrastructure/docker-compose.yml` — CockroachDB v25.2.13 single-node dev setup with health check and persistent volume
- Code quality toolchain: Prettier 3.x, Husky 9.x pre-commit hooks, lint-staged
- GitHub Actions CI pipeline (`quality` + `build` jobs, Node 24, pnpm 10)
- GitHub branch-protection rules: required CI check, required code review, auto-delete on merge
- `services/loyalty-engine` — NestJS 11.1.16 HTTP service with `VisitsModule` (full request-to-persistence flow)
- `PointsCalculator` — domain logic service with comprehensive unit tests (vitest)
- `DatabaseModule` — Drizzle ORM integration using `postgres.js` driver for optimized CockroachDB performance
- `nestjs-pino` integration — enterprise-grade JSON logging with `pino-pretty` development support and conditional sensitive data (body) logging
- Custom migration runner (`packages/drizzle-schemas/src/migrate.ts`) to handle CockroachDB's specific DDL and introspection behaviors
- Monorepo root aliases for `db:generate` and `db:migrate` (pnpm filter shortcuts)
- Professional Design System with emerald-accented dark theme using Tailwind CSS 4.0 tokens
- Hand-crafted UI component library (Button, Card, Badge, Input, Label, Separator, Skeleton, Table, Toaster)
- Responsive Dashboard Layout with persistent Sidebar (desktop) and Hamburger Drawer (mobile)
- Automated Navigation with active state detection via `usePathname`
- `CheckCardView` implementation using `@tanstack/react-query` for asynchronous visit history fetching
- `RegisterVisitView` with `useMutation` and intelligent cache invalidation (Syncs visit history instantly)
- Centrally managed Constants for navigation (`navItems.tsx`, `bottomItems.tsx`)
- Centralized `loyaltyEngineClient` (Axios) with response interceptors for standardized error logging
- Enabled CORS in NestJS `loyalty-engine` for local development (port 3000 -> 3001)
- Local Docker Compose infrastructure: Apache Kafka 4.2 in KRaft mode, Kafka UI, and MailHog.
- Dictionary for Kafka topics (`topics.ts`) and completely revised typed event structures (`PointsAwardedEvent`, `TierChangedEvent`) within `@pointflow/contracts`.
- API Gateway microservice skeleton (`@pointflow/api-gateway` in NestJS 11) acting as the single HTTP entry point on port 3001.
- **Advanced Card Resolution**: Introduced `resolveCard` in `loyalty-engine` to identify cards by UUID, code, phone, or email.
- **Phone Normalization**: Implemented 9-digit suffix matching for phone numbers in `CardsRepository`.
- **New `@pointflow/utils` package**: Dedicated package for shared business utilities like `generateLoyaltyCardCode`.
- **Modular Cards Logic**: Refactored `loyalty-engine` to have a standalone `CardsModule`.
- **Tenant-Aware Queries**: Updated API Gateway and Frontend to ensure `tenantId` is consistently passed for secure data isolation.
- **Notifications Service**: Scaffolded and implemented a new NestJS Kafka consumer service (`notifications`) responsible for handling email dispatches.
- **MailHog Integration**: Wired up the `notifications` to use `nodemailer` for sending Welcome Emails locally via MailHog.
- **Hybrid Microservice**: Transformed the `loyalty-engine` into a Hybrid app capable of processing both synchronous TCP commands (via API Gateway) and asynchronous Kafka events (e.g. `USER_CREATED`).
- **Data Simulator**: Introduced `scripts/simulate-user-created.ts` to mock Kafka events coming from Auth Service without actually deploying Auth Service yet.
- **Materialized Views**: Added a Read Model via `UsersRepository` in `loyalty-engine` reacting to the `USER_CREATED` topic, synchronizing essential user info for internal processes.
- **Point Accumulation System**: Integrated dynamic point calculation upon visits in `loyalty-engine` emitting explicit `PointsAwardedEvent` messages to Kafka.
- **Dashboard Visibility**: Exposed `cardCode` on visit records within the `app/(dashboard)` views of the `web` frontend app.
- **Auth Service**: Implemented the core Identity Provider service (`auth`) in NestJS 11 with hybrid TCP/Kafka communication.
- **Identity Schema**: Updated `users` table with `passwordHash`, `role`, and `tenantId` (Multi-tenant scoped unique email).
- **DTO Validation**: Converted all shared contracts (`CreateUserDto`, `CreateVisitDto`, `CreateLoyaltyCardDto`) to classes with `class-validator` decorators.
- **Secure Password Hashing**: Integrated `Argon2id` in `AuthService` for one-way password hashing before persistence.
- **Gateway Auth Integration**: Connected `api-gateway` to `auth` service via TCP and exposed `/api/v1/auth/register` and `/api/v1/auth/ping` endpoints.
- **Frontend Auth Client**: Added `authApi` and `API_ROUTES.AUTH` constants to `apps/web` for frontend-to-backend authentication flow.
- **Global DB Scripts**: Updated `db-migrate-all` and `db-seed-all` to include the new `pf_auth` database.
- **Notifications Data Isolation**: Implemented a standalone user repository within `notifications` reacting to `USER_CREATED` to hold contact profiles securely for email dispatches.
- **JWT Login Flow**: Implemented complete `/auth/login` endpoint in `auth` service — validates credentials with `Argon2id`, issues short-lived access token (15m) and long-lived refresh token (7d) signed with separate secrets (`JWT_SECRET` / `JWT_REFRESH_SECRET`).
- **Redis Token Repository**: `TokenRepository` in `auth` service stores refresh tokens as `refresh_token:{userId}:{sha256(token)}` with 7-day TTL. Supports token existence check, rotation, and explicit revocation on logout.
- **Token Rotation**: On each `POST /auth/refresh`, the old refresh token is deleted from Redis and a new pair issued — prevents replay attacks.
- **HttpOnly Refresh Cookie**: Refresh token delivered exclusively via `Set-Cookie` with `HttpOnly`, `SameSite: lax`, `Path: /api/v1/auth`. `Secure` flag enabled in production. Never accessible from JavaScript.
- **`LoginDto`**: New shared contract in `@pointflow/contracts` with `class-validator` decorators for `tenantId`, `email`, `password` fields.
- **JwtStrategy**: Passport JWT strategy in `api-gateway` validates `Authorization: Bearer` header and extracts `{id, email, tenantId, role, name}` into `req.user` for downstream use.
- **Global JwtAuthGuard**: All `api-gateway` routes protected by default via `APP_GUARD` DI token — deny-by-default security model.
- **`@Public()` decorator**: `SetMetadata`-based decorator for explicit opt-out from JWT guard on public endpoints (`login`, `register`, `refresh`, `logout`, `ping`).
- **Frontend Session Management** (`apps/web/src/lib/auth/session.ts`): In-memory access token store using module-level variable + `useSyncExternalStore`. Includes `bootstrapSession()` for silent session restore on app start and deduplication of concurrent refresh calls via shared `Promise`.
- **Axios Interceptor with 401 Retry**: Request interceptor attaches `Authorization: Bearer` from in-memory token. Response interceptor transparently retries failed requests after silent token refresh on 401.
- **Login Page** (`apps/web/src/app/(auth)/login/page.tsx`): Full login form with `tenantId`, `email`, `password`. On success: `setSession(accessToken)` + `router.replace('/')`.
- **AuthGate component**: Client component that reads auth state and redirects unauthenticated users to `/login`. Used in `(dashboard)/layout.tsx` to protect all dashboard routes.
- **AuthBootstrapper component**: Fires `bootstrapSession()` on app mount — restores JWT session from HttpOnly cookie without user interaction.
- **RolesGuard** and `@Roles()` in the API Gateway for role-based access control on staff-only routes.
- **Staff Access UI**: Added dashboard screens for managing access, including `/settings/users/new`.
- **Tenant-Aware Flow**: Kept `tenantId` consistent across login, visit registration, and card lookup screens.

### Fixed

- **DTO Validation Support**: Enabled `experimentalDecorators` and `emitDecoratorMetadata` in `packages/contracts/tsconfig.json` to support `class-validator` in the shared package.
- **UUID Parsing Errors**: Resolved `RpcExceptionsHandler` errors where identifiers (phone/code) were incorrectly treated as UUIDs by the database.
- **Frontend Loading State**: Resolved `UND_ERR_HEADERS_TIMEOUT` by correcting API URLs and mapping to the new API Gateway port.
- **Microservices Routing**: Fixed 404 errors by properly registering controllers in the Gateway's `LoyaltyModule`.
- **Logger Wildcards**: Updated `nestjs-pino` configuration to support Express 5.0 route path syntax.
- **Kafka Topic Syntax Issues**: Addressed `INVALID_TOPIC_EXCEPTION` by updating string message patterns in `@pointflow/contracts` to avoid colons (`:`) resulting in safe "dot" notations (e.g. `loyalty.visit.create`).
- **Conflict of Kafka ClientIDs**: Established distinct Kafka Client IDs per server connection by separating standard `-client` and `-server` suffixes defined in environment configuration to avoid internal connection resets.
- **Unique Constraint Restarts (Poison Pills)**: Demonstrated KafkaJS robust error recovery — correctly processing automatic retries and delaying restarts upon catching Drizzle DB `UNIQUE KEY` exceptions, instead of silently dropping data.
- **Logout Flow Stability**: Improved logout error handling and loading state so failed logouts do not trigger false-positive redirects.
- **Gateway Logout Guarding**: Prevented empty logout responses from surfacing as `EmptyError` in `POST /auth/logout`.
- `packages/drizzle-schemas` build output: included `rootDir` and corrected `package.json` exports to support both ESM and CJS NestJS runtime requirements
- CockroachDB/Drizzle compatibility: switched from `drizzle-kit push` to file-based migrations via `postgres.js` to avoid `regtype[]` parsing errors during DB introspection
- `vitest` CI stability: added `--passWithNoTests` flag to prevent job failures in packages without test files
- `turbo.json`: `typecheck.dependsOn` changed from `^typecheck` to `^build` to ensure `dist/*.d.ts` files exist before cross-package TypeScript resolution
- `loyalty-engine` testing: added `vitest.config.ts` to exclude `dist/` folder, resolving CommonJS/ESM import conflicts during test runs

### Changed

- **Microservice Communication**: Switched `loyalty-engine` from HTTP to TCP (Transport.TCP).
- **Frontend API Architecture**: Introduced `apiClient` (Axios) and `serverFetch` (Next.js Server Component helper) with centralized `API_ROUTES`.
- **Financial Precision**: Switched `visits.amount_spent` from `real` to `integer` (cents) to ensure 100% precision in financial calculations.
- `PointsCalculator`: Updated logic and unit tests to operate on cents (smallest currency unit).
- **Toolchain Upgrade**: Updated ESLint to v10, `typescript-eslint` to v8.56.1, and `turbo` to v2.8.14 across the workspace.
- **Security**: Moved from using `root` database user to a dedicated `pointflow_user` with restricted permissions.
- **Node.js Types**: Enforced `@types/node` at `^24.x` to strictly match the Node.js 24 LTS runtime strategy.
- **Auth UX**: Reworked logout and navigation state to use sidebar-based logout instead of bottom navigation items.
- **Tenant Context**: Refined `tenantId` handling in login, card lookup, and visit registration flows to keep tenant-scoped data consistent.
- **RBAC Flow**: Introduced role-aware auth state and guarded staff management routes in the gateway and frontend.

---

<!-- New releases are prepended above this line -->
