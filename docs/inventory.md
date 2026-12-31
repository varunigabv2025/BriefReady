# Pre-change audit
The 4 MB HTML is a Vite single-file production artifact. Editable strict React source is available. The original was archived outside the working tree. main.tsx owns hash routes, keyboard shortcuts, settings, saved previews, the desktop Three.js Studio, station map and responsive directory. Studio loads room geometry lazily. CaseFile loads the rotating dossier. CSS handles motion, light mode and small screens. Native dialogs, named controls, focus, alternative lists and a no-WebGL path are present.
 
The original screens contain 82 button definitions, eight inputs, six selectors and four text areas. The following is the integration map by control group.

| View | Current state | Real boundary |
|---|---|---|
| Home / room | Static tour, guest menu, bookmark, search, calendar, history, notifications | Separate project entry and persistent local history. Keep simulated tools isolated |
| Start / Intake | Fixed letters, editable text, drop, language, masking, type, unavailable integrations | Document parsing, consent, source creation |
| Trace | fixtures/case arrays, row selection, manual flag and ledger filters | Literal source spans and review |
| Graph | fixtures/graph, fixed effects and bars | Derived graph traversal, validation and impact |
| Questions | Local answer toggles and message previews | Ranked decisions and reply intake |
| Archive | Scripted replay, approval toggles and rollback preview | Guarded change transactions |
| Forge / Guard | Local checklist and staged scan | Criteria and actual rule results |
| Handover | Local edits and format dialogs | Versioned notes, prompt and downloads |
| Lab | Fixed proposed goals | Evaluation adapter |
 
The demo passes a selected evidence index between screens. Other edits are per-view state, retained for selected stations only. No original API, external inference or persistence exists.
