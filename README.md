# Third-party risk

ElaaHafiz-GRC | Interactive local portfolio lab using fictional Northstar Paper data. No certification or assurance opinion.

![Running dashboard](dashboard.png)

## Demonstration
Filter High and inspect Finch Vault. Complete a questionnaire with vendor ID 4, then compare the new score. Record follow-up in the vendor action and change its review date.

The most recent assessment wins by review date then ID. Each missing or negative response adds 15 points, including all three for an unassessed supplier. Tier adds 5/15/30, data adds 0/5/15 and overdue review adds 10. Moderate starts at 30 and high at 60. Review dates are reevaluated on load and save. No supplier connections.


Select an outcome bar to filter. Search includes record details. Export JSON includes filtered records and their revisions with portfolio-wide metrics. Print brief uses the visible dashboard.

## Run locally
Use Python 3.12+ in a fresh virtual environment and Node 22+ with npm. From this directory run

```sh
python -m pip install -r requirements.txt
npm ci
npm run build
python -m uvicorn server:app --host 127.0.0.1 --port 8913
```

Open http://127.0.0.1:8913. SQLite seeds on first run. Set LAB_DB to a fresh file path for a separate demo.

## Verification
After building, run in this directory

```sh
python -m pytest -q
python -m playwright install chromium
python capture.py
```

The browser test writes desktop and [mobile](mobile.png) captures and edits only temporary data. Use a disposable LAB_DB for pytest if you want to avoid initializing the default file on import.

## Architecture
```mermaid
flowchart LR
  UI[React + TypeScript] -->|GET report| API[FastAPI]
  UI -->|POST records| API
  API --> Rules[domain.py]
  API -->|transaction| DB[(SQLite records and revisions)]
```

The domain schema drives form controls and server validation. Writes compare versions and recompute outcomes before commit. A failed validation rolls back both the record and revision. History uses UTC and is mutable by anyone with database access.

Single-user loopback only. No login or tenant isolation. Host checks, a custom write header, origin validation, a content security policy and parameterized SQL restrict the demo surface. Keep data synthetic, including exports. No external integrations or live enforcement.
