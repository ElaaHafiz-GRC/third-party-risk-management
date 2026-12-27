from fastapi.testclient import TestClient
import pytest, server


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setattr(server, "DB", str(tmp_path / "test.sqlite"))
    server.initialize()
    return TestClient(server.app)


def test_roundtrip(client):
    r = client.get("/report").json()
    assert r["synthetic"]
    for row in r["rows"]:
        x = {k: row[k] for k in ["id", "kind", "version", "data"]}
        assert client.post("/records", json=x).status_code == 403
        client.headers.update({"X-Lab": "1"})
        x["data"]["Owner"] = "Demo analyst"
        assert client.post("/records", json=x).status_code == 200
        assert client.post("/records", json=x).status_code == 409
        x["data"]["Name"] = " "
        assert client.post("/records", json=x).status_code == 422
        client.headers.pop("X-Lab")
    server.initialize()
    assert all(
        len(i["history"]) == 2 and i["data"]["Owner"] == "Demo analyst"
        for i in client.get("/report").json()["rows"]
    )


def test_origin(client):
    assert (
        client.post(
            "/records", headers={"X-Lab": "1", "Origin": "https://example.invalid"}
        ).status_code
        == 403
    )


def test_create_and_reject_unknown_fields(client):
    before = client.get("/report").json()["rows"]
    row = before[0]
    item = dict(kind=row["kind"], data=row["data"], id=0, version=0)
    item["data"]["Name"] = "Demo record"
    client.headers.update({"X-Lab": "1"})
    assert client.post("/records", json=item).status_code == 200
    item["data"]["unexpected"] = "invalid"
    assert client.post("/records", json=item).status_code == 422
    after = client.get("/report").json()["rows"]
    assert len(after) == len(before) + 1
    assert after[-1]["data"]["Name"] == "Demo record"
