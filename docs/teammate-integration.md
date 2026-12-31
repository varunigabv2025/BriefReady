# Dharsitha integration boundaries

The approved partner implementation is registered under src/partner/index.ts. src/core/adapters.ts still defines Partners. The original Criteria and Lab placeholders remain as reference only; the live stations now render the partner controls. See partner-module-integration.md for wiring and verification details.

| File | Input and result |
|---|---|
| sampleRequests.json | Array of objects with string name and text. Selection fills an editable draft only. |
| questionTemplates.json | Array with string industry, key and question. Match to an existing decision key. Preserve its ID and score. |
| DeliverablesChecklist.tsx | Readonly Deliverable array items and onCheck(id) callback. Return ReactNode. A check alone cannot resolve a blocker. |
| AcceptanceCriteriaPanel.tsx | Readonly AcceptanceCriterion array items and onApprove(id). Return ReactNode. Core checks the ID and creates a revision. |
| messageFormatter.ts | Readonly ClarificationQuestion array and channel 'email' or 'whatsapp'. Return a string for review without sending. |
| markdownExport.ts and textExport.ts | Readonly VerifiedBrief to string. Preserve unresolved work and exclusions. Escape untrusted markup. |
| EvaluationLab.tsx | Prop results of type Record<string, number or null> or null. Return ReactNode. Display missing scores as unavailable. |
| benchmark fixtures | JSON array of rows matching benchmark.schema.json. See evaluation.md. |

Example fixture values for the first two files respectively

```json
[{"name":"Bakery","text":"We need a menu. No payments."}]
```

```json
[{"industry":"hospitality","key":"content","question":"Who provides menu photos?"}]
```

Example wiring in a parent that owns the case

```tsx
const graph = derive(head(session))
const Panel: Partners['AcceptanceCriteriaPanel'] = partner.AcceptanceCriteriaPanel
const Checklist: Partners['DeliverablesChecklist'] = partner.DeliverablesChecklist
return <>
  <Panel items={structuredClone(graph.criteria)} onApprove={reviewCriterion}/>
  <Checklist items={structuredClone(graph.readiness.deliverables)} onCheck={inspectDeliverable}/>
</>
```

Parse JSON at the import boundary. Require nonempty strings and unique sample names or industry/key pairs. The components do not need credentials, server configuration, storage, scene or verification imports. Treat external results as presentation data only.
