# NORDEK HUB v0.8 — dispatch, assets, attendance and business administration

Development candidate only. Fictional data; no secure multi-device operation, live MYOB connection, tax calculation, payroll, actual document storage or regulatory certification.

## Start Windows review
Open a separate worktree of `dev/v0.8-workforce` and launch `Start-NORDEK-HUB.bat` (Python 3). Default http://127.0.0.1:8769/. Previous branches and browser origins are preserved. All 53 routes remain.

## What is new
- HUB Scheduling: date/start/finish plus active employee, overlapping bookings and leave/travel/training blocks rejected. Daily dispatch board, release or reschedule, FIELD employee-filtered schedule.
- FIELD Log hours: choose fictional employee, clock in, unpaid break start/end, clock out. HUB Timesheets reviews shifts, retains exact UTC timestamps and exports attendance CSV. Job labour and attendance remain separate to avoid double-counting. No automatic payroll.
- Invoice drafts: MYOB handoff queue, customer-only billing summary, manually link existing MYOB quote reference, open MYOB browser app, record verified external invoice number. No API or direct quote URL, no posting; admin mapping fields are preparation only.
- Fleet: business/private trip, date, odometer start/end, purpose, optional job; fuel date, odometer, litres, paid amount, docket reference, totals and dated CSV. No GPS tracking or inferred deduction.
- Equipment: tablets, laptops, tools, test instruments, other equipment; ownership, acquisition cost/date, warranty expiry, planned replacement, assigned employee, assignment history and existing service records.
- Compliance: editable reminders with owner, review/expiry date, status and evidence reference; four fictional examples. Site safety and executive views share records. Not certification.
- Documents: metadata only, reference, version, linked company/customer/employee/asset/project/quote/job. Two example records; FIELD manual references.
- Projects: customer, scope, target, status; link same-customer quotes, derive work orders and project document references. A quote does not need a project.
- Administration: editable company/branch labels and proposed MYOB product/file/account/tax-code mapping. Future secure permissions, accounts, backup, audit and settings belong here; no secrets.
- All v0.7 catalogue/BOM/quote, procurement and job features retained.

## Tests
```powershell
node tests/core.test.js
node tests/operations.test.js
node tests/procurement.test.js
node tests/assets.test.js
node tests/catalogue.test.js
node tests/workforce.test.js
node tests/foundation.test.js
node tests/navigation.test.js
node tests/app.test.js
python -m unittest discover -s tests -p test_server.py -v
```
JavaScript assertions and static checks are run in an isolated JS runtime; UI tests mock the DOM. Windows, actual browser and current Python HTTP regression must be checked locally.

## Data
V4 is stored in nordek.demo.v4. At the same origin, valid v3/v2/v1 is read and upgraded in memory without overwriting prior keys; first successful mutation saves v4. The default new port isolates previous browser data. Example project and documents/compliance are fictional. Prior scheduled jobs may have no time slot and must be reviewed; assigned legacy jobs block the day, unlinked manual names require rebooking. Existing operational rules remain.

## Review
See V0.8-HANDOVER.md, V0.7-HANDOVER.md and older handovers. No production merge/deployment. Full local standards pack still needs consolidation.
