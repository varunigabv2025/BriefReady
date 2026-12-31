# Known limitations

- The live workflow starts from New investigation. The separate Guided demo remains a synthetic tour. No remote accounts, public sharing, Gmail or calendar integration.
- Exact matching demonstrates that a claim refers to a stored span. English rules and the Gemini judge do not prove the interpretation is correct. Complex mixed claims, linguistic ambiguity and cross-document inference still need review. Resolved clauses can remain in the ledger as historical or unmapped lines.
- Dependency and clarification rankings are heuristic. ScopeGuard does not replace client approval. A change set is still approved as a unit. Stale proposals need new targeting.
- Live provider reliability, media decoding quality and timestamp accuracy require a real key and representative non-sensitive inputs. PDF parsing handles existing text only. Document layout, unusual archive constructs, attachments and OCR are limited.
- The client PDF is a rasterized visual copy. Developer exports provide the machine-readable JSON separately. The browser brief offers selectable text. User edits to editorial fields never overwrite sourced requirements.
- The 100-version and 200-proposal caps bound local validation. Export a backup and start a new case if these limits are reached. Backups over 15 MB cannot be imported. IndexedDB quotas also apply. The archive does not provide a server backup.
- The preview was tested on Chromium, including a narrow viewport. Broad browser, assistive technology, parser isolation and production security testing remain out of scope.
