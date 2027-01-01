# BriefReady — integrated production candidate

BriefReady turns unclear client requests into evidence-backed project briefs. The four-step workflow covers Request, Review, Questions and Brief. The cinematic Evidence Room and its fictional guided demo provide a separate way to explore the project.

## Local setup

Use Node.js 24 and npm. From the repository folder, install dependencies and start the app.

    npm ci
    npm run dev

Open http://127.0.0.1:5173/. The development command builds the Vite frontend and starts the loopback Node server. Use npm start to run an existing build. The server expects the exact loopback host shown above.

Pasted-text analysis, project review and exports work without credentials. To try standalone mode, run npm run build and open dist/index.html in a browser. Use the local server for file imports and consistent project storage across sessions. Projects → Export backup lets you move saved work between browser profiles.

Optional Gemini analysis and media ingestion run on the server. Copy .env.example to a new local .env, add your own GEMINI_API_KEY and leave the default GEMINI_MODEL at gemini-3.5-flash-lite unless you have tested another model. Restart the server and opt in during intake. If Gemini fails or its quota/rate limit is reached, the saved brief explicitly reports limited local analysis and the reason. Submitted text and attached sources are retained; retries from the review screen require explicit confirmation and remain subject to the same limits. Text masking is best effort and media is submitted to the provider unmasked. See [Gemini setup](docs/gemini.md) and [data handling](docs/security.md).

## Google sign-in and email import

The single HTML file supports local .eml import and browser accounts. Google connections require the Node server (local or hosted). No Google credentials are bundled.

