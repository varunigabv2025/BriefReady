# V2 feature status

> Historical milestone record. Counts, source identifiers, feature/branch status and limitations below refer to that milestone, not the integrated production candidate. See [current production verification](PRODUCTION_VERIFICATION.md) for the current baseline and outstanding checks.

| Area | Implemented and checked locally | Remaining verification or integration |
|---|---|---|
| Gemini | Server-only SDK, schema validation, exact quote filtering, independent corroboration, uncertainty checks, retry/deadline and explicit fallback labels | A configured key is required to run live text and media smoke tests. |
| EvidenceLock | Rechecks cited ranges both ways, supports old offsets, detects changed polarity or interpretation, exposes unmapped clauses, gates model candidates for human review | The local rules do not establish general entailment. Model accuracy and atomic coverage require independent review. |
| ScopeGraph, SmartClarify, ClarifyLoop, ScopeGuard | Verified with clinical intake, museum collections, training portal and restaurant fixtures. Added missing-budget blocker, ambiguity protection and proposal integrity checks. | Domain-specific dependencies beyond the current rules and ambiguous corrections can require manual review. |
| AcceptanceForge | Adds stable functional, error and boundary tests for applicable features, client-supplied test markers, derived and approved provenance, and old-approval invalidation | Client criteria are recognized from explicit standalone labels. The engine does not invent thresholds or derive a complete test plan for every domain. The presentation slot remains reserved. |
| Verified Handover Pack | Versioned structured editorial fields, canonical sections, contradictions and change history, complete scoped planning prompt, matching JSON data embedded in PDF | PDF is rasterized. Markdown and text export remain teammate modules. The structured fields are editorial and do not change client-approved claims. |
| Multimodal | PNG/JPEG, MP3/WAV and MP4 routes send actual bytes on consent, parse attributed segments and compare local originals by fingerprint | Gemini responses were mocked in tests. Live extraction correctness and timestamps require validation against real recordings. Originals are retained by the user. |
| Persistence | IndexedDB migration, immutable history on writes, revision checks, checksummed backups, recover-as-copy checkpoints and import-as-copy | One preceding saved revision is retained per project. Browser storage deletion removes it. Legacy backups and malformed data may require manual recovery. |
| Evaluation | Runner records independent gold split inputs and raw/exact/full/offline observations for adjudication. Scoring schema and previous CLI are compatible. | Independently labelled cases, live runs, human annotation and Lab integration. No benchmark scores reported. |
| Team boundaries | Existing shared schemas, types, adapters and placeholder components retained | Future teammate modules require owner review and explicit wiring. |

See verification.md for commands and the observed results. See gemini.md to run the credentialed tests locally.
