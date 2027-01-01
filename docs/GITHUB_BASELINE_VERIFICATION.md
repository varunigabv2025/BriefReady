# BriefReady GitHub baseline verification

> Historical milestone record. Counts, source identifiers, feature/branch status and limitations below refer to that milestone, not the integrated production candidate. See [current production verification](PRODUCTION_VERIFICATION.md) for the current baseline and outstanding checks.

31 December 2026 · Node.js 24.24.0 · Local Linux and Chromium

## Source and provenance

The authoritative release is AceTech_BriefReady_V4_Final_Brief_Refinement.zip. It includes the approved Core V4 implementation, Evidence Room, four-step workflow, intelligence refinements and final client brief. The following SHA-256 identifies the source archive.

    c9d917164b9ecbb47c3947842918aa1dae447ebb6ae2c7380917acd7a6d59830

BriefReady_Pre_GitHub_Sync_Checkpoint.zip is an exact copy. The checksum and ZIP integrity were checked. A separate extraction installed cleanly with npm ci and passed the production build. See [rollback and recovery](GITHUB_SYNC_ROLLBACK.md).

The import preserves application code, assets, sample media, API routes, provider and model configuration, tests, existing verification reports and lockfile. Only documentation and ignore rules changed. The main build output matched the restored checkpoint's dist/index.html byte for byte. Both shared contract files matched the copies in Dharsitha's kit. No partner implementation was imported. The source ZIP contains no Git history, so main starts with one genuine local import commit by the configured Codex workspace identity.

## Checks

| Check | Result |
|---|---|
| npm test | 101/101 passed |
| npm run check | Passed |
| npm run lint | Passed |
| npm run build | Passed with the existing Zod annotation warnings |
| Keyless local-server browser suite | 13/13 passed |
| Standalone browser suite | 13/13 passed |
| API regression | All five endpoints passed. Included keyless fallback, input validation, origin checks, response headers, private path denial and root query handling. |
| Shared contracts | contracts.ts and adapters.ts matched Dharsitha's kit byte for byte. |
| Private content | 28 representative ignored paths and five eligible public source paths checked. All tracked blobs passed the credential pattern scan and the file inventory review. |

The credential scan covered staged file bytes and inspected text and attachments extracted from the sample PDF and metadata from the bundled media. It checked common credential strings, private key headers, credential URLs, signed tokens and nonempty literal secret assignments. The staged environment template has an empty key. The scan reports pattern matches and is not a guarantee against arbitrary secrets. The staged inventory includes the benchmark schema, runner, public synthetic regression and media fixtures, and example documents. It contains no held-out records, independently labelled gold data, real client projects or generated evaluation results. Keep those files outside the checkout or in documented ignored locations.

The browser tests exercised the keyless fallback and mocked the successful provider state. Live Gemini was not re-verified during GitHub preparation. Earlier live results are recorded in [the historical verification report](verification.md).

## Handoff

[The contribution guide](../CONTRIBUTING.md) covers cloning, branching from main, keeping existing authorship where available, testing and opening a PR. Dharsitha will publish her changes from her account. The local main is prepared for review. Check any existing repository history once the maintainer provides the URL.
