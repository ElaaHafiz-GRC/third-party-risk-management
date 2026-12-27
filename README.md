# Third-party risk & supplier assurance

**Which renewals need stronger safeguards, and how many services could fail if one shared provider went offline?**

**[Live Demo](https://elaahafiz-grc.github.io/third-party-risk-management/)** · [Offline HTML](docs/index.html) · [Example executive PDF](example.pdf) · [Mobile view](mobile.png) · [Original lab](README-v1.md)

Open the self-contained demo locally by downloading `docs/index.html` and opening it in a browser. GitHub file view displays source.

The public demo runs entirely in your browser with synthetic records. Review flags are temporary. Use the local FastAPI edition to edit source records and save revisions.

![Running application dashboard](dashboard.png)

## Case study

Northstar Paper is fictional. This exercise uses synthetic data to demonstrate a decision process.

**Skills demonstrated** — Supplier tiering, contractual review, due diligence, concentration analysis and reassessment

Aster Ledger processes restricted payroll data. Inspect vendor 1 and its latest questionnaire. Compare the required incident clause with the underlying evidence. In the local app add a reassessment using the same vendor ID. A positive MFA answer removes one 15-point gap. Confirm the contract and verify mitigation independently before changing the review date.

## Snapshot findings

13 of 30 suppliers depend on Cirrus. Eleven suppliers are high exposure and one lacks a completed assessment. The 43.3% dependency share signals a common failure mode even if suppliers pass individual checks.

**Recommended next step** — Ask the largest dependency group for exit tests and recovery commitments. Review incident notification, deletion and audit rights before renewal.

These results describe the bundled synthetic exercise. Time-based values can change on local refresh or rebuild.

## Guided review

1. Use the summary and chart to identify the largest concentration. Select a nonempty bar to inspect its records.
2. Open a record, inspect the fields and set an analyst disposition. Close the detail pane. Export JSON to retain the full filtered selection with decisions.
3. Export the PDF to brief a stakeholder. It summarizes the portfolio and up to seven priority records from the selection. Reset the demo to clear the review.
4. For changes to the underlying records, run the local service below. Save a change and reopen the record to inspect revision history.

## How to interpret the metrics

Tier contributes 5, 15 or 30 points and data sensitivity contributes 0, 5 or 15. Each absent, negative or unknown answer adds 15, late review adds 10 and each open clause adds 5. Verified remediation reduces the total by 10 with a zero floor. High begins at 60, moderate at 30. The latest dated questionnaire wins, with ID breaking ties. Concentration is each shared provider’s percentage of active inventory by count. The bar numerator flags high exposure or an overdue review.

The analysis and demo fixtures are in [domain.py](domain.py). Reference material is provided for context. Local scoring choices and illustrative mappings have no official standing.

[NIST SP 800-161 Rev. 1 supply chain guidance](https://csrc.nist.gov/pubs/sp/800/161/r1/upd1/final) · [CSF 2.0 GV.SC](https://nvlpubs.nist.gov/nistpubs/CSWP/NIST.CSWP.29.pdf)

## Architecture

```mermaid
flowchart LR
  UI[React and TypeScript] --> API[FastAPI validation]
  API --> Rules[Python analysis]
  API --> DB[(SQLite and revisions)]
  Fixtures[Synthetic fixtures] --> Rules
  Rules --> Snapshot[Build-time snapshot]
  Snapshot --> Static[Isolated HTML demo]
```

The browser demo has no backend or network dependency. It uses a build-time snapshot. Review flags live in the current tab and disappear on reload. Reset clears those flags and filters. The full-stack edition supports validated edits, optimistic version checks, transactional revisions and recalculation. Review flags remain temporary in both editions. V2 defaults to `portfolio-v2.sqlite`, leaving the original database alone. Use a new LAB_DB path for a separate exercise. Do not reuse a V1 file.

## Installation

Use Python 3.12 in a fresh activated virtual environment and Node 24 or newer with npm. From the repository root run

```sh
python -m pip install -r requirements.txt
npm ci
npm run build
python -m uvicorn server:app --host 127.0.0.1 --port 8913
```

Open http://127.0.0.1:8913. The build uses Python to generate the browser snapshot directly from the fixtures. It does not export your SQLite database.

## Tests and evidence

```sh
python -m pytest -q
python -m playwright install chromium
python capture.py
python verify_demo.py
```

Local Windows result — 7 passed, 1 warning in 8.07s. The Starlette test client emitted a deprecation warning. Both Chromium scripts passed. The local review also ran axe-core on the initial browser dashboard and parsed the downloaded PDF. The CI workflow repeats the build, pytest and browser scripts. [View GitHub Actions runs](https://github.com/ElaaHafiz-GRC/third-party-risk-management/actions/workflows/verify.yml). Running the scripts regenerates screenshots and the PDF.

## Boundaries and authorship

The sample treats suppliers equally for concentration and assumes the stated dependencies. It cannot infer cascading outages or validate third-party attestations.

Synthetic, single-user loopback exercise only. No login, tenant isolation, tamper-proof history, live enforcement or assurance opinion. Keep sensitive information out of forms and downloads. PDF output uses a short ASCII summary. Use JSON for full text. The portfolio was developed with AI assistance for implementation, documentation, fixtures and testing. It represents a simulated case study and makes no claim of employment, audit authority or certification.
