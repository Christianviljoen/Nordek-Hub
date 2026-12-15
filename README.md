# NORDEK HUB v0.8 candidate — guided tablet workflows

Development demonstration only. Use fictional data. No secure authentication, trusted API, production database, live transactions, real email/order sending or real PLC connectivity.

## Windows review
Open a separate worktree of `dev/v0.8-guided-workflows` and double-click `Start-NORDEK-HUB.bat` (Python 3 required). The default is http://127.0.0.1:8769/. Keep the terminal open. `NORDEK_PORT` may override the port; `NORDEK_NO_BROWSER=1` disables browser opening. Use the same browser profile and origin for persistence. Do not use a generic HTTP server on an untrusted network.

Previous installations and branches are preserved. v0.8 uses a separate browser origin.

## Start here in v0.8
Home → **Load guided example** (once; appends fictional records without resetting). Or load from FIELD → My jobs. Open the demo job card, see approval, site, instructions, scope and duration, start it, record site evidence and actual time, return to the job card and finish it. The completed example shows invoice draft and linked before/after evidence. HUB → Inventory has separate Stock items, Stock movements, Labour & services, BOMs & standard tasks tabs. Standard task builder sets labour minutes and standard unit sale price. Select Material, Labour or Service in a quote; only applicable catalogue choices appear. Scheduling reserves an active employee by date/start/end and blocks overlapping active bookings. Projects, documents and compliance contain linked fictional examples and editable registers; document records are references only, not files. FIELD Site safety and Manuals show related references, not safety approval. See V0.8-HANDOVER.md.

## Existing v0.7 capabilities
- HUB → Inventory → Catalogue / BOMs: non-stock resource register (labour, services, non-stock items, consumables, equipment use, subcontracting), plus versioned flat BOM and service package definitions. Stock items remain in the stock register.
- Package components scale proportionally from a base measurement or remain fixed per package. Price by fixed amount, measured rate, cost markup or target gross margin. Unknown cost is not zero. Quote-specific selling price override needs an internal reason.
- HUB or FIELD → Quotations → New package quotation. Combine single stock/manual/non-stock lines and one-price packages. Choose grouped pricing or one lump sum; show scope tasks without exposing internal recipe, rates or markup.
- The fictional lawn example is supplied with 500 m² base measure, $0.65/m² selling rate and five scope tasks. At 500 m² the estimated cost is $214.50, selling price $325.00 ex GST, $32.50 GST, $357.50 total.
- Use View for internal quotation costing and Customer preview for the customer-facing presentation. Open print / PDF view creates a separate customer-only document with the official PDF logo; print/save as PDF using the browser. Preview/printing do not send or issue a real quotation. Verify printed output on Windows.
- Saved quotes keep recipe revision, resource unit/cost and computed price snapshots. Revisions and price changes do not rewrite historical quotes.
- Customer approval creates a WO with scope checklist, planned stock requirements, consumption and shortage view. Approval does not deduct or reserve stock.
- Job details compare estimated cost with recorded stock, hourly labour and other resource usage. Missing prices are flagged. Recorded cost is not recognised accounting profit.
- Referenced resource units/types and used stock units are locked to protect quantity semantics.

## Existing v0.6 workflows retained
- Customers: add, find and edit customer/company, contact, ABN, billing and site address, notes.
- Quotations: draft with multiple material/labour/service lines, catalogue price suggestions, calculated totals, terms and dates. Mark externally sent; record customer approval evidence or decline. A sent quote can be superseded by a linked revised draft. Approved quotes are locked.
- Work orders: only a recorded customer go-ahead creates a new work order. Schedule and optionally assign an active employee, start, log labour/notes/parts, complete with a summary and record external acknowledgement. Create one invoice draft at the approved quote value.
- Inventory: create/edit SKU, cost/sell price, unit, location, preferred supplier and reorder level. Stock changes via receipts/issues/adjustments or job usage. No negative balances.
- Purchasing: supplier register, draft PO, mark externally ordered, partial/final goods receipts, outstanding quantities and stock movement history. Receipts retain order cost; item master cost is not silently changed.
- Employees, Fleet and Equipment: registers, linked assignments and asset service history. No payroll, licensing, roadworthiness or safety certification.
- Executive: quote pipeline, stock cost summary, workload and record counts derived from the same records. No fictitious recognised revenue/profit.
- Navigation, approved logos/icons, HMI simulation and 53 routes remain. Remaining placeholders are deliberate.

