# BriefReady • First-use audit

31 December 2026 | Core V4 Config Fix → UX Refinement

## Decision

Use one project with four primary steps and disclose the advanced tools as needed. A separate Quick or Full selector would ask a newcomer to choose before understanding the product. Selecting Evidence Room opens the same live case, including approved versions and unresolved proposals. The fictional demonstration remains intentionally isolated. A demo letter never becomes a real client request automatically.

## Screen review and disposition

| Surface | Finding | Decision and implementation |
|---|---|---|
| Landing | The room establishes a strong identity. A guided investigation label said little about the output. | **Retain** the cinematic lighting, warm palette, serif title, studio assets and branding. **Simplify** the pitch and identify the sample beside the main action. |
| Landing utilities | Guest and sign-in preview suggested an account. The extra graph target bypassed the introduction. | **Remove** sign-in preview, guest affordance, floating graph shortcut, redundant exit and 2D demo shortcut. **Move** sounds to settings and the other demo utilities to Demo tools. The map, fallback and display preferences remain available. |
| Guided room | Advanced users benefit from spatial exploration. A new user could think the sample was live. | **Retain** interactive objects, keyboard stations and the full sample walkthrough. **Simplify** labels with a persistent Demo cue. Room exploration stays optional. |
| Request intake | A blank form competed with file instructions. Mock uploads could be confused with analysis. | **Retain** the document and interactive sample dossier. **Simplify** live entry with an ivory writing surface, explicit sample and clear action. Import focuses the real file control. Sample loading disappears after typing or attaching a source. **Remove** disabled Gmail and dictation mock buttons. Label the sample tray as a preview. |
| Requirements / EvidenceLock | Original quotes and offset diagnostics came before a concise answer. | **Merge** the verified brief categories, coverage gaps and open questions into Review. **Move** the wall, offsets and full coverage ledger to Inspect sources & coverage. Media comparison opens by default. Unresolved statements remain visible. |
| Dependencies / ScopeGraph | A diagram was the prescribed next step even for simple work. | **Move** the interactive graph to Inspect blockers and More tools. Dependency analysis still drives questions and readiness. |
| Questions / SmartClarify | Impact scores and an answer button that disabled submission were confusing. | **Simplify** ranking to Start here, keep the rationale, focus the reply field, retain drafts between steps. **Remove** the inert undecided option. Leaving a question unanswered preserves it in the draft. |
| Updates / ClarifyLoop | History, a second reply box and a pending comparison competed for attention. | **Merge** reply submission with comparison. **Move** rollback into version history. Keep the before and after, warnings, explicit approve/reject/defer and outdated-change handling visible when relevant. |
| Completion / AcceptanceForge | A long list of proposed checks was part of the default path. | **Move** the detailed checklist into More tools. Surface the proposed count and a direct review link. Approval still creates a version. The partner panel contract stays intact. |
| Verification / ScopeGuard | A separate screen repeated change information. | **Merge** findings into change review. Blocking checks still disable approval. **Retain** the standalone verification view under More tools. |
| Project brief / Verified Handover | Editing fields competed with saved content. The live brief lacked the sample's contents navigation. | **Retain** the ivory document. **Simplify** with a status, open decisions, jump links and prominent PDF action. **Move** notes, JSON, coding prompt, evidence coverage, traceability and history behind expandable controls. Keep the verified export data unchanged. Demo previews are labelled and grouped. |
| Evaluation lab | The next button once led from the finished document to research metrics. | **Move** the lab to More tools and the room. The brief returns to the room. No fabricated measurements. |
| Projects and recovery | A mistaken paste could require starting from scratch. | **Retain** browser projects, backup, import, previous checkpoint recovery and history. **Simplify** correction by editing the original single text source as a separate copy. Preserve the prior case. |
| Mobile and accessibility | Fixed navigation could obscure content. Controls wrapped into progress labels. An older mobile rule hid PDF. | **Simplify** with responsive progress, a tool selector, a compact contents selector, visible focus, file labels and an explicit PDF override. The room offers a list on narrow screens. |

## Simulated first visit

A freelancer opens a tracking link, chooses New investigation and pastes an online shop request that excludes online payments and lists two possible January launch dates. Review shows the exclusion and asks which date applies. The freelancer returns to the original text, then goes back to Questions. A reply chooses January 25. Propose changes opens a comparison. Opening Brief at this point still shows a pending change. Approval creates V2 and removes the date question. The freelancer checks the saved version, downloads a PDF, then returns to the room. If the client never answers, the draft retains the question.

This scenario combines automated browser paths and heuristic inspection. No person was recruited or timed. A sensible future human test would ask a newcomer to find an exclusion, correct a date, and explain which version is exported without coaching.

## What remains complex

Long source messages, many decisions or large comparisons can require scrolling. Local extraction is limited and requires human inspection. A saved draft may contain unapproved checks. A PDF includes source quotations and attached JSON. Review sensitive information before sending it. Unsaved replies and notes are temporary across in-app step changes only. Browser refresh, project replacement and closing the page can discard unsaved work.

See UX_VERIFICATION.md for the comparison method, technical checks and remaining verification limits.
