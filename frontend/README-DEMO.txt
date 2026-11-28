AGRICHAIN PROFESSIONAL V2 — COMPLETE DASHBOARD FRONTEND

RUN THE PROJECT
Extract the ZIP and open the whole folder in VS Code. Open index.html with Live
Server. No application build or npm install is needed. Alternatively run:
  python -m http.server 8765
Then open http://localhost:8765 in a modern browser.

The original V2 design, forms, function names and storage key are retained.
The supplied original project folder was not modified.

SAVED DATA
The localStorage key remains agrichain_demo_state_v1. Existing records are retained,
and ID counters are repaired. Legacy records without timestamps are labelled as
such; unassigned old sensor readings are not attributed to a particular batch.
Storage belongs to a browser origin: scheme, hostname and port. Keep the same
Live Server address/port to reuse old data. Use footer Export/Import demo data to
transfer records between origins or browsers. Import asks before replacing records.
This frontend uses a shared demo farm/workspace without account authentication.

WORKING VIEWS
Admin: Overview registration and activity; searchable Stakeholders; Transactions.
Supplier: Input Records and supplier Transactions.
Farmer: Batches, IoT Monitor, and transactions for batches and linked inputs.
Certifier: Certificates and Compliance with review checks, notes, evidence references,
           approval/change requests and preparation of a certificate.
Transporter: Shipments and Conditions with checkpoint history, humidity/temperature
             alerts, locations, delivery status and a chart.
Retailer: Received Batches and QR Verification with SVG download, link copying and
          a preview of the selected batch in the consumer view.
All transaction views use saved operational records, with search and CSV export.
The sidebar becomes a horizontal navigation bar on small screens.

END-TO-END WALKTHROUGH (EMPTY STORAGE)
1. Supplier: Use demo data, then Record Input. Close the transaction dialog.
2. Farmer > Batches: Use demo data, then Register Batch. This creates BATCH-001
   linked to INP-001. In previously used storage, use the actual generated IDs.
3. Farmer > IoT Monitor: select that batch and Take reading. The simulated feed
   updates every 5 seconds while this monitor is open and the browser tab is visible.
   Pause/Resume control it. Up to 120 readings per batch are retained.
4. Certifier > Compliance: choose the batch, review linked evidence, check both
   boxes, add notes and Approve review. Approval requires linked compliant inputs.
   Request changes blocks certificate issuance until the review is resolved.
5. Prepare certificate: choose type, body and a current/future expiry date;
   optionally select a file and add notes. Issue Certificate. Only the evidence
   filename is stored; the file is not uploaded. Custody never moves backwards.
6. Transporter > Shipments: enter batch, location, temperature and humidity, select
   In Transit, then Record Checkpoint. Repeat with Delivered. Review Conditions.
   Demo alerts trigger above 30 C or 80% humidity; these are illustrative thresholds,
   not product safety standards.
7. Retailer: enter the delivered batch and outlet, then Confirm Receipt.
   Receipt before delivery and duplicate receipts are rejected.
8. QR Verification: select the batch, Generate QR, then Preview consumer view.
   Inspect origin, certification, batch-specific sensors and provenance.
9. Check Admin and Farmer Transactions, then reload to verify persistence.

QUICK DEMO
Consumer's Load demo batch seeds a complete example if no batches exist. Operational
Use demo data buttons fill forms. Transporter/Retailer demo buttons prepare an
actionable example and required demo prerequisites when no eligible batch exists;
they do not roll back or overwrite completed batches. To test every stage yourself,
follow the walkthrough before loading the completed consumer example.

QR LINKS
Real QR codes contain this app's URL and #verify/BATCH-ID. Generation uses a bundled
library and does not need an external QR service. Preview uses this browser's data.
A phone cannot reach localhost on your computer; cross-device use needs a reachable
hosted URL and the same records imported into that browser. The QR does not publish
or embed the full ledger.

SIMULATION BOUNDARY
Blockchain hashes/blocks, wallet status, IPFS CIDs and sensors are simulated.
There is no wallet signing, smart contract, IPFS upload or MQTT/ESP32 connection.
Expired certificates do not verify a product. Review approval and certification
are separate: approving a review alone does not issue a certificate.
The original photographic homepage preview is an example. Network totals and
admin activity use saved records. Existing photographs and Google Fonts need
internet; system font fallbacks preserve the layout offline.

TESTS
See TEST_REPORT.md. Optional automated re-run:
  npm install
  npx playwright install chromium
  Start a local server for this folder at http://127.0.0.1:8765
  npm test
Tests use isolated browser contexts and do not overwrite normal browser data.
Set AGRICHAIN_BASE_URL or AGRICHAIN_BROWSER_PATH to override the server/browser.
No test dependencies are required to run the app.

FILES
index.html, css/styles.css: retained V2 shell and visual design.
css/dashboard.css: new components and mobile navigation.
js/dashboard.js: routing, shared ledger, migration, monitoring, reviews and QR.
js/qrcode.js: qrcode-generator 1.4.4; see THIRD_PARTY_NOTICES.txt.
Other js files: retained core flows with validation/state consistency fixes.
tests/: workflow, migration/validation and demo/import browser tests.