## Tests
From the candidate root (Node 18+ and Python 3, no package install):
```text
node tests/core.test.js
node tests/operations.test.js
node tests/procurement.test.js
node tests/assets.test.js
node tests/catalogue.test.js
node tests/guided.test.js
node tests/foundation.test.js
node tests/navigation.test.js
node tests/app.test.js
python -m unittest discover -s tests -p test_server.py -v
```

Candidate evidence: 432 JavaScript assertions in the isolated JS runtime, plus static foundation checks; eight Linux loopback HTTP tests with disposable fixtures. The UI tests use a mocked DOM, not a browser. Actual Windows, browser and visual acceptance remain required.

## Storage and compatibility
Version 3 data is stored in `nordek.demo.v3`. On the same browser origin, when no v3 record exists, valid v2 data is mapped in memory; if v2 is absent, valid v1 is mapped through v2. The original v1/v2 keys are not overwritten. The first successful mutation saves v3 separately. The fictional lawn package and five example resources are seeded in the v3 model; historical v2 stock-linked quotes retain stock requirements but their historical costs are explicitly unknown. Existing accepted/locked quote totals and IDs remain. A different port has a different browser origin, so 8769 starts an isolated demo rather than importing records from 8767. No backup/import or concurrent-write guarantees. Use fictional records only.

## Structure
- `index.html`: shared shell and route containers
- `assets/styles.css`: shared visual tokens and form/table components
- `assets/core.js`: unchanged legacy rules and validation
- `assets/operations.js`: unchanged v0.6 record rules, relationships and validation
- `assets/catalogue.js`: v3 catalogue, package scaling/pricing, snapshots, customer document view and job-cost extension
- `assets/app.js`: forms, shared views, browser persistence
- `assets/navigation.js`, `assets/simulation.js`: unchanged from v0.5
- `assets/manifest.json`, `assets/icons/`, `assets/branding/`: unchanged official library
- `serve.py`: loopback static delivery
- `tests/`: dependency-free domain and mocked UI tests; HTTP server regression tests

## Limits / next decisions
Fictional browser-local records; no trusted authorisation, database, audit identities, backup/restore, concurrent transactions or real customer data. Customer-only print content is separated, not a security boundary for the application. Browser printing has not had Windows visual acceptance. Flat BOMs only; no nested assemblies, manufacturing/build transactions, stock reservations, automated PO creation, multi-location inventory, unit conversion or procurement planning engine. One current resource price per unit, two-decimal quantities, fixed illustrative 10% GST, per-line rounding, current item cost for stock usage (not FIFO/weighted average). Unit and resource type changes after reference are restricted. Fixed resources apply once per package line; proportional resources scale from the base measure. No recurring billing, minimum charge rules, tax category matrix, automatic email, production accounting, multi-contact/site records, authenticated permissions, secure attachments, complete audit trail, live hardware or regulatory certification. Actual recorded costs may omit unentered expenses. Completion checklist remains advisory; outstanding tasks should be described in completion summary. Quote-specific override has a recorded internal reason, not an approval hierarchy. Existing remaining placeholder routes remain. Real visual, print, accessibility, performance and Windows acceptance are required. Review V0.8-HANDOVER.md before merging. Complete local standards pack still needs safe consolidation.

## Additional v0.8 limits
Single-employee same-day booking, no working-hours/leave enforcement, travel auto-planning, team or multi-day reservation. Existing date-only bookings do not block times until rescheduled. Browser-local camera capture/file selection (large photos resized to fit the existing per-image limit; quota applies), reference-only seeded evidence; no secure uploads, no PDF/photo attachment to MYOB, no automated email. Project linkage is quote-based; purchase orders, budgets and milestones not integrated. Documents are metadata and revision references only, not secure files. Compliance due status is informational, no notifications or verification. Demo technician filter is not authentication. Attendance clock-in/out, MYOB live connection, fleet odometer/fuel, expanded equipment lifecycle, and production ADMIN settings remain pending. Do not use real data.

## MYOB placeholder
HUB → Work orders or Invoice drafts → Send to MYOB (demo). Creates or reuses the local invoice draft, records a single prepared-local status and shows copyable approved charge/evidence-reference data. No external transmission or MYOB import format; no API or credentials. FIELD can prepare drafts; office handles handoff in the demo (not enforced security).

## Tablet camera
FIELD → Site photos → Open tablet camera requests the native rear-camera capture picker; Choose from device is the fallback. Preview before saving. On supported browsers large images are decoded and resized to JPEG locally. No continuous camera access. Actual device capture/resize requires tablet testing. The development server remains loopback-only; 127.0.0.1 on a tablet is the tablet itself, not the Windows PC. Use a future approved secure tablet-accessible deployment; do not expose this fictional-data server.
