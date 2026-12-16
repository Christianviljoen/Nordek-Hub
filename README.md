# NORDEK HUB v0.9 — Guided Field Operations

**Implemented candidate — awaiting practical verification.** Fictional demonstration only. No secure authentication, production database, live accounting, email delivery, legal signatures, actual safety certification or physical control.

## Windows review
Open a separate worktree of `dev/v0.9-field-operations` and run `Start-NORDEK-HUB.bat`. Python 3 required. Default http://127.0.0.1:8770/. Keep the terminal open. Prior versions remain untouched. The server is loopback-only; a remote tablet cannot reach the PC using its own localhost. Do not expose the demo server.

## First test: the complete visit
FIELD → My jobs → Guided FIELD → **Load complete visit example**. Select the demo technician (Jordan Technician, selected automatically after load), clock in, open a visit for DEMO – Workshop visit. Complete the initial safety review with fictional details. Record before evidence (test image or reference), prepare quotation using Add BOM / package, select Demo workshop service – five terminals + labour, quantity 1 (prefilled for the training customer). Quote $145 ex GST, $159.50 incl GST. Present, record fictional customer acceptance and optional customer PO. Review pre-start conditions separately. Reserve materials, book/start work, record four terminals used and one actual labour hour, record after evidence, customer acknowledgement and reconcile unused allocation. Invoice handoff is prepared locally. Clock out and review the Admin summary under HUB → Timesheets, or use Administration's link to it. See V0.9-HANDOVER.md.

Training stock: 20 terminals; reserve 5 (physical on hand remains 20; available 15); consume 4 (on hand 16, available 15); release unused allocation of 1 at completion (available 16); reorder threshold 18, suggested 2 if no incoming PO. No actual purchase or email. Existing v0.8 training records are still available using Load training records.

## What is retained
Customers, quote catalogue, versioned flat BOMs, standard tasks, quote snapshots and print preview, inventory and procurement, scheduling, job costing, employee/fleet/equipment records, projects, document references and compliance register, MYOB local handoff, approved logo/icon library, 53 routes and HMI simulation. See V0.8-HANDOVER.md and earlier handovers. Guided records use the guided transitions; older demo records retain their original workflow.

## Tests
Node 18+ and Python 3. No package install.
```text
node tests/core.test.js
node tests/operations.test.js
node tests/procurement.test.js
node tests/assets.test.js
node tests/catalogue.test.js
node tests/guided.test.js
node tests/field-flow.test.js
node tests/foundation.test.js
node tests/navigation.test.js
node tests/app.test.js
python -m unittest discover -s tests -p test_server.py -v
```
Evidence: 524 JS assertions passed in isolated JS runtime (including mocked DOM); static foundation checks passed. Eight Linux HTTP tests passed with disposable fixtures and verified server/test Git hashes. No physical tablet, real browser rendering, signature pointer interaction or Windows launch verification claimed.

## Storage
The existing version 3 browser-local schema is extended with optional visit, shift and training records. Same-origin older data remains readable; original v1/v2 keys are untouched. Port 8770 isolates v0.8 data; there is no automatic cross-port migration. No production data or concurrent-write guarantees.

## Limits
See V0.9-HANDOVER.md. Actual transfer between storeroom and vehicle, multi-location stock and physical return verification, legal e-signature identity/audit, secure media originals, approved WHS templates, secure server-side authorisation, production database, MYOB transmission/reconciliation, real email, supplier PO auto-creation, payroll, fleet km/fuel and equipment lifecycle are not implemented. User review is required before merge. No production deployment.

## Guided usability revision
The active task is first on screen. Successful guided saves bring the next stage into focus; optional evidence, history and deferral controls are collapsed. A unique open shift and active visit resume automatically after refresh. Multiple active visits still require selection. The training quotation starts with its package selected, rather than an empty manual line. Work sections open based on recorded usage, labour and after evidence; previous sections can be reopened. Mocked DOM verifies this behaviour; actual browser/tablet usability remains to be accepted.

## Field workflow correction: labour and extra work
The materials review stays open until Continue to labour, including a clear message where no stock-linked items were quoted. The employee register configures an optional internal hourly resource; technicians no longer select their cost rate. Quoted labour, booked duration and actual time remain distinct. New guided starts open a local job timer; pause/resume, breaks, safety holds, variations and shift close stop the timer. Confirm timer posts measured intervals once; manual confirmation remains for untracked work, including visits begun before this update. Intervals are attributed to their start date in this prototype; overnight splitting, payroll reconciliation and secure time audit are not implemented. While working, Add additional work / variation creates a linked child visit and pauses the original. Separate assessment, evidence, quote, customer approval, pre-start, stock reservation and completion; original signed quote remains immutable. Same-day work shares original site attendance; later booking extension is not automatic. Child work prepares a separate linked invoice draft, not a combined invoice. Customer rejection or deferral supported before work begins; original requires renewed safety review. Actual device/browser verification and consolidation of original and variation invoice into one MYOB transaction remain outstanding.
