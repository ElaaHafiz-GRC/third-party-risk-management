"""Build the public snapshot strictly from the checked-in fixtures."""

import json
import domain as d
from pathlib import Path

rows = [
    dict(
        id=i,
        version=1,
        kind=k,
        data=dict(zip(d.forms[k], values, strict=True)),
        history=[],
    )
    for i, (k, *values) in enumerate(d.seed, 1)
]
summary = d.analyze(rows)
payload = dict(
    rows=rows,
    forms=d.forms,
    summary=summary,
    insight=d.insight(rows),
    title=d.title,
    accent=d.accent,
    synthetic=True,
    answer=None,
)
if hasattr(d, "ask"):
    payload.update(
        answer=d.ask(rows, ""), examples={q: d.ask(rows, q) for q in d.questions}
    )
Path("dist/snapshot.json").write_text(json.dumps(payload), encoding="utf8")
