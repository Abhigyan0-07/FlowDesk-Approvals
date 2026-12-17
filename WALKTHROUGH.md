# FlowDesk technical walkthrough

| Minutes | Demonstration and discussion |
| --- | --- |
| 0–3 | Introduce Alex as Creator and Jordan as Reviewer. Explain private drafts, the shared queue and the terminal rejection assumption. |
| 3–8 | Open two browser sessions. Create a training request, inspect the generated preview if configured and edit a detail. Save and prove the reviewer cannot see it yet. Submit and refresh the queue. |
| 8–12 | Approve with a comment. Inspect the creator timeline. Submit another request and cancel while the reviewer has it open. Explain why a stale action fails and why the row disappears. |
| 12–16 | Trace the HTTP handler into session.ts and requests.ts. Identify the trusted user ID, role lookup, strict schemas and differences between 403, 404 and 409. |
| 16–20 | Open workflow.ts and the matrix test. Discuss how to implement a change to the cancellation rule and keep the database guard aligned. |
| 20–24 | Review RLS policies, the service-only RPC, row lock, version check and append-only audit. Explain why a client cannot write a status directly. |
| 24–27 | Show extract.ts and its tests. Explain provider configuration, timeout, invalid JSON, prompt privacy and mandatory human review before saving. |
| 27–30 | Run Vitest, inspect the race test and discuss CI, hosted secrets, rate limits, pagination and monitoring. Reserve time for questions. |