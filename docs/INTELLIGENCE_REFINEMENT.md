# Targeted UX and intelligence refinement

> Historical milestone record. Counts, source identifiers, feature/branch status and limitations below refer to that milestone, not the integrated production candidate. See [current production verification](PRODUCTION_VERIFICATION.md) for the current baseline and outstanding checks.

## Root cause and processing mode

The screenshot identifies the result as local rules. It gives no server request trace or Gemini response for that run. Replaying the exact festival text with the pre-refinement build reproduced the classification and question issues without Gemini.

| Check | Finding |
|---|---|
| Frontend endpoint | The served app posts JSON to POST /api/analyze. The standalone HTML invokes the deterministic engine in the browser. |
| Gemini invocation | The server invokes Gemini only when its consent field is true. A request without consent takes the normal local path. A consented request without a key returns a configuration fallback. An unavailable server can also trigger browser fallback. |
| Provider response | There is no Gemini payload from the screenshot run to inspect. This refinement preserved the simplified request schema, local Zod validation and model setting. Tests exercise accepted and rejected model fixtures, no-key fallback and a mocked successful retry. |
| Requirement extraction | Earlier sentence segmentation treated contrasting clauses as one unit. The extractor sent any sentence using “but” to review, including conditional payments. It did not recognize the standalone student “should be able to” clause or the generic “do not need” exclusion. “Ready before February 10” did not match the deadline rule. The ownership rule depended on keywords such as “photographs” or “content”. |
| EvidenceLock | The affected items were assigned review status during extraction. The observed misclassifications do not require a downgrade by EvidenceLock. Exact source offsets and semantic replay still gate confirmed interpretations. |
| Question generation | A generic question repeated each unclear source clause verbatim. Since no delivery-date constraint had been recognized, the engine also created a missing delivery-date question. |

The refined engine recognizes bounded modal statements, explicit exclusions, specific conditional phrasing, deadlines, date decisions and named responsibilities. Independent clauses get precise offsets. Actions or ownership entries sharing a qualifier cite the entire supporting clause. Older whole-sentence evidence remains valid. Conditions and meaningful qualifiers stay attached to their source. Unfamiliar or ambiguous statements still require review.

The UI distinguishes **Live AI analysis**, **Limited local analysis** and the fictional demo. **Retry with AI** preserves the saved request and versions. Additional model suggestions enter change review. Missing or invalid provider results produce concise messages. Provider error detail is omitted from analysis status.

## Festival classification comparison

| Client statement | Before | After |
|---|---|---|
| College technical festival website | Confirmed feature | Confirmed feature and source for the title College Technical Festival Website |
| Register for events and receive confirmation emails | One item under Needs review | Two confirmed requirements citing the shared sentence |
| Payments only if budget permits | Needs review | Conditional scope with decision still open |
| Maximum budget ₹30,000 | Confirmed budget | Confirmed budget, linked to conditional payments |
| Website ready before February 10 | One combined review item with festival dates | Confirmed delivery constraint using the original wording |
| Festival dates are unfinalized | Included in the combined review item | Separate open scheduling decision |
| Mobile app unnecessary | Needs review | Explicit exclusion |
| Event descriptions, posters and certificates | One review item | Three open ownership decisions. No ownership attributed. |

## Question quality

The case moved from six questions to five. The five remaining questions cover conditional payments within the ₹30,000 limit, the event date, and an owner for each of the three requested content items. The engine no longer asks for a delivery date or clarification of the mobile-app exclusion, registration or confirmation emails. The event scheduling question asks when the event occurs. The source stays available under each decision. Suggested replies are editable and go through the same change review as custom replies.

The Questions screen shows one active decision, its reason, a source and an inline answer field. The broader list, skip control and optional combined reply are available. Submitting a reply creates a proposal. Only approval changes the versioned brief. The browser test resolves the event date and compares the remaining Questions strings with the exported JSON. The PDF uses the same brief data and embeds the saved JSON.

## Interface and integration

The cinematic room and evidence wall retain their visuals, connections, exact highlighting and detail panel. Review groups nonempty categories into rows with source links and decision actions. The brief front-loads readiness and keeps outstanding questions after delivery scope. A title edit updates the saved project name used by the screen, JSON and PDF.

Investigation tools opens a dialog with icons, explanations and Escape dismissal. The revised landing uses the requested headline pair, keeps The Evidence Room as its label and retains the demo and room entry points. The comparison gallery includes the checkpoint and refinement at desktop, tablet and phone widths.

Dharsitha’s adapters, schemas, boundaries and partner entry points are unchanged. Fixtures that assume one requirement per sentence, exact question wording or sequential requirement IDs for newly extracted older examples may need updated assertions. Stored versions keep their existing IDs and spans. Development examples are separate from the independent benchmark.

## Limits

The local parser is conservative, English-focused and bounded. It can miss implied intent, uncommon dates, paraphrases, nested conditions and references across long documents. Earlier saved projects retain their accepted snapshots. To reanalyze an older single-text case using the new rules, use Request → Edit original as a copy. A fresh extraction will have its own project history. Approval remains necessary for scope changes, and a draft does not authorize work.

Current runs used a keyless server and local browser. To repeat credentialed verification, use Node.js 24 in the extracted project. Confirm your private local file contains GEMINI_API_KEY and the intended GEMINI_MODEL without printing either. Then run the following commands.

    npm ci
    npm run gemini:smoke
    npm run gemini:audit

Afterward run npm run dev and open http://127.0.0.1:5173/. Choose Start a project brief, paste the festival request, turn on Gemini consent, and analyze. Review the processing label and compare the evidence in the source inspector. The standalone preview supports local text analysis and downloads. Server-based file imports and Gemini require the local server. No independent benchmark score was calculated.
