# Core integration

Start with src/core/contracts.ts. Parse source arrays with input.parse. Use create(docs, name) to initialize and use the returned session from await save(session) for the next operation. Never mutate a version.

- head(session) returns the active snapshot. derive(snapshot) rebuilds questions, graph, criteria, readiness and source coverage.
- propose(session, text, targetId) returns a candidate. Append it to a copy of proposals and save. preview(session, candidate) returns the hypothetical version, affected IDs and findings. Recheck before committing.
- On explicit approval call decide(session, index, 'approved') and save the returned session. Rejection and deferral retain the old head. A stale base must be re-proposed. Restore via revise(session, reason, priorVersion).
- brief(session) produces VerifiedBrief. Use its fields for presentation. Never promote a suggestion by editing output text.
- Separate partner components from storage. Pass copies of parsed values. Validate IDs in callbacks against the latest version and route edits through core actions. Use tests/scenario.ts as a regression fixture.

See api-contracts.md for server behavior. Use node tests/http.mjs with the server running. To capture browser images set SHOTS to a writable directory before npm run e2e.
