# BriefReady final brief verification

> Historical milestone record. Counts, source identifiers, feature/branch status and limitations below refer to that milestone, not the integrated production candidate. See [current production verification](PRODUCTION_VERIFICATION.md) for the current baseline and outstanding checks.

31 December 2026 · Node.js 24 · Chromium

| Check | Result |
|---|---|
| Checkpoint | Byte-for-byte copy of the uploaded release. SHA-256, ZIP integrity, clean npm install, and restored production build passed. |
| Automated tests | 101/101 passed. All 92 previous tests and nine brief-focused tests. |
| Browser on local server | 13/13 passed. All 11 earlier scenarios and two new scenarios. |
| Browser on standalone HTML | 13/13 passed. All 11 earlier scenarios and two new scenarios. |
| TypeScript, lint and production build | Passed. The production build emitted existing Zod comment warnings. |
| HTTP regression | Passed on a keyless server, including the existing fallback and route checks. |
| Dharsitha compatibility | Contracts and adapters match the supplied teammate package byte for byte. The partner type check and three baseline harness tests passed. The harness skipped eight submission-only tests. |
| Gemini | Live verification was not repeated. No credentials were available in this execution environment. Provider source and model configuration match the checkpoint. |

## Cases and checks

- Restaurant website. The checklist covers the requested Home, Menu and Contact pages, the digital menu, the ₹25,000 budget and the baseline payment exclusion. Conditional booking stays subject to budget review. One original sentence can support several requirement names under one displayed quotation.
- Dental clinic website. Conditional appointment booking, the mobile-app exclusion, the ₹45,000 budget and the March 14 deadline remain grounded in the source. Browser checks compare the checklist in the ivory brief with the downloaded structured JSON, inspect the PDF page data and capture the text the PDF renderer uses. The PDF and JSON previews use the same saved version.
- Festival website. Registration and confirmation email checks use the stated outcomes. The delivery date and cap use the recorded values. Outstanding dates and ownership remain decisions. The previous browser regression still verifies question consistency after approval and JSON export.
- Museum portal. The local parser preserves search, catalogue download, checkout exclusion and budget terms. Tests cover legacy approved wording, explicit approval, passed-result recording, evidence grouping and result invalidation on changed scope.

## Design and contracts

The checkpoint and final build were captured at 390px, 768px and 1440px. The gallery shows the ivory brief, checklist and evidence across all three widths. Desktop also shows the developer export and sample brief. Chromium tested touch layouts, keyboard navigation, reduced motion and the existing fallback. This was not a human accessibility audit.

The client PDF shares the displayed brief structure and omits technical identifiers, offsets, coding prompts and JSON attachments. It retains the existing raster rendering approach so source typography and characters such as ₹ render. PDF text is not selectable or tagged for assistive technology. The HTML brief offers readable, selectable text. The first printed page of the dental case was also inspected visually.

The HTTP export and Compatible JSON keep the existing VerifiedBrief fields, including legacy section strings. The separate developer specification has formatVersion 1 and structured requirements, decisions, checklist status, grouped evidence, coverage, proposals and history. EvidenceLock still supplies the source and verification data. The brief appendix groups identical quotations while retaining each preserved source reference. The landing, scene assets and connected evidence wall were left intact.

Earlier accepted criteria retain their approved wording. New proposals use requirement-specific wording. A recorded passing result is a manual project record and is distinct from approving a criterion or signing off the saved brief. The checklist does not execute tests. Changes to a linked requirement invalidate its earlier result in the new version. Prior versions remain recoverable.

Both ZIP archives and the preview were checked for private environment files and credential patterns. The source includes the empty-key environment template. For live checks with your own private local environment, see docs/gemini.md. Run npm run gemini:smoke and npm run gemini:audit from the project after installing dependencies.
