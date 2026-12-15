# NORDEK HUB v0.5 candidate — application foundation

Static GitHub Pages-compatible prototype. Fictional data only. No authentication, authorization, backend, secure storage, real transactions or industrial hardware connectivity.

## Run locally
On Windows, install Python 3 and double-click `Start-NORDEK-HUB.bat`. It opens http://127.0.0.1:8765/ and runs a loopback-only server. Keep the console open. Browser demo records are tied to this exact origin; keep using the same URL and browser profile.

Alternative: `python3 -m http.server 8000` then open http://localhost:8000. No runtime dependencies or build step. For an isolated candidate, set `NORDEK_PORT=8766` in the launching shell; this creates a different browser storage origin. `NORDEK_NO_BROWSER=1` disables automatic browser opening. Do not use the generic HTTP server on an untrusted network.

## Tests
Run from the candidate root with Node 18+ and Python 3:

```text
node tests/core.test.js
node tests/foundation.test.js
node tests/navigation.test.js
node tests/app.test.js
python -m unittest discover -s tests -p test_server.py -v
```
The JavaScript tests include mocked DOM interactions, not a real browser. The Python tests use disposable fictional files, not your runtime data. Visual and Windows acceptance remain required.

`node tests/foundation.test.js` verifies the official asset references and navigation structure. 

`node tests/core.test.js` (Node 18+). Covers quote arithmetic, validation, linked records, duplicate prevention, job lifecycle and invoice drafts.

## Manual browser acceptance checklist (not yet executed)
0. Check the candidate banner, official header logo, portal icons, active navigation and home overview. Test desktop, tablet and narrow phone. Home counts must reflect the current browser's demo state.
1. Create a fictional customer in HUB.
2. Save a quote for that customer. 450 materials + 4 hours × 120 = 930 ex GST, 1,023 incl GST.
3. Accept the quote; verify the same work order appears in FIELD.
4. Start and complete the job; verify HUB status updates.
5. Create one invoice draft; verify both portals show it and cannot create a duplicate.
6. Reload; verify records persist. Test another tab. Simultaneous writes are not supported.
7. Verify HMI start/stop/reset and linked illustrative ladder logic. No physical equipment.
8. Check narrow viewport and keyboard navigation.

## Structure
- assets/manifest.json, branding/, icons/: unmodified official asset library from main
- assets/navigation.js: shared hash navigation, active portal and safe fallback
- serve.py: exact manifest-based local static allowlist
- index.html: existing navigation and views
- assets/styles.css: styling
- assets/core.js: pure business rules and versioned state validation
- assets/app.js: browser UI and local persistence
- assets/simulation.js: existing isolated HMI simulation
- tests/core.test.js: dependency-free tests

## Limits and next steps
One browser profile, local demo records, no concurrency guarantees, no edits/deletes, no user roles, no real customer data. Invoice drafts use the quote total, not actual labour/parts. GST is a fixed illustrative 10%, not tax compliance. Inventory and executive metrics are still illustrative; other planned modules remain placeholders. No actual PLC connectivity. Branch selection removed because it did not filter data.

Next: decide database and hosting, authenticated roles and authorization, server-side validation and transactional numbering, customer record editing, job assignment, actual time/parts, stock transactions, audit trails, backups and tested accounting integration. Keep business and control systems isolated.
