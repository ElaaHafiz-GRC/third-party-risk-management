import domain as d


def test_assessment():
    rows = [
        dict(id=i, kind=k, data=dict(zip(d.forms[k], vals)))
        for i, (k, *vals) in enumerate(d.seed, 1)
    ]
    assert d.analyze(rows)["Awaiting assessment"] == 1
    old = rows[0]["score"]
    rows[5]["data"]["MFA enforced"] = "Yes"
    d.analyze(rows)
    assert rows[0]["score"] == old - 15
