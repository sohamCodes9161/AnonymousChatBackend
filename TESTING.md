# Testing

```bash
npm test                 # everything
npm run test:unit        # fast, no database
npm run test:integration # boots an in-memory MongoDB replica set
```

- **Unit tests** (`tests/unit`) – token/JWT/password utilities, validation schemas, presence tracking, socket handshake auth, error envelope, Cloudinary media-ref helpers.
- **Integration tests** (`tests/integration`) – real Express app (Supertest) and real services against `mongodb-memory-server` running as a **replica set**, so the multi-document transactions the app uses are exercised for real:
  - auth: register/login, refresh-token rotation, reuse detection, lockout, no username enumeration
  - Incognito: idempotent start, one-active-session constraint, hard-delete on end, media purge, grace period
  - messaging: membership checks, idempotent `clientMessageId` sends, incognito tagging

The first integration run downloads a `mongod` binary (cached afterwards). No real secrets or external services are needed. CI (`.github/workflows/ci.yml`) runs both suites on every push and pull request.
