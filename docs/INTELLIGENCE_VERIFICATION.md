# V4 UX and intelligence verification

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
