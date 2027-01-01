# BriefReady Core V4 feature status

BriefReady is a guest-first, single-user investigation workspace. Core V4 preserves the existing three-dimensional Evidence Room frontend and design, the seven intelligence engines, and the shared Dharsitha integration contracts. No partner modules are imported or wired in this release.

## Features

| Area | Status |
|---|---|
| 3D Evidence Room | Existing warm 3D room, station navigation, guided demo, evidence review and responsive layouts retained. |
| Investigation workflow | Source intake, local analysis, traceable evidence, clarifications, proposal review, explicit approval and version history. |
| EvidenceLock | Exact source-span and reverse-coverage checks; AI candidates remain review-gated. |
| ScopeGraph | Scope and dependency graph with graph validation. |
| SmartClarify | Questions target unresolved claims and missing decisions. |
| ClarifyLoop | Proposed revisions preserve the approved snapshot until explicit approval. |
| ScopeGuard | Detects removed exclusions and invalid or unrelated alterations. |
| AcceptanceForge | Produces linked, provenance-aware acceptance criteria. |
| Verified Handover Pack | Versioned brief, traceability, unresolved work and scoped coding handover. |
| Gemini integration | Server-side, consent-gated Developer API integration. The verified local model/default is `gemini-3.5-flash-lite`; plain-text and structured requests passed live smoke checks. |
| Media extraction | PNG, JPEG, WAV, MP3 and MP4 routes; extracted text/transcripts are review-gated. Five bundled synthetic fixtures passed the live audit. |
| Persistence and exports | Browser-backed project persistence, recovery copies, JSON and PDF exports. The standalone built HTML supports offline text analysis and downloads. |
| Dharsitha boundary | Shared schemas, types, adapters and placeholder integration points remain unchanged. Actual partner modules are intentionally not integrated. |
| Evaluation | Evaluation and benchmark tooling remains available. The V4 live smoke/audit is not an independent accuracy benchmark. |

## Targeted UX and intelligence refinement

The current release keeps the four steps, original 3D scene and evidence wall. Local extraction now separates explicitly stated scope, conditions, exclusions, deadlines and outstanding ownership. SmartClarify uses the same decision text throughout the Questions page and exports. The tool panel, editable brief title and processing labels are available in the live workflow.

Saved projects retain their version history. Existing schemas, provider model, Gemini format, storage, approval handling, and teammate adapters are preserved. The HTTP analysis route reports sanitized fallback reasons. The keyless server and standalone browser were verified. Live Gemini smoke and audit were last recorded in historical Core V4. See [intelligence findings](docs/INTELLIGENCE_REFINEMENT.md) and [current verification](docs/INTELLIGENCE_VERIFICATION.md).

## Historical V4 verification reported before UX work

- Automated suite: 84/84 passed.
- TypeScript check, configured lint, and production build: passed.
- Credentialed Gemini smoke: passed with `gemini-3.5-flash-lite`.
- Credentialed Gemini audit: seven engine assertions and five bundled synthetic media fixtures passed.
- No independent human-labelled accuracy benchmark was run; live synthetic fixture success is not a general accuracy claim.

See [docs/verification.md](docs/verification.md) for exact commands, observed results, the HTTP 400 root cause and limits. See [docs/teammate-integration.md](docs/teammate-integration.md) for Dharsitha's shared integration contracts.

## Final brief refinement

The ivory document and client PDF share a readable section hierarchy. The checklist reports proposed checks, recorded approvals and manually recorded passes separately. Requirement evidence groups matching quotations and keeps offsets and identifiers in technical details. Developer exports are available separately. The versioned developer specification supplements the original JSON download and HTTP contract. See [verification](docs/FINAL_BRIEF_VERIFICATION.md).

## Production preparation (January 2027)

Local Vercel/Render configuration, hardened origin routing, health/draining, secure OAuth cookie binding, persistent vault configuration and split hosted build are prepared. Production deployment, real HTTPS OAuth, live Gemini re-verification and cloud performance/limits remain pending. See docs/PRODUCTION_DEPLOYMENT.md and docs/PRODUCTION_VERIFICATION.md.
