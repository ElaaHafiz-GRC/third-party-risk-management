"""Run V3 interactions against a disposable local service and the portable demo."""

import os, socket, threading, tempfile, time, json, csv, io
from pathlib import Path
from playwright.sync_api import sync_playwright
import uvicorn


def domain(p):
    def click(t):
        p.get_by_role("button", name=t, exact=True).first.click()

    def pick(name, value):
        p.get_by_label(name, exact=True).first.select_option(value)

    def fill(name, value):
        p.get_by_label(name, exact=True).first.fill(value)

    def has(s):
        assert s in p.locator(".lab").inner_text(), s

    has("Cirrus · 43.3%")
    pick("Disruption scenario", "Cirrus")
    has("Escalate outage")
    assert p.locator(".tally b").last.inner_text() == "100"
    pick("Disruption scenario", "Normal")
    click("Decision")
    fill("Decision rationale", "Waiting for contract")
    click("Approve")
    has("Approval blocked")
    click("Contract")
    pick("Exit deletion clause", "Yes")
    click("Assurance")
    pick("MFA enforced", "Yes")
    pick("Backups tested", "Yes")
    fill("New attestation reference", "Synthetic file P-43")
    click("Reassess for one year")
    assert p.locator(".tally b").last.inner_text() == "40"
    click("Decision")
    fill("Decision rationale", "New contract and tests confirmed")
    click("Approve")
    has("Approve · New contract")


def check(browser, url, offline):
    context = browser.new_context(viewport={"width": 1440, "height": 960})
    p = context.new_page()
    p.set_default_timeout(5000)
    errors = []
    requests = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.on(
        "request",
        lambda r: requests.append(r.url) if r.url.startswith("http") else None,
    )
    p.goto(url)
    p.locator(".lab h1").wait_for()
    original = p.locator(".lab").inner_text()
    if offline:
        p.screenshot(path="dashboard.png", full_page=True)
        if os.getenv("AXE_PATH"):
            p.evaluate(
                Path(os.environ["AXE_PATH"]).read_text(encoding="utf8") + ";void 0"
            )
            issues = p.evaluate(
                """async()=> (await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}})).violations.map(x=>[x.id,x.nodes.slice(0,4).map(n=>n.target)])"""
            )
            print("axe", issues, flush=True)
            assert not issues
    p.get_by_text("Guided demo", exact=True).focus()
    p.keyboard.press("Enter")
    assert p.locator("dialog[open]").count() == 1
    p.keyboard.press("Escape")
    assert not p.locator("dialog[open]").count()
    domain(p)
    assert original != p.locator(".lab").inner_text()
    reports = {}
    for ext in ["JSON", "CSV", "PDF"]:
        with p.expect_download() as dl:
            p.get_by_text("Export " + ext, exact=True).first.click()
        data = dl.value.path().read_bytes()
        if offline:
            Path("case-report." + ext.lower()).write_bytes(data)
        reports[ext] = data
    payload = json.loads(reports["JSON"])
    table = list(csv.reader(io.StringIO(reports["CSV"].decode())))
    assert (
        len(table) == len(payload) + 1
        and table[1][1] == payload["Dataset"]
        and payload["Session trail"] != "No simulated changes"
    )
    assert b"SYNTHETIC DATA" in reports["PDF"]
    if os.getenv("AXE_PATH"):
        from pypdf import PdfReader

        doc = PdfReader(io.BytesIO(reports["PDF"]), strict=True)
        assert payload["Report"] in doc.pages[
            0
        ].extract_text() and "SESSION TRAIL" in "".join(
            page.extract_text() for page in doc.pages
        )
    if p.locator(".queue").count():
        field = p.get_by_label("Find records").first
        field.fill("xyz-not-real-1234")
        assert p.locator(".queue .item").count() == 0
        field.fill("")
        p.get_by_label("Sort", exact=True).first.select_option("Name")
        names = p.locator(".queue .item b").all_text_contents()
        assert names
    with p.expect_navigation():
        p.get_by_text("Reset demo", exact=True).first.click()
    p.locator(".lab h1").wait_for()
    assert original == p.locator(".lab").inner_text()
    for w in (390, 320, 768):
        p.set_viewport_size({"width": w, "height": 844})
        if offline and w == 390:
            p.screenshot(path="mobile.png", full_page=True)
        assert p.evaluate("document.documentElement.scrollWidth<=innerWidth"), w
        for link in p.locator(".labnav button").all():
            link.click()
            assert p.evaluate("document.documentElement.scrollWidth<=innerWidth"), (
                w,
                link.inner_text(),
            )
    if offline:
        assert not requests, requests
    assert not errors, errors
    context.close()


if __name__ == "__main__":
    with (
        tempfile.TemporaryDirectory() as tmp,
        sync_playwright() as pw,
        socket.socket() as sock,
    ):
        os.environ["LAB_DB"] = str(Path(tmp) / "scenario.sqlite")
        sock.bind(("127.0.0.1", 0))
        server = uvicorn.Server(uvicorn.Config("server:app", log_level="error"))
        t = threading.Thread(target=server.run, kwargs={"sockets": [sock]}, daemon=True)
        t.start()
        try:
            for i in range(120):
                if server.started:
                    break
                time.sleep(0.1)
            browser = pw.chromium.launch()
            check(browser, Path("docs/index.html").resolve().as_uri(), True)
            check(browser, "http://127.0.0.1:" + str(sock.getsockname()[1]), False)
            browser.close()
            print(
                "V3 local + offline scenarios, keyboard, reset, layouts and three exports passed"
            )
        finally:
            server.should_exit = True
            t.join(5)
