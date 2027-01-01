# Dharsitha — BriefReady partner module integration

> Historical milestone record. Counts, source identifiers, feature/branch status and limitations below refer to that milestone, not the integrated production candidate. See [current production verification](PRODUCTION_VERIFICATION.md) for the current baseline and outstanding checks.

Source: independently developed `AceTech_Dharsitha_Completed_Modules.zip`, SHA-256
`4687f51c064f982f669127ab81b8628c4899cf807da6aa1728a91d88b87c8081`.
The archive was verified byte-for-byte. Only its module source and original unit tests were imported.
The fictional original preview brief is retained as a test-only fixture from the development package.
No gold annotations, development or held-out benchmark datasets, evaluation artifacts, credentials or private exports are included.

## Host wiring

| Responsibility | Integration |
|---|---|
| Sample requests | The Request station keeps the original Saffron Table button and provides a five-sample selector only for a blank draft with no imported files. The existing document name stores sample identity and the same saved source can be reopened/edited as a copy. Selection never starts analysis. |
| Industry templates | The Question station infers context from current approved source documents and project title. Conservative word patterns, exclusion handling, ambiguous/unrecognized fallback, and optional manual override avoid forcing a selection at intake. A suggestion is scoped to an existing decision's key; canonical wording, IDs, ordering, options, targets, dependency ranks and outgoing messages are unmodified. Conditional/excluded/conflicting/unsupported scope is not reworded by the templates. The general fallback is SmartClarify's existing question. The manual choice is a presentation preference during the active project visit; it resets on reopening/switching projects rather than mutating the saved session schema. |
| Deliverables | Dependencies and blockers station owns the graph and readiness rows. The checklist selects the matching existing graph node for inspection; checking a row does not authorize work, resolve questions or save a new version. |
| Acceptance criteria | The existing Completion checklist station uses the partner panel. The parent verifies the criterion ID and requires explicit confirmation before calling the existing approval/revision function. Client-supplied criteria are not labelled as already approved. The ivory brief retains the existing separate manual passed-test and brief approval actions. |
| Client messages | Email/WhatsApp preview formats current canonical open questions in order and never sends anything. Copy is explicit with a selectable preview fallback. Incoming client replies and approval are unchanged. |
| Exports | Markdown/text are additional advanced exports in the existing brief. Both consume the saved VerifiedBrief plus saved approval and recorded completion result sections sourced from the same ivory brief model. Existing PDF, developer JSON, technical evidence, coding prompt and compatible JSON are unchanged. Unsaved editorial edits are not exported. |
| Evaluation Lab | Missing results are explicitly not evaluated. Development-only JSON containing gold AND offline observations can be scored per case via the existing `evaluate` function. Gold-only datasets, held-out cases, duplicate case IDs/requests and precomputed-only scores are rejected. The interface does not verify annotation provenance or execute Gemini; draft labels yield exploratory metrics only. No aggregate/comparative benchmark or independent review is claimed. Scores and input are not persisted or uploaded. Clear results or switch stations/projects to discard them. |

The backend, Gemini configuration, core engines, shared adapter/schema types, cinematic room, evidence visualization and four-step navigation remain unchanged. The original unit tests are retained with compatibility-only imports updated and client-supplied labels corrected to match the core's meaning. The legacy browser test uses the replacement panel's accessible control and verifies the same saved approval.

## Verification

Run `npm ci`, `npm run check`, `npm run lint`, `npm test`, `npm run build`.
Partner lint is additionally checked with `npx biome lint --only=correctness/noUnusedImports --only=correctness/noUnreachable src/partner tests/partner`.
Use `npm start` with no credentials for `node tests/http.mjs` and `npm run e2e -- --workers=1`.
Set `OFFLINE` to the absolute file URI of the built index.html to run the standalone browser suite.
The browser suite covers sample restore, project isolation, industry override, message preview, graph inspection, exact preview/download equivalence, local evaluation validation, criterion approval and rollback, and the original persistence, retry, update and responsive paths.

## Limits

This branch is for maintainer review, not deployment. Automated tests use fictional fixtures and mocked/local analysis. No live Gemini verification is represented by these tests.
The separately prepared candidate benchmark dataset still needs independent human review; no benchmark quality score is asserted here. Held-out labels and gold annotations remain outside Git. Industry inference is a conservative heuristic, not an AI classifier.

## Recorded verification (31 December 2026)

- Clean dependency installation, TypeScript, project and partner lint, and production build passed.
- Vitest: 233/233 tests across 13 files (101 existing core, 114 imported partner, 18 additional integration tests).
- HTTP: all five endpoints and negative/security tests passed.
- Served browser: 16/16 tests passed, including existing desktop, tablet and 390px mobile paths.
- Standalone browser: 15/16 passed on the first run; the investigation test timed out during concurrent browser execution and passed on its serial rerun (1/1). No code change was required. The final rebuilt HTML was byte-identical to the browser-tested build.
- The default Playwright browser download was blocked by the execution environment. A temporary Chromium executable outside the repository was used for the browser checks; no project dependencies were changed.
- Live Gemini and independent benchmark-label verification remain pending. No private fixtures, credentials or held-out labels were committed.
