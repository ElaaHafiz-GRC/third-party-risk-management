import json, os, sqlite3
from contextlib import closing
from datetime import date
from pathlib import Path
from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import Response
from fastapi.staticfiles import StaticFiles
from starlette.middleware.trustedhost import TrustedHostMiddleware
from pydantic import BaseModel, ConfigDict, Field
import domain as d

app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
app.add_middleware(
    TrustedHostMiddleware, allowed_hosts=["localhost", "127.0.0.1", "testserver"]
)
DB = os.environ.get("LAB_DB", "portfolio-v2.sqlite")


def connect():
    return sqlite3.connect(DB, timeout=5)


@app.middleware("http")
async def guard(r: Request, next_handler):
    if r.method != "GET" and (
        r.headers.get("x-lab") != "1"
        or r.headers.get("origin", str(r.base_url).rstrip("/"))
        != str(r.base_url).rstrip("/")
    ):
        return Response(status_code=403)
    if r.method == "POST" and (
        r.headers.get("transfer-encoding")
        or int(r.headers.get("content-length", "0")) > 50000
    ):
        return Response(status_code=413)
    res = await next_handler(r)
    res.headers.update(
        {
            "Content-Security-Policy": "default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'",
            "Cache-Control": "no-store",
            "X-Content-Type-Options": "nosniff",
        }
    )
    return res


class Change(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    id: int = Field(ge=0)
    version: int = Field(ge=0)
    kind: str
    data: dict[str, str]


def check(kind, data):
    if kind not in d.forms or data.keys() != d.forms[kind].keys():
        raise ValueError("Unexpected fields")
    for key, opt in d.forms[kind].items():
        x = data[key].strip()
        if not x or len(x) > (6000 if opt == "memo" else 140) or "\x00" in x:
            raise ValueError("Check length of " + key)
        if isinstance(opt, list) and x not in opt:
            raise ValueError("Select " + key)
        if isinstance(opt, tuple) and (
            not x.isascii() or not x.isdigit() or not opt[0] <= int(x) <= opt[1]
        ):
            raise ValueError("Check range for " + key)
        if opt == "date" and date.fromisoformat(x).isoformat() != x:
            raise ValueError("Invalid date")
        data[key] = x


def read(c):
    return [
        dict(id=i, version=v, kind=k, data=json.loads(raw))
        for i, v, k, raw in c.execute(
            "select id,version,kind,data from records order by id"
        )
    ]


def write(c, x):
    check(x.kind, x.data)
    raw = json.dumps(x.data)
    if x.id:
        if not c.execute(
            "update records set version=version+1,data=? where id=? and kind=? and version=?",
            (raw, x.id, x.kind, x.version),
        ).rowcount:
            raise HTTPException(409, "Record changed. Reload before editing.")
    else:
        x.id = c.execute(
            "insert into records(kind,data,version) values(?,?,1)", (x.kind, raw)
        ).lastrowid
    c.execute("insert into revisions(id,data) values(?,?)", (x.id, raw))


def initialize():
    with closing(connect()) as c, c:
        c.execute("begin immediate")
        c.execute(
            "create table if not exists records(id integer primary key,version integer,kind text,data text)"
        )
        c.execute(
            "create table if not exists revisions(id integer, data text,stamp text default current_timestamp)"
        )
        if not read(c):
            for kind, *vals in d.seed:
                write(
                    c,
                    Change(
                        id=0,
                        version=0,
                        kind=kind,
                        data=dict(zip(d.forms[kind], vals, strict=True)),
                    ),
                )
            d.analyze(read(c))


initialize()


@app.post("/records")
def save(x: Change):
    try:
        with closing(connect()) as c, c:
            c.execute("begin immediate")
            write(c, x)
            d.analyze(read(c))
            return {"id": x.id}
    except ValueError as e:
        raise HTTPException(422, str(e)) from e


@app.get("/report")
def report(q: str = ""):
    with closing(connect()) as c, c:
        c.execute("begin")
        rows = read(c)
        by_id = {row["id"]: row for row in rows}
        for i, raw, t in c.execute(
            "select id,data,stamp from revisions order by rowid desc"
        ):
            by_id[i].setdefault("history", []).append([t, json.loads(raw)])
        summary = d.analyze(rows)
        return dict(
            title=d.title,
            accent=d.accent,
            forms=d.forms,
            rows=rows,
            summary=summary,
            insight=d.insight(rows),
            synthetic=True,
            answer=d.ask(rows, q[:300]) if hasattr(d, "ask") else None,
        )


app.mount("/", StaticFiles(directory=Path(__file__).parent / "dist", html=True))
