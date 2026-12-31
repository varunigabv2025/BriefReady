# Local HTTP interface

POST JSON to http://127.0.0.1:5173 with the same Origin and Content-Type application/json. Every body includes a fresh token from crypto.randomUUID(). A duplicate token is refused while active and for 30 seconds after completion. GET / serves the built client and ignores a root query string. POST endpoint matching remains exact. See src/core/contracts.ts for executable schemas.

| Path | Additional request fields | Successful response |
|---|---|---|
| /api/ingest | name with extension, data as bare base64, consent boolean | SourceDocument array |
| /api/analyze | name, docs as SourceDocument array, consent boolean | ProjectSession with V1 and mode |
| /api/clarify | session, reply with text and optional target requirement ID | Unapplied ChangeSet |
| /api/acceptance | session | Derived AcceptanceCriterion array |
| /api/export | session | VerifiedBrief object |

Example from the running app's browser console

```js
const res = await fetch('/api/analyze', {
  method: 'POST', headers: {'Content-Type':'application/json'},
  body: JSON.stringify({ token:crypto.randomUUID(), name:'Trial', consent:false,
    docs:[{id:'d1',name:'Message',origin:'text',text:'We need a booking form.'}] })
})
console.log(res.status, await res.json())
```

400 covers invalid input or ingestion failure, 403 request restrictions, 409 duplicate, 413 request size, 429 rate limit. A provider failure in analysis can return 200 with local mode. Clients must inspect mode. UI approval, PDF, JSON and criteria use shared local logic without requiring further network round trips. The HTTP service cannot authenticate user-supplied history.
