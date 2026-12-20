# Security & Threat Model — Mess Gap

| Threat | Mitigation Implemented |
|---|---|
| SQL Injection | 100% parameterized `better-sqlite3` prepared statements; no string-interpolated SQL. |
| Cross-User Data Access | Every query scopes by `req.studentId` derived from HMAC-SHA256 hashed HTTP-only cookie (`mg_session`). |
| Unconfirmed / Accidental Orders | `POST /api/orders` enforces Zod `confirmedByUser: z.literal(true)` and UI requires explicit checkbox confirmation. |
| Input Tampering | Strict Zod schema validation on all `POST`/`PUT`/`PATCH` payloads. |
| Credential Leakage | Swiggy OAuth PKCE `code_verifier` and `access_token` are stored exclusively in backend memory, never in browser storage or API responses. |
| XSS / Clickjacking / Abuse | `helmet` CSP headers, `express-rate-limit` (400 req / 15 min on `/api`), and safe production error handler (no stack traces). |
