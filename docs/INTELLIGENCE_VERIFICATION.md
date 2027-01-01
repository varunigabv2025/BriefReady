# BriefReady intelligence verification

For the original independently verified synchronization commit, source archive SHA-256, 306 automated tests, 58 browser executions and outstanding hosting gates, see [production verification](PRODUCTION_VERIFICATION.md). See [PR #2 review verification](PR2_REVIEW_VERIFICATION.md) for the later messaging and CI fixes. This file retains the historical UX and separately credentialed local Windows records; it is not an independent live audit of the published Git commit.

## Historical V4 UX and intelligence verification

31 December 2026. Node.js 24.24.0 on Linux. Headless Chromium for browser checks.

| Check | Result |
|---|---|
| Clean checkpoint restoration | SHA-256 matched. Separate extraction, npm ci and production build passed. |
| Automated tests | 92/92 passed. Includes all 84 existing tests and eight new tests. |
| Local-server browser | 11/11 passed. |
| Standalone browser | 11/11 passed. |
| TypeScript, configured lint, production build | Passed. The build retained existing Zod comment warnings. |
| HTTP regression | All five endpoints, same-origin validation, repeat token, file and payload validation, missing-key fallback and private-file denial passed. Root URL worked with and without query parameters. |
| Teammate package | TypeScript passed. Three baseline tests passed. Eight submission-only tests skipped by the harness. |
| Shared contracts | adapters.ts and contracts.ts match the issued package byte for byte. Boundaries.tsx, 3D scenes, source assets, provider implementation, and .env.example match the checkpoint. |
| Live Gemini | Credentials unavailable in this workspace. Credentialed smoke and audit were not repeated. Successful live-mode UI handling was tested with a mocked response. |
| Benchmarks | No independent run. New tests are development fixtures. |

The browser suite preserves nine scenarios per origin and adds two per origin. Existing tests use updated controls. Added scenarios cover the festival request, evidence jumps, opening and dismissing the tool dialog with the keyboard, trigger focus restoration, answering a question, explicit version approval, saving an edited title, and comparing the exported question text. The second exercises no-key retry and successful mode disclosure using a mock or confirms the offline label in the standalone preview. Earlier runs exposed clipped tool text and lost focus after Escape. The final build passed the tests after both fixes.

The festival, museum, workshop and municipal examples cover new input patterns. Tests exercise exact offsets, refusing unjustified polarity or date changes, preserving older evidence spans and clearing only a matching decision after approval. Both browser modes retain existing PDF, JSON, backup, media fingerprint, recovery, registration-free navigation and review flows. PDF and JSON use one saved brief object. The exact question-content comparison reads the JSON export.

Visual review used 390px, 768px and 1440px viewports. The 34 images include before-and-after landing, review, questions, brief, and desktop intake, evidence, tool entry and verification. Additional phone and tablet captures show the new tool dialog. No horizontal page overflow was observed on the inspected festival screens. The browser suite exercised touch taps, reduced motion, disabled WebGL, keyboard activation, focus restoration and accessible names. This was an automated and visual Chromium check. It did not include assistive-technology sessions, physical devices, cross-browser coverage or human testing.

To reproduce, run npm ci, npm run check, npm run lint, npm test and npm run build. Install Chromium with npx playwright install chromium if needed. Start npm start, then run node tests/http.mjs and npm run e2e -- --workers=1 in another terminal. Use a keyless test server for the missing-key retry assertion. Set OFFLINE to the built index.html file URL and repeat the browser suite. See INTELLIGENCE_REFINEMENT.md for live Gemini commands, root cause and known limits.

## Previously recorded dedicated live Gemini integration verification

2 January 2027. Local Windows environment, Node.js 24.24.0, npm 11.21.3. The local Gemini key was present; its value was not displayed or logged. The configured model was `gemini-3.5-flash-lite`. The provider's live `generateContent` requests to `https://generativelanguage.googleapis.com` succeeded, confirming that this model is available to this configured API endpoint and account for these calls.

| Live check | Result |
|---|---|
| Plain-text provider smoke | Passed. |
| Synthetic EML ingestion | Passed; one parsed document retained the original synthetic URL while the provider-bound text masked its host and tracking parameter. |
| Structured extraction | Passed schema validation: 3 raw, 3 exact and 3 semantically checked claims. |
| Conditional booking requirement | Passed; retained as conditional structured data. |
| Explicit exclusion | Passed; “No online payments” was corroborated. |
| Seven intelligence engines | Passed: EvidenceLock, ScopeGraph, SmartClarify, ClarifyLoop, ScopeGuard, AcceptanceForge and Verified Handover Pack. Assertions exercised deterministic engines on the Gemini-seeded synthetic case; the simulated reviewer action is not a live human approval. |
| Synthetic media ingestion | All 5 fixtures passed transcript and review-gate checks: PNG/JPEG exclusions, WAV/MP3 weekly digest, and MP4 gallery hours. |
| Provider calls | 8 attempts; 8 succeeded; 0 failed. Breakdown: one plain-text request, two structured extraction/verification requests, and five media transcription requests. Retries, if needed, are counted as individual provider attempts. |

No client or personal data was used. The live audit logs only model, check status, aggregate claim/segment counts and provider attempt counts; it does not print prompts or transcripts. The API key was absent from both built client bundles, and no Gemini client/key/endpoint references were found under `src/`. Provider error sanitization, invalid/incomplete structured responses, bounded retry/timeout behavior, request/output limits, consent-off behavior, emergency disable, quota accounting, and local fallback were verified with the existing mocked/unit/HTTP regressions rather than by intentionally generating billable provider errors or oversize requests.

The Windows local verification record (not a new independent run against the GitHub commit): `npm test` passed 306/306; `npm run test:abuse`, `npm run test:production`, `npm run test:http`, and `npm run test:http-isolation` passed. TypeScript and configured lint passed. Standalone and hosted builds passed; Vite retained non-fatal Zod annotation warnings, and the hosted build retained its >500 KB chunk warning. The standalone Playwright suite passed 28/28; the hosted suite passed 28/28 on isolated dynamic ports, plus the hosted production/CSP and synthetic Gmail import regressions passed 2/2. Gmail OAuth/session unit coverage passed as part of the full automated suite.

This verifies the local credential, configured model and tested requests at that time; it does not establish future provider availability, general extraction accuracy, production-host behavior, or a cost estimate. Production deployment remains pending. Keep the Render AI usage store on its persistent disk and single instance, configure Google Cloud billing alerts and provider quota ceilings, and reverify HTTPS proxy/cookie behavior in staging before launch. No deployment, commit or push was performed during that Windows audit. Subsequent synchronization published the source on PR #2; independently repeated local tests are recorded in [production verification](PRODUCTION_VERIFICATION.md). Live execution against the exact GitHub commit remains pending.
