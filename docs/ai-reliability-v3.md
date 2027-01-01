# V3 Gemini reliability audit (historical snapshot)

> Historical milestone record. Counts, source identifiers, feature/branch status and limitations below refer to that milestone, not the integrated production candidate. See [current production verification](PRODUCTION_VERIFICATION.md) for the current baseline and outstanding checks.

This report records the earlier V3 state, before the credentialed local verification. See [verification.md](verification.md) for the Core V4 live results.

## Observed live results

| Check | Actual result in this workspace |
|---|---|
| Gemini network reachability | The public models endpoint responded HTTP 403 to an anonymous request. This establishes service reachability only. |
| Private configuration | This execution environment had neither .env nor an injected GEMINI_API_KEY. A file on the user's own computer is outside this workspace. |
| npm run gemini:smoke | Exit 2. No authenticated request was sent. |
| npm run gemini:audit | Exit 2. No authenticated text extraction, multimodal response or model-backed core assertions ran. |
| API errors | HTTP 403 from the deliberately unauthenticated probe. There is no result for the user's credential or configured model. Application handling of provider HTTP errors was exercised with mocks. |

No live accuracy result is claimed. The five synthetic inputs are real PNG, JPEG, WAV, MP3 and MP4 files. The media inspection and provider-adapter fixtures in the automated suite do not constitute live Gemini outputs.

## Fixes and remaining limits

| Defect addressed | V3 behavior |
|---|---|
| Explicit negative statements could fall into generic review or avoid a polarity check. | The offline extractor and model evidence gate share wording checks for forms such as “does not allow” and “not permitted.” |
| A corroborating judgment could admit a stronger claim or a different numeric value. | Reject locally incompatible polarity, optionality, conditionality, quantities and currencies. Normalize comma grouping and avoid counting sentence punctuation as part of an amount. |
| An AI claim passed directly to the engine could bypass the server's semantic consistency checks. | The engine rechecks untrusted candidates before exposing them for manual confirmation. |
| Provider errors had little diagnostic value and SDK error objects can contain request details. | Retain only safe categories and numeric HTTP statuses. Restrict requests to the Gemini Developer API. Invalid model IDs, inaccessible keys, invalid responses and timeout failures remain distinct. |
| Some valid MPEG Layer III frame headers were rejected. | Accept the supported version and CRC variants of the header. Format sniffing is still coarse. |
| The media review gate lived only in the browser handler. | The shared review operation checks exact evidence and requires explicit comparison for transcripts. The browser additionally checks the uploaded original's fingerprint. |

These rules detect common English mismatches. They do not prove semantic entailment or authenticate provider text. Terms with several meanings, clauses with mixed scope and truncated references still need manual review. Model timestamps are approximate. Repeated calls can vary. The endpoint, model and each modality need a credentialed run on the user's computer.

## Seven engine audit

The audit consumes a real model extraction once the key is available. The prepared case requires a model-derived weekly digest, a budget-conditioned booking form and a payments exclusion. Each row is checked by a separate assertion and the local engines retain their existing responsibilities.

| Engine | Assertion |
|---|---|
| EvidenceLock | Model case remains in review, links to an exact span and appears in reverse coverage. |
| ScopeGraph | The AI candidate links to a deliverable and the graph validates. |
| SmartClarify | There is a question for the unchecked AI claim and the missing budget affects the booking deliverable. |
| ClarifyLoop | A subsequent client edit enters review without mutating the approved snapshot. Approval appends the next version and preserves the reviewed model-derived evidence. |
| ScopeGuard | Removing the exclusion produces a warning. Tampering with an unrelated claim blocks the candidate version. |
| AcceptanceForge | The human-reviewed AI-derived requirement receives a linked proposed criterion. |
| Verified Handover Pack | The current version contains the reviewed claim, original trace, conditional scope, approved change and outstanding budget decision in the coding prompt. |

The harness passed against a clearly labelled synthetic provider candidate and rejected offline output as a substitute. All seven credentialed assertions are pending. Previously verified offline restaurant, clinic, museum and training scenarios still run in the automated suite. See verification.md for this release's results and gemini.md for the local command.
