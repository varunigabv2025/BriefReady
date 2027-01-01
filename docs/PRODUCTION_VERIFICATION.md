# BriefReady — production verification

## Original independently verified application synchronization baseline (PR #2)

Reconciled January 2, 2027. For the subsequent targeted review fixes and their verification, see [PR #2 review verification](PR2_REVIEW_VERIFICATION.md). This report distinguishes the independently tested local source, the previously recorded credentialed Windows audit, and unverified hosting behavior. The documentation-only reconciliation does not change or retest application code.

| Identifier | Value |
|---|---|
| Repository / review | [BriefReady PR #2](https://github.com/varunigabv2025/BriefReady/pull/2), production/gemini-verified → main |
| Verified application source commit | `adb392512925d85d2548d52c71caf365c4b53d9d` |
| Source archive | `BriefReady_Latest_Verified.zip` |
| Source archive SHA-256 | `01d26bc57eddead9618ff57f535bda782b3280df2f858ea5cc4f532cc8cd461c` |

The archive checksum identifies the uploaded ZIP bytes, not a Git commit or tree. The synchronization run installed from the included lockfile, tested the candidate locally, and compared its source tree with the published application commit. The subsequent documentation-only commit preserved that application baseline; the later targeted review fixes are verified separately. The archive checksum was rechecked during reconciliation.

### Independently verified local synchronization results

| Check | Recorded result |
|---|---|
| Clean dependency installation | `npm ci` passed |
| Automated tests | **306/306 passed** (17 test files) |
| Browser test executions | **58/58 passed**: 28 hosted, 28 standalone, 2 additional hosted production/CSP and synthetic Gmail scenarios |
| Abuse and per-user/guest quotas | `npm run test:abuse` passed |
| HTTP security and isolation | `npm run test:production`, `npm run test:http` (including keyless fallback), `npm run test:http-isolation` passed |
| TypeScript | `npm run check` passed |
| Configured lint | `npm run lint` passed |
| Standalone production build | `npm run build` passed |
| Hosted production build | `npm run build:hosted` passed |
| Credential-pattern scan | No matches reported; not proof of absence of every possible secret |

These are recorded synchronization results, not newly executed tests in this documentation pass. The browser count is the sum of executions across configurations, not 58 unique test cases. The locally served hosted build uses a proxy approximation and synthetic or mocked Google fixtures. Build warnings reported in the local records (Zod annotations and hosted chunks over 500 KB) were non-fatal. No independent held-out benchmark scores were produced.

### Previously documented credentialed Gemini verification

The January 2 local Windows report documents `gemini-3.5-flash-lite` succeeding on eight provider attempts (eight successes, zero failures), five synthetic media fixtures, structured extraction and deterministic assertions for all seven intelligence engines. See [intelligence verification](INTELLIGENCE_VERIFICATION.md) for the scope and distinction between provider calls, core assertions and simulated reviewer actions. No authorized key was available for the independent GitHub synchronization run; credentialed live Gemini execution against the exact GitHub commit has **not** been independently repeated.

### Security and deployment gates (still applicable)

- Vercel is the intended frontend host (split `dist-hosted` build); Render is the intended backend (protected same-origin proxy routes). The original standalone HTML build remains available. No hosted deployment or public-production readiness is claimed.
- Gmail read-only access is separate from Google identity. The active grant expires at the earlier of five minutes from successful authorization and Google's token expiry; repeated searches/imports do not extend it. Closing the import dialog preserves it, while explicit disconnect or leaving the composer requests server cleanup. Server restart discards in-memory access; if cleanup cannot reach the server, the fixed expiry remains enforced. The intended 30-minute constant is not the active limit.
- Current default authenticated AI request quotas are 10/minute, 60/hour and 120 per rolling 24 hours; signed guests receive 2/minute, 10/hour and 20 per rolling 24 hours, plus the 1200/hour guest-IP fallback. Global AI concurrency is four, with separate overall HTTP limits of 60/minute and eight concurrent. These are request/reservation limits, not dollar-cost limits. A single Render instance with persistent SQLite usage/signing state and a separate Google vault directory is required. Do not horizontally scale; cross-instance quota enforcement is not implemented.
- Retain privacy masking, media opt-in (unmasked input), server-only secrets, origin/proxy validation, deployment log review, provider budget alerts and quota ceilings, private key-vault/usage-store backups, and applicable Google restricted-scope consent and policy review. Local tests do not replace deployed security checks.

**Not yet independently verified:** live Gemini against the exact published application commit; real Google OAuth authorization; real Gmail mailbox search/import; Vercel-to-Render hosted routing (including callback handling and maximum-size uploads); HTTPS cookie behavior on deployed infrastructure; Render persistent-disk recovery (vault and usage store); and multi-instance quota behavior. Multi-instance deployment remains unsupported rather than merely awaiting testing. No public launch is authorized.

**Recommendation: local review complete on the recorded application baseline; controlled staging only after maintainer approval and the outstanding gates. Not cleared for public production.** See [deployment and OAuth guide](PRODUCTION_DEPLOYMENT.md).

---

## Historical production preparation record (superseded counts and checksum)

The following records the earlier January 1 preparation revision, including its own rollback archive, test results and measured local performance. These figures and configuration details are not the latest source or verification totals.

Date: January 1, 2027 (historical preparation revision). Scope: local engineering preparation; no remote writes, commits, pushes, deployments or resource creation.

### Historical input and rollback

User approved BriefReady_Connected_Semantic_Fix(3).zip for this work. SHA-256:
`049806036d216d4e4d222904a2c76c3256621c4503416a8f6d398c0ab50fce05`.
150 ZIP entries, ZIP CRC verification passed, source extracted and compared byte-for-byte. Independent baseline: 274/274 automated tests, 28 browser test cases. This is not the 288/36 source described in an earlier local report; those additional tests were not supplied. User confirmed this archive as the operative source. A byte-identical independently recoverable checkpoint is delivered as BriefReady_Production_Rollback.zip; validate with the accompanying checksum. No private .env or vault was present or copied.

### Historical changes and preservation

- Server configuration validates production environment, binds Render's port, health, shutdown, explicit origin, shared proxy secret, strict JSON method/path, input caps, request timers/concurrency and production AI rate cap.
- Google identity and read-only Gmail remain separate; cookie state hardened, bound to a one-use verifier, independent browser binding for Gmail, five-minute maximum plus provider expiry, narrow cookie paths, production Secure, server session expiration/restart, no persistent refresh token. Vault configurable, private-directory check and stable keys. Maintain a paid persistent disk; no cloud resources created.
- Vercel external rewrite configuration for API and Google callbacks (hash-based navigation needs no broad fallback), static security headers, cache rules. Hosted build separate from original single-file workflow. Lazy route, PDF generation and document parser imports, delayed 3D startup on hosted landing. Source entrance image was re-encoded losslessly; 1774×887 RGBA pixel comparison identical. All CSS, 3D geometry and core intelligence logic unchanged. Temporary loading state while modules load is new. All partner source files, core contracts and adapters byte-identical to supplied archive. No Dharsitha contribution replaced.
- Existing semantic/privacy filtering, source verification, client consent and local rule fallback preserved. Existing backend media validation preserved (signature checks, 5 MB decoded). No real mailbox accessed.

### Historical test results

| Check | Result |
|---|---|
| Baseline automated suite | 274/274 pass |
| Updated automated suite | 282/282 pass across 15 test files (8 new) |
| TypeScript check | Pass |
| Lint | Pass (repository's configured correctness rules) |
| Original standalone production build | Pass |
| New hosted production build | Pass |
| Original HTTP/security suite, local mode and no-key fallback | Pass |
| Production HTTP suite | Pass (real Node child process, synthetic config; health, origin/proxy, no CORS, secure cookie, callback, invalid media/oversize, local analysis, restart, graceful shutdown) |
| Hosted browser suite with local proxy and configured static CSP | 28/28 pass (2.6 minutes) |
| Standalone file browser suite | 28/28 pass (3.3 minutes) |
| Additional hosted browser scenario | 1/1 pass (6.3 seconds overall: same-origin APIs, callback routing, 390px email remove/replace, original text excluded, CSP) |
| Live Gemini smoke | NOT RUN: no authorized credential in this execution environment; smoke script explicitly reports missing configuration |
| Live Google OAuth / actual Gmail | NOT RUN: no authorized credentials or mailbox; simulated OAuth SDK and synthetic email only |
| Real Vercel/Render routing/TLS and persistent disk | NOT RUN: no deployment authorized |

Browser runs use a local headless Chromium executable. Initial attempt with the system Chromium wrapper could not launch (environment issue); resolved by extracting the locally cached Chromium executable and reran both suites successfully. Production upload test initially intermittently hit EPIPE when sending an oversized request; corrected body rejection to drain without buffering, then reran successfully twice. No pass attributed to either failed attempt. A final rebuild uses the corrected asset-license notice; subsequent code changes are server-only validation and oversize handling, verified by automated/HTTP tests. Browser suite exercises the hosted split code and original standalone flow, including 390 and 768 responsive tests, room/navigation, saved projects and accounts, conditional/excluded scope, client updates, criterion approvals/rollback, exports, lab, synthetic emails and calendar. Provider mocks and local fallback are not live Gemini assertions. No benchmark accuracy score produced. Existing engine tests are unchanged.

### Historical measured performance (local, before / after)

| Metric | Original | Prepared hosted or standalone | Difference |
|---|---:|---:|---:|
| Standalone HTML (raw bytes) | 6,822,948 | 6,000,887 | -12.0% |
| Standalone gzip (bytes, Python gzip) | 3,383,839 | 2,796,304 | -17.4% |
| Hosted initial HTML + entry JS + entry CSS, raw | 6,822,948 single HTML | ~986,300 total before optional assets | ~85.5% reduction in initial shell bytes |
| Hosted full output, including async chunks (raw) | 6,822,948 | 5,455,965 | -20.0% |
| Median observed transfer bytes by first visible button | 6,823,248 | 2,583,192 | -62.1% |
| Median navigation loadEventEnd | 562 ms | 293 ms | -47.9% |
| Median wall time to visible Start a project brief button | 2,019 ms | 684 ms | -66.1% |

Measurements: five alternating fresh Chromium browsing contexts per build, 1380x1000 reduced motion desktop, uncompressed localhost HTTP, warmed local server, no CDN, no network throttle, headless renderer. Browser suites were running concurrently, so timing data is noisy and not a production benchmark. The transfer count samples depend on whether the deferred WebGL chunk has started, not a full-page eventual resource total. Ready time is Playwright visibility wall time, not LCP or Lighthouse. Exact samples in production-performance-measurements.json. Byte comparisons are from measured revision; updated notice may shift final artifacts by a few bytes. Deferred chunks include Three.js, PDF worker, PDF parser, document processing, PDF export and live workflow. Some chunks remain >500 kB; Vite emitted standard chunk-size advice, not build failure. No fabricated score or claim of production speed.

### Historical security checks and remaining gates

- Credential-pattern scan (Google key/client secret/token, GitHub PAT, private-key headers) across source files found no hits. No actual environment file, private data, held-out benchmark files, private vault or node_modules packaged. Only synthetic development fixture files and docs schemas. Static comparison confirms unchanged shared partner contracts. Pattern scan is supplementary, not a proof against all unknown secret types.
- Startup and origin controls are local-tested. External rewrite env substitution, HTTP-only cookie passthrough, exact callback URLs and callback query handling, full 5 MB upload through actual Vercel proxy, provider quotas, cache and CSP must be confirmed on approved staging. No production OAuth credential test or real Gmail consent. Google limited/restricted Gmail scope verification/security assessment may be mandatory before public availability; consult Google official policy.
- Disk provisioning/backup and recovery are non-negotiable for stable account key vault. Key file reuse tested locally, identity key recovery across actual hosting restart not verified. Pending OAuth and Gmail grants must be disposable across restarts. Single-instance only until shared session/key storage and distributed throttles are designed.
- At this earlier revision, the global limit was 60/min, 8 in-flight and 12/min production consent-bearing requests; that AI cap was superseded by the per-user and guest quotas documented above. Before public launch configure edge rate controls, monitoring and provider spend limits, and review Google/AIs privacy policies (including metadata retention in hosting logs). No permission to send real-mail content. Media consent is required but original media is not automatically redacted; best-effort masking does not guarantee secrets detection. No malware scanner.
- The OAuth SDK wait timeout bounds handler response, not guaranteed upstream cancellation. No adoption of multi-instance storage or persistent Gmail refresh tokens. No external identity/AI provider claims without authorization.
- At that time, the preparation archive was not proven equivalent to the separately reported 288/36-test workspace. The later synchronization verified a different archive, identified above.

**Historical recommendation:** controlled local review; conditional staging only after explicit approval. No external write action was taken during that preparation work.
