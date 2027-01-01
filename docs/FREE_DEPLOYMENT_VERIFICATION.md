# Free deployment candidate — verification

## Scope and baseline

Based on merged PR #3, main commit `dd22ad4ca6603db8bd5f0611780cbc0ae5a1edee`. The verified source checkpoint (`BriefReady_Hackathon_Final_Verified.zip`, SHA-256 `7f2078205a554b19350f47d88ce666714d04516ec716adcf9f32916f4b1d22a7`) supplied the unchanged 176-file source tree. No hosted resources were provisioned. The approved 3D frontend, seven engines, shared contracts, partner modules and single-use Gmail flow remain preserved.

- Render Blueprint uses Free, no persistent disk; removes unsupported shutdown-delay and explicit instance-count settings. Only the two old disk paths are removed and PostgreSQL mode/database/key variables are added. Existing quotas, model, OAuth configuration, port, health route and build/start commands are retained. Automatic deployment remains disabled.
- Local SQLite behavior remains available. Hosted PostgreSQL requires a migrated store and stable independent secret, with TLS hostname/certificate validation; it never silently falls back to a fresh SQLite database. Server-side account keys are wrapped using AES-256-GCM. Quota reservations, signed session records and identity mapping survive server restarts. The new database does not hold project contents or Gmail access credentials.
- CI adds a disposable PostgreSQL 17 service job, using synthetic credentials only. The existing automated and browser jobs are retained. Browser production configuration supports optional CHROME_PATH for an installed executable, retaining the pinned Playwright default.

## Executed checks

| Check | Result |
|---|---|
| Clean npm ci --include=dev (separate dependency directory using exact updated lockfile) | Passed |
| Vitest | 341/341; 19 test files |
| TypeScript and configured lint | Passed |
| Standalone and hosted production builds | Both passed; standalone HTML and all hosted output files matched the prior release byte for byte |
| test:abuse, test:production, test:http, test:http-isolation | All passed (exit 0) |
| Hosted browser suite | 29/29 |
| Production-specific and analysis-status browser suite | 11/11 |
| Standalone browser suite | 29/29 |
| Real PostgreSQL integration | 13/13 scenario groups |
| Render YAML and configuration comparison | Valid YAML; only intended storage/plan fields differ |
| Changed-file credential-pattern scan | No matches; not a guarantee against every secret format |

The 69 browser executions ran locally with a separately obtained Chromium 158 executable via CHROME_PATH because the pinned Playwright download was not available here. They did not run against a deployed site or live Google/Gemini. CI will repeat using the pinned Playwright Chromium. npm emitted nonfatal installation-script warnings; existing Zod annotation and large hosted bundle warnings remain.

The PostgreSQL tests ran against a disposable real PostgreSQL 17.12 instance with test TLS certificates and a trusted test CA. The untrusted-certificate connection was rejected. No externally hosted database was contacted. Cases included missing migration, idempotent migration, simultaneous account key creation, authenticated encryption and wrong-key startup rejection, signed session tampering and expiry, authenticated/guest quota races, hour/day limits, IP fallback, concurrency and crash leases, restart persistence, real HTTP API restart and post-start database failure. The disposable fixture was stopped after testing.

## Required before public launch

- Wait for GitHub Actions, then maintainer review and merge. No deployment included in this change.
- Provision only eligible no-cost tiers, confirm their current limits, run the migration on the new Neon database, enter secrets directly in private environment configuration and verify hosted persistence using the same database and key after a real restart.
- Verify live Google login with an authorized testing account, single-use Gmail import, live Gemini (authorized free allocation), real HTTPS cookie/proxy routing and the largest supported attachment. Judges must be able to use guest mode and the synthetic guided demo even without Google OAuth or Gemini.
- Free hosting is quota-limited and can sleep/cold-start. Do not guarantee uninterrupted availability or zero cost if a paid API key/plan is used. Do not enable paid upgrades. Preview imports and project exports remain available without Google access. OAuth pending state and Gmail grants are intentionally in-memory; use one Render process.
- No automatic migration of existing local SQLite/file-vault keys is provided. Export portable backups before switching hosts; preserve previous local vault and database/storage key securely. Browser projects do not cloud-sync.

See [production deployment instructions](PRODUCTION_DEPLOYMENT.md) for setup, limits, rollback and provider references. Prior PR reports remain historical.
