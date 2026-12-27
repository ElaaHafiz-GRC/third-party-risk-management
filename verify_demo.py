from playwright.sync_api import sync_playwright
from pathlib import Path
import json, os

with sync_playwright() as pw:
    browser = pw.chromium.launch()
    p = browser.new_page(viewport={"width": 1440, "height": 960})
    p.set_default_timeout(6000)
    requests = []
    errors = []
    p.on("pageerror", lambda error: errors.append(str(error)))
    p.on(
        "request",
        lambda req: requests.append(req.url) if req.url.startswith("http") else None,
    )
    p.goto(Path("docs/index.html").resolve().as_uri())
    p.get_by_role("button", name="Registers", exact=True).click()
    p.locator(".row").first.wait_for()
    if os.getenv("AXE_PATH"):
        p.evaluate(Path(os.environ["AXE_PATH"]).read_text(encoding="utf8") + ";void 0")
        issues = p.evaluate(
            """async()=> (await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}})).violations.map(x=>[x.id,x.nodes.slice(0,3).map(n=>n.target)])"""
        )
        print("axe", issues)
        assert not issues
    p.locator(".segments button:enabled").first.click()
    p.locator(".row").first.focus()
    p.keyboard.press("Enter")
    p.get_by_label("Analyst disposition", exact=False).select_option("Escalate")
    p.keyboard.press("Escape")
    assert p.locator(".flag").count() == 1
    with p.expect_download() as dl:
        p.get_by_role("button", name="Export JSON").click()
    record = json.loads(dl.value.path().read_text(encoding="utf8"))
    assert record["records"][0]["review"] == "Escalate" and record["synthetic"]
    p.get_by_role("button", name="Reset demo").click()
    assert p.locator(".flag").count() == 0
    with p.expect_download() as dl:
        p.get_by_role("button", name="Export PDF").click()
    dl.value.save_as("example.pdf")
    assert Path("example.pdf").read_bytes().startswith(b"%PDF-")
    assert b"SYNTHETIC DATA" in Path("example.pdf").read_bytes()
    if os.getenv("AXE_PATH"):
        from pypdf import PdfReader

        report = PdfReader("example.pdf", strict=True)
        assert (
            len(report.pages) == 1
            and "Decision focus" in report.pages[0].extract_text()
        )
    if p.get_by_role("button", name="Next", exact=True).is_enabled():
        p.get_by_role("button", name="Next", exact=True).click()
        assert "2 /" in p.locator(".pager").inner_text()
        p.get_by_role("button", name="Reset demo").click()
    p.set_viewport_size({"width": 375, "height": 812})
    for tab in p.locator("nav:visible button").all():
        tab.click()
        assert p.evaluate("document.documentElement.scrollWidth<=375")
        p.locator(".row").first.click()
        assert p.locator("dialog[open]").evaluate("d=>d.scrollWidth<=d.clientWidth+1")
        p.get_by_text("Close", exact=True).click()
    assert not requests and not errors, (requests, errors)
    browser.close()
    print("Static review, isolation, keyboard, reset, downloads and mobile passed")
