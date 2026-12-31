# BriefReady Core V4

BriefReady turns unclear client requests into evidence-backed project briefs. The four-step workflow covers Request, Review, Questions and Brief. The cinematic Evidence Room and its fictional guided demo provide a separate way to explore the project.

## Local setup

Use Node.js 24 and npm. From the repository folder, install dependencies and start the app.

    npm ci
    npm run dev

Open http://127.0.0.1:5173/. The development command builds the Vite frontend and starts the loopback Node server. Use npm start to run an existing build. The server expects the exact loopback host shown above.

Pasted-text analysis, project review and exports work without credentials. To try standalone mode, run npm run build and open dist/index.html in a browser. Use the local server for file imports and consistent project storage across sessions. Projects → Export backup lets you move saved work between browser profiles.

Optional Gemini analysis and media ingestion run on the server. Copy .env.example to a new local .env, add your own GEMINI_API_KEY and leave the default GEMINI_MODEL at gemini-3.5-flash-lite unless you have tested another model. Restart the server and opt in during intake. Text masking is best effort and media is submitted to the provider unmasked. See [Gemini setup](docs/gemini.md) and [data handling](docs/security.md).

## Project features

- **Request and Review** — Import or paste a message, trace requirements to source quotes, and separate confirmed scope, exclusions, conditions and open decisions. Processing labels distinguish live analysis, limited local analysis and the fictional demo.
- **Questions and updates** — Resolve blockers with specific questions, compare client replies against recorded scope, and approve, reject or defer a proposal. Finished reviews retain version history and recovery points.
- **Brief and checklist** — Review proposed criteria, recorded approvals and manually recorded test results. The ivory client PDF follows the readable brief. Advanced developer exports provide a coding prompt, structured JSON, compatible JSON and detailed evidence.
- **Evidence Room** — Explore sources, dependencies, changes, checks and verification through the cinematic room or the Investigation tools panel. Evaluation infrastructure is present for independently labelled data.

## Architecture

| Area | Location and role |
|---|---|
| Frontend | src/main.tsx separates the guided demo from live projects. src/core/Live.tsx coordinates the live workflow and src/scenes/ supplies the 3D experience. |
| Shared intelligence | src/core/engine.ts and its supporting modules derive EvidenceLock, ScopeGraph, SmartClarify, ClarifyLoop, ScopeGuard, AcceptanceForge and the Verified Handover Pack. |
| Contracts and partner adapters | src/core/contracts.ts defines schemas and src/core/adapters.ts defines partner inputs and callbacks. |
| Local projects and handover | src/core/storage.ts persists and recovers versioned projects in IndexedDB. src/core/briefDocument.ts and src/core/Pack.tsx build and display the final brief. |
| Services | server/index.ts serves the standalone bundle and the loopback API. server/ingest.ts parses inputs and server/provider.ts handles optional Gemini calls. |

See [architecture details](docs/architecture.md), [HTTP contracts](docs/api-contracts.md), [core integration](docs/integration-guide.md) and [feature status](FEATURE_STATUS.md).

## Verification

    npm run check
    npm run lint
    npm test
    npm run build

For browser checks, install Chromium with npx playwright install chromium. Start the built app with npm start in one terminal. Run these checks in a second terminal.

    node tests/http.mjs
    npm run e2e -- --workers=1

Use a keyless local server for the no-key fallback browser test. In PowerShell, use the built HTML file for the standalone test run.

    $env:OFFLINE = ([System.Uri](Resolve-Path dist/index.html).Path).AbsoluteUri
    npm run e2e -- --workers=1
    Remove-Item Env:OFFLINE

See the [GitHub baseline report](docs/GITHUB_BASELINE_VERIFICATION.md), [final brief verification](docs/FINAL_BRIEF_VERIFICATION.md) and [intelligence refinement](docs/INTELLIGENCE_VERIFICATION.md). The [evaluation guide](docs/evaluation.md) explains the held-out workflow. The repository uses synthetic development fixtures and keeps the held-out benchmark and gold labels private.

## Working together

Use main as the stable baseline. Clone the shared repository once the maintainer provides its URL, branch from main, test on your machine, then publish your branch and request review through a pull request. See [the contribution guide](CONTRIBUTING.md) for Dharsitha’s branch, attribution and review steps, and [the integration boundaries](docs/teammate-integration.md) for module contracts.
