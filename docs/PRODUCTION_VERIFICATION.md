# BriefReady — production preparation verification

Date: January 1, 2027. Scope: local engineering preparation; no remote writes, commits, pushes, deployments or resource creation.

## Authoritative input and rollback

User approved BriefReady_Connected_Semantic_Fix(3).zip for this work. SHA-256:
`049806036d216d4e4d222904a2c76c3256621c4503416a8f6d398c0ab50fce05`.
150 ZIP entries, ZIP CRC verification passed, source extracted and compared byte-for-byte. Independent baseline: 274/274 automated tests, 28 browser test cases. This is not the 288/36 source described in an earlier local report; those additional tests were not supplied. User confirmed this archive as the operative source. A byte-identical independently recoverable checkpoint is delivered as BriefReady_Production_Rollback.zip; validate with the accompanying checksum. No private .env or vault was present or copied.

## Changes and preservation

- Server configuration validates production environment, binds Render's port, health, shutdown, explicit origin, shared proxy secret, strict JSON method/path, input caps, request timers/concurrency and production AI rate cap.
- Google identity and read-only Gmail remain separate; cookie state hardened, bound to a one-use verifier, independent browser binding for Gmail, five-minute maximum plus provider expiry, narrow cookie paths, production Secure, server session expiration/restart, no persistent refresh token. Vault configurable, private-directory check and stable keys. Maintain a paid persistent disk; no cloud resources created.
- Vercel external rewrite configuration for API and Google callbacks (hash-based navigation needs no broad fallback), static security headers, cache rules. Hosted build separate from original single-file workflow. Lazy route, PDF generation and document parser imports, delayed 3D startup on hosted landing. Source entrance image was re-encoded losslessly; 1774×887 RGBA pixel comparison identical. All CSS, 3D geometry and core intelligence logic unchanged. Temporary loading state while modules load is new. All partner source files, core contracts and adapters byte-identical to supplied archive. No Dharsitha contribution replaced.
- Existing semantic/privacy filtering, source verification, client consent and local rule fallback preserved. Existing backend media validation preserved (signature checks, 5 MB decoded). No real mailbox accessed.

## Actual test results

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

## Measured performance (local, before / after)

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

## Security checks and remaining gates

- Credential-pattern scan (Google key/client secret/token, GitHub PAT, private-key headers) across source files found no hits. No actual environment file, private data, held-out benchmark files, private vault or node_modules packaged. Only synthetic development fixture files and docs schemas. Static comparison confirms unchanged shared partner contracts. Pattern scan is supplementary, not a proof against all unknown secret types.
- Startup and origin controls are local-tested. External rewrite env substitution, HTTP-only cookie passthrough, exact callback URLs and callback query handling, full 5 MB upload through actual Vercel proxy, provider quotas, cache and CSP must be confirmed on approved staging. No production OAuth credential test or real Gmail consent. Google limited/restricted Gmail scope verification/security assessment may be mandatory before public availability; consult Google official policy.
- Disk provisioning/backup and recovery are non-negotiable for stable account key vault. Key file reuse tested locally, identity key recovery across actual hosting restart not verified. Pending OAuth and Gmail grants must be disposable across restarts. Single-instance only until shared session/key storage and distributed throttles are designed.
- Global 60/min limit, 8 in-flight, 12/min production consent-bearing requests are deliberately conservative and not per-user billing or public abuse controls. Before public launch configure edge rate controls, monitoring and provider spend limits, and review Google/AIs privacy policies (including metadata retention in hosting logs). No permission to send real-mail content. Media consent is required but original media is not automatically redacted; best-effort masking does not guarantee secrets detection. No malware scanner.
- The OAuth SDK wait timeout bounds handler response, not guaranteed upstream cancellation. No adoption of multi-instance storage or persistent Gmail refresh tokens. No external identity/AI provider claims without authorization.
- Source archive is not proven equivalent to the user's 288/36-local-test version; reconcile local-only changes before pushing.

**Recommendation: READY FOR CONTROLLED LOCAL REVIEW; CONDITIONAL STAGING ONLY AFTER EXPLICIT APPROVAL. Not yet cleared for public production launch.** See PRODUCTION_DEPLOYMENT.md for exact env names, verification sequence and rollback. No external write action taken.
