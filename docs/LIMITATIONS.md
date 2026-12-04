# Limitations and verification status

## Verified by automated tests (mocked Apps Script)
Authorization (teacher/student/outsider/no-identity/look-alike domain), duplicate requestIds, concurrent mutations, cache loss and outage, repeated setup (no duplicate triggers, no data loss), the generated Code.gs executed in a VM with mocked Apps Script globals, and the preview/production boundary (mock identity absent from Code.gs and Index.html). These mocks encode my reading of the official docs; they are not Google's runtime.

## Needs a real deployment (not verified)
1. Identity matrix: same-domain student, teacher, outside Google account, signed-out, other-domain Workspace user, against a real "Anyone within domain" deployment.
2. Lock throughput: each mutation does about 2 sheet reads and 2 writes under one script-wide lock, roughly 2–3 saves per second class-wide. May be tight for ~35 students answering at once. Run **Math Boss > Speed test** and watch for "busy, retry" responses. Retries are safe (no duplicate rewards).
3. V8 features: BigInt and time-zone math are self-tested by setup, but only the real runtime confirms them.
4. **Make a copy** behaviour: whether the bound script, menu and hidden sheets copy intact. Setup refuses to run on a copy that already holds data.
5. Trigger authorization and behaviour (time-driven tick, edit trigger).

## Known design limits
- A crash between row writes can lose one action but not duplicate it (player row is written first).
- Every correct answer writes the campaign row, which is the main write-volume cost.
- Cache can be stale for a few seconds; Sheets is authoritative.
- Sample bonus questions are public in the repo; replace them.
- Consumer Gmail is unsupported. Cells over 49,000 characters are rejected.
- Anyone with edit access to the Sheet can alter data; keep it owner-only.

## Not implemented (later phases)
Procedural questions, mastery, adaptive review, curriculum expansion. Existing questions work unchanged.
