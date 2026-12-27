from playwright.sync_api import sync_playwright
from pathlib import Path
import tempfile, os, threading, time, uvicorn, socket


def main():
    with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
        os.environ["LAB_DB"] = str(Path(tmp) / "browser.sqlite")
        with socket.socket() as sock:
            sock.bind(("127.0.0.1", 0))
            port = sock.getsockname()[1]
            server = uvicorn.Server(uvicorn.Config("server:app", log_level="warning"))
            t = threading.Thread(
                target=server.run, kwargs={"sockets": [sock]}, daemon=True
            )
            t.start()
            try:
                for _ in range(100):
                    if server.started:
                        break
                    time.sleep(0.1)
                browser = pw.chromium.launch()
                p = browser.new_page(viewport={"width": 1440, "height": 960})
                p.set_default_timeout(9000)
                errors = []
                p.on("pageerror", lambda e: errors.append(str(e)))
                p.goto(f"http://127.0.0.1:{port}")
                p.locator(".row").first.wait_for()
                p.locator(".segments button:enabled").first.click()
                assert p.locator(".row").count() > 0
                p.get_by_text("Clear filters").click()
                p.screenshot(path="dashboard.png", full_page=True)
                p.set_viewport_size({"width": 390, "height": 844})
                p.screenshot(path="mobile.png", full_page=True)
                p.set_viewport_size({"width": 1440, "height": 960})
                if p.locator(".special").count():
                    p.locator(".strip button").first.click()
                    if p.locator("dialog").count():
                        p.get_by_text("Close", exact=True).click()
                    else:
                        p.get_by_text("Clear filters").click()
                if p.locator(".ask").count():
                    box = p.locator(".ask input")
                    box.fill("privileged access")
                    p.get_by_text("Analyze").click()
                    p.get_by_text("Source #1", exact=True).click()
                    p.get_by_text("Close", exact=True).click()
                    box.fill("unknown space station")
                    p.get_by_text("Analyze").click()
                    p.get_by_text(
                        "Insufficient approved evidence", exact=False
                    ).wait_for()
                n = p.locator(".row").count()
                p.locator(".bar").first.click()
                assert 0 < p.locator(".row").count() <= n
                p.get_by_text("Clear filters").click()
                p.get_by_role("searchbox").fill("qqqqqqqq")
                assert p.locator(".row").count() == 0
                p.get_by_role("searchbox").fill("")
                for tab in p.locator("nav button").all():
                    tab.click()
                    p.locator(".row").first.click()
                    p.locator("[name=Owner]").fill("Demo analyst")
                    p.get_by_text("Save record").click()
                    p.locator("dialog").wait_for(state="hidden")
                    p.locator(".row").filter(has_text="Demo analyst").first.wait_for()
                p.reload()
                p.locator(".row").filter(has_text="Demo analyst").first.wait_for()
                with p.expect_download() as download:
                    p.get_by_text("Export JSON").click()
                assert not download.value.failure()
                p.set_viewport_size({"width": 390, "height": 844})
                assert p.evaluate("document.documentElement.scrollWidth<=390")
                assert not errors, errors
                browser.close()
                print("Browser passed")
            finally:
                server.should_exit = True
                t.join(5)


if __name__ == "__main__":
    main()
