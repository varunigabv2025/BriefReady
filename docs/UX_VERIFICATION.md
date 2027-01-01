# BriefReady Core V4 • UX verification

> Historical milestone record. Counts, source identifiers, feature/branch status and limitations below refer to that milestone, not the integrated production candidate. See [current production verification](PRODUCTION_VERIFICATION.md) for the current baseline and outstanding checks.

31 December 2026 • Node 24.24.0 • Linux • headless Chromium 158.0.8127.0

## Scope and checkpoint

The approved V4 Config Fix working tree was archived before editing, read back, SHA-256 checked, extracted into an empty directory, installed with npm ci and built with npm run build. An initial offline-only install lacked a cached dependency. The regular clean install fetched the locked packages and succeeded. The 15 baseline screenshots were taken before UX edits. Development used a second extraction. See CHECKPOINT_AND_ROLLBACK.md for the hash and Windows restoration procedure.

## Before and after

| Measure | V4 checkpoint | UX refinement |
|---|---:|---:|
| Recommended path to draft with open questions, no reply | 8 actions | 4 actions |
| Recommended path with one submitted and approved reply | 9 actions | 6 actions |
| Guided work screens, no reply | 8 | 4 |
| Minimum work screens rendered to view a draft via direct navigation | 3 | 3 |
| Minimum actions to open a draft via direct navigation | 3 | 3 |
| Landing controls | 10 | 6 |
| Intake controls after pasting | 9 | 7 |
| Requirements review controls | 25 | 15 |
| Question controls | 21 | 15 |
| Brief controls | 23 | 23 |
| Standalone HTML size | 4,830,889 bytes | 4,842,820 bytes |
| Median local navigation load event | 356 ms | 288 ms |

**Counting method.** Task analysis counts button activations from the home page, excluding typing, focus, scrolling and the additional click for PDF. Previously the gold route went from intake to evidence, graph, questions, updates, criteria, verification and brief. The new route goes from intake through review and questions to brief. An actual reply adds comparison and approval. The old route already allowed direct jumps. Both versions require submission for a real project and neither requires visiting every station to see a draft. Approval remains mandatory to change scope. Empty question lists can skip Questions.

Controls were counted in standalone Chromium at 1440 × 1000, reduced motion, WebGL disabled. The count includes buttons, inputs, textareas, selects and summaries with a visible center hit by document.elementFromPoint, including disabled controls. It excludes controls covered by the fixed dock and links off screen. Five runs gave the same counts on the booking website fixture with an exclusion, budget and two launch dates. The brief has the same measured count because navigation links take the place of exposed editorial fields. The improved result there is clearer grouping and export visibility. Server intake also offers import and provider consent.

Load samples in milliseconds, alternating the two builds in fresh browser contexts, measured navigation timing loadEventEnd for the file URL. Checkpoint 379, 356, 337, 293, 552. Refinement 272, 288, 391, 274, 370. These are small, noisy samples on a shared test host with concurrent work. They do not demonstrate a speed improvement or measure real GPU frame rates, AI latency or full render readiness.

## Automated checks

- npm test ran the three unchanged Vitest suites. All 84 passed.
- npm run check, npm run lint and npm run build passed. The configured lint covers unused imports and unreachable code in core, server and tests. The production build emitted existing Zod annotation warnings. These did not prevent bundling.
- The server regression script passed against a keyless local server. It exercised all five endpoints, malformed input, duplicate requests, origin controls, content security headers, private file denials, altered citations, media consent, missing-key fallback and size limits. GET /, /?utm_source=review, /?a=1&b=2 and /? served the client. A query on a private file remained forbidden and API query variants remained rejected.
- The only server diff accepts the root query suffix. The provider, model template, validation schemas, analysis, approval and rollback engines, storage, export implementation, assets and scene source remain unchanged.
- The partner kit type check passed. Its three baseline harness tests passed, with eight submission-only tests skipped. Both adapters.ts and contracts.ts matched the issued kit byte for byte. Boundaries.tsx is unchanged. No completed teammate submission was tested or integrated.
- Final Playwright run, one worker per suite, passed 9/9 against the local server in 51.8 seconds and 9/9 against the standalone file in 47.3 seconds. An earlier standalone run encountered ERR_FILE_NOT_FOUND when a concurrent rebuild replaced dist/index.html. The full stable-file rerun passed. Build before starting the server or the standalone suite.
- Four original browser scenarios were retained with updated navigation selectors. They exercised source highlighting, dependencies, change warnings and approval, PDF and JSON downloads, backup and corrupt-record recovery, migration and transcript fingerprint verification. Five additions covered a tracking link, keyboard entry, custom scope, sample separation, draft retention, approved date resolution, room return, lab access, two touch widths with WebGL disabled, errors, file intake, local fallback and sample technical contents.
- The built HTML was compared byte for byte with the delivered preview. No private environment or API key was supplied. No live Gemini or new live media verification was performed. Prior V4 live results are historical. No independent benchmark score is claimed.

## Layout, accessibility and visual checks

The screenshot archive has 15 before and 15 after Chromium captures at 1440 × 1000 plus 24 responsive fallback views. Open index.html after extraction. The three supplied references informed the dossier, amber comparison and ivory document review. Window chrome and the operating system overlay were excluded. These are visual inspections, without a pixel-perfect guarantee.

At widths 390, 768 and 1440, a separate WebGL-disabled sweep checked the home page, all demo stations, live form, every live station and room. No body width overflow, out-of-viewport horizontal control bounds or page exceptions were reported for the fixture. During iteration, the mobile header overlapped progress and the existing mobile contents rule hid PDF. Both were fixed and directly covered by touch tests. Chromium exercised Enter, Escape, numeric shortcuts, named controls, reduced motion, touch taps, static dossier fallback and navigation to technical content. The intro uses a plain text progress indicator before analysis. Focus moves to station headings and selected answers. Long documents still need vertical scrolling.

Representative sRGB contrast calculations using solid palette values gave 7.42 to 1 for the dark import link on ivory, 8.04 to 1 for ivory on the analysis button, 8.73 to 1 for the dark label on amber and 10.38 to 1 for gold on charcoal. Gradients, transparency, the animated backdrop and every hover or disabled state were not exhaustively measured. No full WCAG audit, physical-device test, screen-reader session, cross-browser test or human usability study was conducted.

## Reproduce

Use Node 24. In the extracted project run npm ci, npm run check, npm run lint, npm test and npm run build. Start npm start on 127.0.0.1 port 5173. In a second terminal run node tests/http.mjs, then npm run e2e -- --workers=1. Set BRIEFREADY_TEST_NO_KEY=1 for the additional fallback assertions only on a server started without credentials. See README for standalone instructions. The test environment used CHROME_PATH for its available Chromium executable. A regular Playwright installation can use its bundled browser.
