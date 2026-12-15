# NORDEK HUB v0.6 candidate — connected operations

Development demonstration only. Use fictional data. No secure authentication, trusted API, production database, live transactions, real email/order sending or real PLC connectivity.

## Windows review
Open a separate worktree of `dev/v0.6-operations` and double-click `Start-NORDEK-HUB.bat` (Python 3 required). The default is http://127.0.0.1:8767/. Keep the terminal open. `NORDEK_PORT` may override the port; `NORDEK_NO_BROWSER=1` disables browser opening. Use the same browser profile and origin for persistence. Do not use a generic HTTP server on an untrusted network.

The v0.4 and v0.5 installations and Git branches are preserved. The v0.6 default origin is deliberately isolated.

## What to test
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
node tests/foundation.test.js
node tests/navigation.test.js
node tests/app.test.js
python -m unittest discover -s tests -p test_server.py -v
```

Candidate evidence: 232 JavaScript assertions in the isolated JS runtime, plus static foundation checks; eight Linux loopback HTTP tests with disposable fixtures. The UI tests use a mocked DOM, not a browser. Actual Windows, browser and visual acceptance remain required.

## Storage and compatibility
Version 2 data is stored in `nordek.demo.v2`. If no v2 record exists at that origin, existing valid `nordek.demo.v1` data is mapped in memory; the original key is never overwritten. The first successful mutation saves v2 separately. Existing v1 jobs/invoices retain identifiers and values; old accepted quotes are labelled legacy because approval evidence is unavailable. Existing unscheduled v1 jobs enter the scheduling queue. A different port has a different browser origin; old records do not automatically move between ports. No backup/import or concurrent-write guarantees. Use fictional records only.

## Structure
- `index.html`: shared shell and route containers
- `assets/styles.css`: shared visual tokens and form/table components
- `assets/core.js`: unchanged legacy rules and validation
- `assets/operations.js`: current record rules, relationships, validation, compatibility
- `assets/app.js`: forms, shared views, browser persistence
- `assets/navigation.js`, `assets/simulation.js`: unchanged from v0.5
- `assets/manifest.json`, `assets/icons/`, `assets/branding/`: unchanged official library
- `serve.py`: loopback static delivery
- `tests/`: dependency-free domain and mocked UI tests; HTTP server regression tests

## Limits / next decisions
Fictional browser-local records; no trusted authorization, database, audit identities, backup/restore, concurrent transactions or customer data. Single default contact/site per customer; multi-site contacts and addresses, quote PDF/email, discounts/variations, barcode hardware, stock locations/transfers, actual billing/reconciliation, permission matrix, secure attachments, compliance and advanced industrial control are not implemented. Forms and tables need real visual acceptance and realistic-volume performance checks. No production approval implied. Review the v0.6 handover before merging. The complete local standards pack remains separate and must be consolidated without overwriting local edits.
