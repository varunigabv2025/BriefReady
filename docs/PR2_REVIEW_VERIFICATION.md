# BriefReady PR #2 — targeted review verification

Scope: follow-up to the documentation reconciliation commit `da200e63b7e01ccc6ef09e8ec0f079b5c59b6561` on production/gemini-verified. The original archive SHA-256 and application synchronization commit are retained in [production verification](PRODUCTION_VERIFICATION.md). The review-fix working tree is a later revision; it is not byte-identical to the original ZIP.

## Implemented findings

- **Storage disclosure:** `src/core/account.ts` and `src/core/storage.ts` already encrypt saved account projects and recovery copies using AES-GCM with a 256-bit key and per-record random IV; guest records remain readable IndexedDB envelopes with a checksum, not encryption. Local account keys derive from the password using PBKDF2, and Google account keys come from the separate private server vault after identity verification. The account dialog now explicitly describes both modes, browser-data loss, and readable backup files. The encryption implementation and sign-in/account behavior are unchanged.
- **Gemini fallback:** application-level 429 requests retain their existing response/Retry-After and quota accounting. Provider HTTP 429 and HTTP 503, timeout, configuration and unverified-response cases retain distinct sanitized local-mode labels. The UI distinguishes general HTTP backpressure from the application's Gemini request limit and the provider's rate limit; it explicitly states when local rules rather than Gemini were used. Local analysis keeps the submitted text and parsed attached sources. Retry is still user-initiated with consent confirmation and existing backend limits; failed retry leaves the saved project in place. Existing bounded provider retries/accounting and all seven engines are unchanged. No raw upstream response is copied to a saved brief.
- **Continuous integration:** `.github/workflows/verify.yml` uses Node 24 and `npm ci --include=dev` with two jobs. The first runs configured TypeScript, lint, automated tests, standalone and hosted builds and all four HTTP/abuse commands. The browser job installs Chromium/dependencies, builds both modes and runs `scripts/verify-browser.mjs` on isolated local ports/temporary usage storage, plus standalone file mode. Both jobs have read-only contents permission, no persisted checkout credentials, no live provider credentials or deploy actions, and fail on unsuccessful commands. Triggers: pushes to production/gemini-verified and pull requests targeting main. This is local verification of the commands; remote Actions execution is separate.

## Actual local results

Node 24.24.0, npm 11.21.3, Chromium 158.0.8127.0. No actual Gemini, Google OAuth or Gmail credential used.

| Check | Result |
| --- | --- |
| npm ci --include=dev | Passed (192 packages) |
| npm run check | Passed |
| npm run lint | Passed (configured correctness checks) |
| npm test | 320/320 across 18 files (306 prior + 14 new) |
| npm run build | Passed |
| npm run build:hosted | Passed |
| npm run test:abuse | Passed |
| npm run test:production | Passed |
| BRIEFREADY_TEST_NO_KEY=1 npm run test:http | Passed |
| npm run test:http-isolation | Passed |
| Hosted browser suite | 28/28 passed |
| Standalone browser suite | 28/28 passed |
| Hosted production/analysis-status browser scenarios | 11/11 passed (2 existing + 9 new) |

The build retained the existing non-fatal Zod annotation and hosted chunk-size warnings. The new automated tests exercise mocked SDK HTTP errors and bounded retries, timeout, missing configuration, successful mocked extraction, stable status classification, local fallback and source preservation. The hosted browser suite uses explicit synthetic API responses to check 429/503/504, provider fallback modes, successful Gemini status, manual retry and saved documents. The pre-existing account scenario now checks the disclosure and the encrypted shape of an actual IndexedDB account record.

## Security boundaries and pending verification

All 67 browser executions passed (28 hosted + 28 standalone + 11 hosted production, including 9 new); no skipped or failed browser cases. Credential-pattern scanning of all 176 tracked files reported zero matches, and the tracked-path audit found no prohibited artifacts.

No changed privacy filters, OAuth scopes, Gmail five-minute access expiry, model configuration, quota numbers, session/account encryption, engine logic, deployment config or shared teammate contracts. No private environment files, credentials, real mailbox content, held-out benchmark data, build outputs or dependency directories are added. A credential-pattern scan is not a guarantee against every possible secret.

Real OAuth authorization, Gmail mailbox import, credentialed Gemini calls against the exact review-fix commit, Vercel-to-Render routing, deployed HTTPS cookies, Render disk recovery and cross-instance quota behavior remain unverified. Gmail and provider tests are synthetic/mocked except for the earlier separately documented local live audit. Single-instance deployment remains required. CI does not deploy, merge or run live provider calls; local and remote CI results are reported separately. Not a public-production clearance.