1. In [Google Cloud](https://console.cloud.google.com/), enable the Gmail API for your project. Configure Google Auth Platform branding and audience. While testing, add your Google account as a test user. Add the openid, email and https://www.googleapis.com/auth/gmail.readonly scopes under Data Access.
2. Create an OAuth client of type Web application. Register the exact authorized redirect URI `http://127.0.0.1:5173/google/callback`.
3. Copy .env.example to .env if needed. Fill GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in .env on your computer. Never share this file or put the secret in frontend code.
4. Run `npm ci` and `npm run dev` from this folder with Node 24. Open http://127.0.0.1:5173/ and allow the Google popup. Restart after changing .env.
5. Choose Sign in → Sign in with Google. This requests identity only. For Gmail, open Start a project brief → Import email → Connect Gmail. Grant read-only access and select messages up to 5 MB. Gmail is available only to authorized Google testing accounts. The read-only permission covers the mailbox, but BriefReady searches subject metadata (up to six results) and fetches only the individual selected message, not its full thread. BriefReady invalidates its own temporary grant and clears the mail cookie before returning a successfully retrieved message, including when the browser later declines a replacement. Closing the import dialog or explicitly disconnecting ends the grant when the server confirms cleanup; failed cleanup is disclosed and the fixed five-minute/provider expiry still applies. Reconnect for each additional import. Leaving the composer attempts cleanup. No refresh token is retained; this does not revoke Google account-wide consent. Judges without authorized accounts can use .eml import, the synthetic guided demo, or the fictional sample request library.
6. Projects stay in this browser. Guest projects are stored without app-level encryption. Projects saved while signed in use AES-GCM browser encryption. Google sign-in does not sync projects. Clearing or losing browser data can remove either kind of project; exported backups are readable files, so keep them private. The local server keeps per-account keys in private/google; the hosted server uses wrapped keys in PostgreSQL and a stable server-only storage secret. Keep the appropriate vault and secret safe. Losing them can make those projects unreadable. Export backups before moving machines or clearing browser data.

Calendar shows recorded deadlines and downloads a calendar event for your chosen date. Import that .ics file into your calendar app. No Google Calendar permission is used.

## Project features

- **Request and Review** — Import or paste a message, trace requirements to source quotes, and separate confirmed scope, exclusions, conditions and open decisions. Processing labels distinguish live analysis, limited local analysis and the fictional demo.
- **Questions and updates** — Resolve blockers with specific questions, compare client replies against recorded scope, and approve, reject or defer a proposal. Finished reviews retain version history and recovery points.
- **Brief and checklist** — Review proposed criteria, recorded approvals and manually recorded test results. The ivory client PDF follows the readable brief. Advanced developer exports provide a coding prompt, structured JSON, compatible JSON and detailed evidence.
- **Partner modules** — Sample requests, industry suggestions, deliverables and acceptance panels, email/WhatsApp previews (never automatically sent), Markdown/plain-text exports and the local Evaluation Lab are integrated.
- **Evidence Room** — Explore sources, dependencies, changes, checks and verification through the cinematic room or the Investigation tools panel. Evaluation infrastructure is present for independently labelled data.

## Architecture

| Area | Location and role |
|---|---|
| Frontend | src/main.tsx separates the guided demo from live projects. src/core/Live.tsx coordinates the live workflow and src/scenes/ supplies the 3D experience. |
| Shared intelligence | src/core/engine.ts and its supporting modules derive EvidenceLock, ScopeGraph, SmartClarify, ClarifyLoop, ScopeGuard, AcceptanceForge and the Verified Handover Pack. |
| Contracts and partner adapters | src/core/contracts.ts defines schemas and src/core/adapters.ts defines partner inputs and callbacks. |
| Local projects and handover | src/core/storage.ts persists and recovers versioned projects in IndexedDB. src/core/briefDocument.ts and src/core/Pack.tsx build and display the final brief. |
| Services | server/index.ts serves the standalone bundle locally and the protected API in production. server/ingest.ts parses inputs, server/provider.ts handles optional Gemini calls, server/google.ts handles identity/Gmail, and server/abuse.ts enforces persistent single-instance AI quotas. |

See [architecture details](docs/architecture.md), [HTTP contracts](docs/api-contracts.md), [core integration](docs/integration-guide.md) and [feature status](FEATURE_STATUS.md).

## Verification

The [production verification report](docs/PRODUCTION_VERIFICATION.md) records the original independently verified synchronization baseline `adb392512925d85d2548d52c71caf365c4b53d9d`: 306/306 automated tests, 58/58 browser executions, abuse/quota and HTTP security/isolation checks, TypeScript, lint, and both builds passed; no credential-pattern matches were reported. The earlier credentialed [synthetic Gemini audit](docs/INTELLIGENCE_VERIFICATION.md) is separate from the independent synchronization checks; live Gemini against the exact GitHub commit, real OAuth/Gmail, hosted routing/HTTPS cookies, disk recovery and multi-instance behavior are not independently verified.

    npm run check
    npm run lint
    npm test
    npm run build
    npm run build:hosted
    npm run test:abuse
    npm run test:production
    npm run test:http-isolation

The [PR #2 review verification](docs/PR2_REVIEW_VERIFICATION.md) records the later targeted review fixes and their executed checks. The credential-free [GitHub Actions workflow](.github/workflows/verify.yml) runs on PRs targeting main and pushes to production/gemini-verified. It installs from the lockfile with Node 24, runs TypeScript, configured lint, unit, both builds and HTTP/security checks, and runs Chromium in a separate job. No live credentials are needed.

For browser checks, install Chromium with npx playwright install chromium. After building both targets, run `node scripts/verify-browser.mjs` for the isolated hosted, production and standalone suites (optional `CHROME_PATH` for an installed Chromium). For manual checks, start the built app with npm start in one terminal. Run these checks in a second terminal.

    npm run test:http
    npm run e2e -- --workers=1

Use a keyless local server for the no-key fallback browser test. In PowerShell, use the built HTML file for the standalone test run.

    $env:OFFLINE = ([System.Uri](Resolve-Path dist/index.html).Path).AbsoluteUri
    npm run e2e -- --workers=1
    Remove-Item Env:OFFLINE

For the hosted 28-case run and the additional production and analysis-status browser scenarios, follow the local proxy instructions below and run `npm run e2e -- --workers=1` and `npx playwright test --config playwright.production.config.ts --workers=1`.

See the historical [GitHub baseline report](docs/GITHUB_BASELINE_VERIFICATION.md), [final brief verification](docs/FINAL_BRIEF_VERIFICATION.md) and [intelligence refinement](docs/INTELLIGENCE_VERIFICATION.md). The [evaluation guide](docs/evaluation.md) explains the held-out workflow. The repository uses synthetic development fixtures and keeps the held-out benchmark and gold labels private.

## Working together

Use main as the stable baseline. Clone [the shared repository](https://github.com/varunigabv2025/BriefReady), branch from main, test on your machine, then publish your branch and request review through a pull request. See [the contribution guide](CONTRIBUTING.md) for Dharsitha’s branch, attribution and review steps, and [the integration boundaries](docs/teammate-integration.md) for module contracts.


## Production preparation (not deployed; not cleared for public production)

The hosted frontend uses the split Vite build (`npm run build:hosted`, output `dist-hosted`); `npm run build` remains the standalone build. Vercel serves the hashed assets and rewrites only API and OAuth callback requests to Render, attaching a server-side origin secret. Render Free runs `npm run start:production` with a dedicated Neon PostgreSQL database for wrapped account keys, signed application sessions and transactional AI quota accounting. The local server still uses SQLite and private key files by default. The hosted mode requires an explicitly configured database and stable storage secret; keep one API instance for process-local OAuth/Gmail state and HTTP limits. The browser calls same-origin relative URLs in both modes.

See [deployment and OAuth guide](docs/PRODUCTION_DEPLOYMENT.md) for exact environment variables, free-hosting database migration and single-instance requirements, deployment steps, security gates, verification and rollback. The [production verification report](docs/PRODUCTION_VERIFICATION.md) records measured results and limitations. No credentials belong in the frontend or this repository.

Local production-specific checks: `npm run test:production`. To preview the hosted build locally, run the regular build as well as the hosted build, then start the API on port 5174 with `BRIEFREADY_FRONTEND_ORIGIN=http://127.0.0.1:5173`, then run `node scripts/hosted-preview.mjs` from a separate terminal. This is a local HTTP approximation, not a Vercel/Render or live OAuth test.
