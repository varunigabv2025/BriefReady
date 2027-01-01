# Production deployment preparation — Vercel + Render

**Status: local preparation only; no changes to GitHub, no cloud services provisioned.** Do not run deployment steps until the maintainer explicitly approves. Current source is the ZIP approved by Varuniga, containing 274 original automated tests and 28 original browser cases. It is not independently established as the prior reported 288/36 workspace. Preserve the rest of the original local environment separately.

## Architecture

Browser → Vercel static hashed assets; same-origin POST /api/* and GET /google/callback → external Render rewrite with an injected server-only secret. Render binds 0.0.0.0 and the provider PORT. Google returns to the frontend's exact HTTPS callback; Vercel proxies it to Render, which verifies state/PKCE and returns a nonce-protected popup message to the exact frontend origin. A successful Google login also creates a signed, HttpOnly application session cookie; quotas use the verified OAuth subject stored server-side, never the browser account ID or Gmail token. Anonymous AI use receives a separate signed opaque guest cookie. No wildcard CORS, no cross-origin browser API fetch or third-party session cookies. Routes use hashes, so no broad SPA rewrite is necessary. Unknown routes are not sent the app. API/callback response caching is disabled. The external rewrite, not a Vercel Function, carries requests; test actual 5 MB media/EML through it before launch.

Development builds still use the loopback server and self-contained HTML. Hosted builds divide code into route/parser/3D chunks. The entrance texture is a pixel-identical lossless WebP (original in checkpoint). Initial 3D loading waits briefly for idle on the hosted landing; navigating inside triggers it immediately, retaining the cinematic experience.

## Environment configuration

Use Node 24 (Blueprint specifies 24.24.0), npm ci, and server-only private environment variables.

| Name | Location | Value/instruction |
|---|---|---|
| NODE_ENV | Render | production |
| PORT | Render automatic | Do not hardcode; uses provided port (local default 5173). |
| HOST | Render optional | 0.0.0.0 in production; local default 127.0.0.1 |
| BRIEFREADY_FRONTEND_ORIGIN | Render | Exact public HTTPS Vercel/custom origin, no trailing slash or path |
| BRIEFREADY_BACKEND_ORIGIN | Both | Exact public HTTPS Render origin, no trailing slash or path |
| BRIEFREADY_PROXY_SECRET | Both | Same cryptographically random 32 bytes encoded as 64 hex characters; do not expose to client |
| GEMINI_API_KEY | Render only | Existing authorized key, enter via secret dashboard |
| GEMINI_MODEL | Render | gemini-3.5-flash-lite (unchanged) |
| GOOGLE_CLIENT_ID | Render only | Google web OAuth client ID |
| GOOGLE_CLIENT_SECRET | Render only | Secret from Google web client |
| GOOGLE_OAUTH_REDIRECT_URI | Render | Exact frontend origin + /google/callback |
| GOOGLE_VAULT_DIR | Render | /var/data/briefready-google, persistent disk required |
| AI_USAGE_DIR | Render | /var/data/briefready-ai, same persistent disk but separate private directory |
| AI_ENABLED | Render | true normally; set false for emergency Gemini shutdown (local opt-out analysis remains available) |
| AI_AUTH_PER_MINUTE / AI_AUTH_PER_HOUR / AI_AUTH_DAILY_BUDGET | Render | Defaults 10 / 60 / 120 per verified Google subject; daily budget is a rolling 24 hours |
| AI_GUEST_PER_MINUTE / AI_GUEST_PER_HOUR / AI_GUEST_DAILY_BUDGET | Render | Defaults 2 / 10 / 20 per signed guest cookie; daily budget is a rolling 24 hours |
| AI_GUEST_IP_PER_HOUR | Render | Default 1200 guest AI requests per server-observed remote address as an additional fallback, not an identity |
| AI_MAX_CONCURRENT | Render | Default 4 simultaneous consented Gemini operations |
| MAX_REQUEST_BODY_BYTES | Render | Default 7,000,000 bytes for all API request bodies |
| GEMINI_MAX_INPUT_BYTES | Render | Default 5,000,000 bytes of input passed to Gemini |
| GEMINI_MAX_OUTPUT_TOKENS | Render | Default 8192 output tokens per Gemini call |
| GEMINI_TIMEOUT_MS | Render | Default 28,000 ms per Gemini call; bounded retries remain enabled |
| AI_AUTH_SESSION_TTL_SECONDS | Render | Default 86400 seconds; fixed application session lifetime, not sliding |
| AI_GUEST_COOKIE_TTL_SECONDS | Render | Default 2592000 seconds |
| HTTP_REQUESTS_PER_MINUTE / HTTP_MAX_CONCURRENT | Render | Default 60 / 8 overall HTTP requests; separate from Gemini limits |
| NODE_VERSION | Render | 24.24.0 (configured in Blueprint) |

Generate the proxy secret privately e.g. `openssl rand -hex 32` on your own terminal and paste into both dashboards. Don't paste it into chat, source, VITE_* environment variables or command history. Frontend builds require only the two Vercel routing variables. Never expose Gemini/Google private credentials with VITE_ prefixes. Local .env is ignored and excluded from deliverables; production start uses process environment only.

Production startup fails for missing credentials, invalid origins, malformed proxy secret, incorrect host binding, invalid model and vault misconfiguration. It verifies vault directory writability, but cannot verify a provider actually mounted durable storage: inspect the Render disk separately. Health is GET /healthz (minimal liveness only, no secret/AI call). A SIGTERM stops accepting connections, drains active requests, closes idle connections, and forces exit after 40 seconds. Configure 45 seconds on Render.

## After approval only — setup sequence

1. Verify the source ZIP checksum, compare with actual local latest code, run all tests including private local live audit, and review the diff from the intended Git branch. Retain both previous code and private vault backups. Do not upload the private .env or any keys. Push only after maintainer authorization.
2. In Render create the Web Service from the approved repo/branch, using render.yaml or matching manual settings. Choose paid single-instance Starter with a persistent disk mounted at /var/data. **Do not choose a free ephemeral instance for Google-encrypted projects.** No persistent Gmail access is stored. Configure npm ci --include=dev && npm run check as build and npm run start:production as start. Health path /healthz. Disable auto-deploy until agreed. Select a stable public origin. Set required variables before starting.
3. In Vercel import the approved repo and choose Vite, Node 24, install npm ci --include=dev, build npm run build:hosted, output dist-hosted. Use the committed vercel.json. Choose stable HTTPS origin; set BRIEFREADY_BACKEND_ORIGIN and BRIEFREADY_PROXY_SECRET server-side in the Production environment. Do not proxy preview deployments to production; use separate staging origins, keys and disk if preview testing is needed. Configure rate/WAF controls and budget limits before allowing general public usage.
4. Google's Cloud Console: enable Gmail API, configure Google Auth Platform branding, audience, consent and Data Access. Use a Web OAuth client, add exact production frontend origin (no path) to authorized JS origins and exact frontend origin + /google/callback to authorized redirect URIs. Retain localhost callback in a separate development OAuth client where possible. Confirm existing testing users. Login requests openid/email only; Gmail requests gmail.readonly independently. No Gmail send or modify and no Google Calendar access. Apply credentials in Render environment. Google Gmail readonly is restricted; public release may require verification/security assessment. Complete applicable Google user data policy obligations and privacy disclosures before external use.
5. Check Render health then HTTPS frontend. Confirm direct backend API denied, foreign Origin denied, API paths return JSON rather than HTML, OAuth callback reaches server, cookie Secure/HttpOnly/SameSite, no cache for private endpoints, static hashed caching, CSP, same-origin network calls, actual provider and 5 MB boundary. Verify restart: active Gmail grant must reconnect; encrypted existing projects must unlock using the same key vault. Verify Google identity and Gmail consent with explicitly authorized synthetic/test account. Verify live Gemini text/media using consent and approved synthetic fixtures; don't use a real mailbox without authorization. Run full 390/768/desktop test matrix on staging.
6. Public launch only after approval, staging tests and policy/budget acceptance. Never use general public traffic as a test.

## Security / durability decisions

- Exact origin POST check plus JSON-only method/body and timing-safe secret comparison. Health intentionally public and generic. Proxy header must be overwritten at edge, never passed through from client. No CORS allowances; OPTIONS denied. External API remains available to guests, but consented AI is charged to a signed guest identity or a verified Google-subject session. Authenticated defaults are 10/minute, 60/hour and 120 per rolling 24 hours; guest defaults are 2/minute, 10/hour and 20 per rolling 24 hours. Guest requests also share a 1200/hour server-observed IP fallback. Return 429 responses include Retry-After. AI concurrency is capped at four requests globally; all HTTP requests remain capped at 60/minute and eight concurrent. Limits are configuration-controlled.
- Auth sessions and AI usage are stored in a transactional SQLite database under AI_USAGE_DIR on Render's persistent disk. Guest/auth cookies are HMAC-signed with a random 32-byte secret stored in that private directory; the database stores HMAC-derived subject and IP keys, usage timestamps, and provider outcome counters, not prompts, email addresses, raw Google subjects, tokens or raw IP addresses. Reservations are committed with SQLite `BEGIN IMMEDIATE` transactions and full synchronous durability before provider work. A process lock prevents two server processes from using the same store directory. Corrupt/unwritable storage, mismatched database/signing-secret files, or a conflicting lock fails closed. Successful and failed provider attempts are counted, including bounded retries, but no dollar cost is inferred.
- This quota store is for the current single-instance Render service only. Render's persistent disk and `numInstances: 1` are required. The SQLite database is not distributed across independent volumes/replicas; do not scale horizontally or remove the disk. If deployment topology changes, first replace this store with a transactional shared quota service and verify atomic multi-instance reservations. The guest IP fallback uses Vercel's server-forwarded client address when the trusted proxy request passes validation; it is intentionally secondary and must not be interpreted as a unique-person identity.
- Before public traffic, configure Google Cloud Billing budgets and alert notifications for the project, review Gemini API/model-specific request quotas, and set provider-side quota ceilings appropriate to the backend caps. Budgets are alerts and may not immediately stop usage. Test notifications and emergency shutdown. Application accounting records requests/provider attempts, not token-priced monetary cost; inspect provider-reported usage and current pricing separately before estimating spend.
- Upload max 5 MB decoded; request max 7,000,000 bytes. Base64 must validate; existing image/audio/video type signatures, consent, document parser limits and semantic/private URL masking preserved. These are not full malware scans or deep media validation. Media content itself is sent unmasked with opt-in; do not supply sensitive media. API abort/deadline 35s; Gemini deadline 28s; OAuth SDK waits capped, Gmail HTTP 12s per call. SDK timeout races do not guarantee upstream cancellation.
- OAuth state and PKCE verifier held in memory for five minutes; state cookie bound to popup flow, consumed once, Secure in production. Google application login sessions are separate from Gmail sessions; server quotas validate the signed HttpOnly application cookie against the persistent server session and use the verified subject. Guest identity cookies are opaque, signed, HttpOnly, SameSite=Lax and Secure in production. Gmail handle and independent HTTP-only cookie remain unchanged, scopes verified and no refresh token retained. Access deadline capped at five minutes and provider expiry; repeated searches and message imports do not extend it. Explicit disconnect, leaving the request composer, restart or expiry clears the in-memory grant. Closing and reopening the import dialog does not disconnect. Remote Google consent is not revoked automatically. The browser gets only selected raw message, subject metadata limited to six. Concurrent mail sessions in the same browser may require reconnecting. Cookie is first-party; real proxy/TLS behavior must be tested.
- Encrypted browser projects use the existing per-account 32-byte server key file; file permission 0600, directory intended 0700, per-sub SHA256 naming. Single instance with disk preserves keys across restart. Back up vault privately and securely, not in this ZIP or Git. Projects still in IndexedDB (not cloud sync). Disk loss can strand encrypted browser projects. Export portable backups; never delete/rotate keys indiscriminately. Test filesystem permissions in Render; enforce operator access restrictions. Shared ephemeral state storage is not necessary for one instance and no refresh tokens are stored. Multi-instance deployment requires shared encrypted key management and TTL-based session/state storage and distributed limits. Do not horizontally scale this Blueprint.
- Do not log request bodies, OAuth callbacks (including query parameters), bearer handles or upstream secrets; check Render/Vercel access log policy and retention. Media/source/benchmark data not stored on server by app. API error messages intentionally generic; existing frontend masks text but best-effort not a guarantee. No credentials or private data in analytics.
- Headers configured for static/app and API/callback; strict no-referrer/nosniff/frame denial, HSTS, restrictive CSP, worker scope for PDF parsing. Inline styles remain necessary for approved visuals. Offline single-file requires inline scripts. Popup callback has its own nonce CSP. Verify all headers at actual hosting, including OAuth cookie passthrough and CSP.

## Local reproduction and rollback

1. npm ci; npm run check; npm run lint; npm test; npm run build; npm run build:hosted; npm run test:production.
2. npm start and node tests/http.mjs (set BRIEFREADY_TEST_NO_KEY=1 with intentionally keyless server). npm run e2e -- --workers=1; use OFFLINE=file:///absolute/path/dist/index.html for standalone. Install local Playwright Chromium; CHROME_PATH is optional.
3. Hosted preview requires local backend at port 5174 with BRIEFREADY_FRONTEND_ORIGIN=http://127.0.0.1:5173 and normal local mode. In another terminal node scripts/hosted-preview.mjs. Run npm run e2e and npx playwright test --config playwright.production.config.ts against port 5173. This approximation serves configured CSP/assets and forwards requests; it isn't a real Vercel rewrites validation.
4. With authorized private .env, npm run gemini:smoke and npm run gemini:audit. Do not infer success from synthetic tests.
5. To roll back locally extract the original checkpoint to a clean folder and verify SHA-256, npm ci, rebuild. Keep original private .env and vault separately; don't overlay changed files. For hosting rollback after actual approval/deployment, use prior Vercel Deployment + Render code deploy, maintain exact same callback origin and keep disk; check compatibility before restoring an older vault backup. Never delete disk; verify unlock/consent and health again.

## Provider references (reviewed configuration docs)

- https://vercel.com/docs/project-configuration/vercel-json
- https://vercel.com/docs/routing/rewrites
- https://render.com/docs/blueprint-spec
- https://render.com/docs/health-checks
- https://render.com/docs/disks
- https://developers.google.com/workspace/gmail/api/auth/scopes
