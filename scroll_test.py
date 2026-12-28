"""Offline wheel regression. Run after npm run build. No simulated scrollTo calls."""

from pathlib import Path
from playwright.sync_api import sync_playwright

sizes = [
    (320, 568),
    (375, 667),
    (390, 844),
    (393, 852),
    (414, 896),
    (430, 932),
    (440, 956),
    (768, 1024),
    (1024, 768),
    (1366, 768),
    (1920, 1080),
]


def state(page):
    return page.evaluate("""() => {
 const d=document.scrollingElement,m=document.querySelector('dialog[open]');
 return {body:getComputedStyle(document.body).overflowY,root:getComputedStyle(document.documentElement).overflowY,
 y:Math.round(scrollY),max:Math.max(0,d.scrollHeight-d.clientHeight),extra:d.scrollWidth-d.clientWidth,
 modal:m?m.scrollTop:null,capacity:m?m.scrollHeight-m.clientHeight:0}
 }""")


def unlocked(page):
    s = state(page)
    assert (
        s["extra"] <= 1
        and s["modal"] is None
        and not {s["body"], s["root"]}.intersection({"hidden", "clip"})
    ), s
    return s


def travel(page, direction):
    s = unlocked(page)
    if s["max"] < 2:
        return 0
    edge = s["max"] if direction > 0 else 0
    if abs(s["y"] - edge) <= 1:
        return 0
    page.mouse.move(4, page.viewport_size["height"] // 2)
    page.mouse.wheel(0, direction * (s["max"] + 200))
    page.wait_for_function(
        "down=>down?scrollY+document.scrollingElement.clientHeight>=document.scrollingElement.scrollHeight-1:scrollY<=1",
        arg=direction > 0,
        timeout=3000,
    )
    delta = unlocked(page)["y"] - s["y"]
    assert delta * direction > 0, (delta, s)
    return delta


def modal(page, opener, close, esc=False):
    opener.focus()
    opener.click()
    dlg = page.locator("dialog[open]")
    dlg.wait_for()
    s = state(page)
    assert s["body"] == s["root"] == "hidden" and s["extra"] <= 1, s
    assert dlg.evaluate(
        "el=>el.scrollWidth<=el.clientWidth+1 && el.contains(document.activeElement)"
    )
    if s["capacity"] > 2:
        rect = dlg.bounding_box()
        page.mouse.move(rect["x"] + 8, rect["y"] + rect["height"] * 0.68)
        page.mouse.wheel(0, 800)
        page.wait_for_function(
            "()=>document.querySelector('dialog[open]').scrollTop>0", timeout=3000
        )
        assert state(page)["y"] == s["y"]
    if esc:
        page.keyboard.press("Escape")
    else:
        dlg.get_by_role("button", name=close, exact=True).click()
    dlg.wait_for(state="hidden")
    unlocked(page)
    assert opener.evaluate("e=>document.activeElement===e"), page.evaluate(
        "document.activeElement.tagName"
    )
    return s["capacity"]


def check_viewport(p, w, h, guide=True):
    p.set_viewport_size(dict(width=w, height=h))
    p.locator(".lab h1" if guide else "article").first.wait_for()
    travel(p, -1)
    down = travel(p, 1)
    up = travel(p, -1)
    if guide:
        if w in (320, 390, 1024, 1920):
            modal(
                p,
                p.get_by_role("button", name="Guided demo", exact=True),
                "Close guide",
                w in (390, 1024),
            )
            travel(p, 1)
            travel(p, -1)
        p.get_by_role("button", name="Registers", exact=True).click()
        p.locator(".row").first.wait_for()
        assert p.locator(".row").evaluate_all("""rows=>rows.every(r=>{
    const score=r.querySelector(':scope>b').getBoundingClientRect(),title=r.querySelector('div').getBoundingClientRect();
    return Math.abs(score.top-title.top)<5||score.top<title.bottom && score.bottom>title.top
  })""")
        assert p.locator(".columns").evaluate("el=>el.scrollWidth<=el.clientWidth+1")
        d = travel(p, 1)
        u = travel(p, -1)
        assert d > 0 and u < 0, (d, u, state(p))
        capacity = 0
        if w in (320, 390, 1024, 1920):
            opener = p.locator(".row").first
            capacity = modal(p, opener, "Close", w in (320, 1024))
            if w == 390:
                modal(p, opener, "Close", True)
            travel(p, 1)
            travel(p, -1)
        p.get_by_role("button", name="Analyst workspace", exact=True).click()
        unlocked(p)
        if w == 390:
            p.set_viewport_size(dict(width=568, height=235))
            p.get_by_role("button", name="Registers", exact=True).click()
            opener = p.locator(".row").first
            capacity = modal(p, opener, "Close", True)
            assert capacity > 0, capacity
            travel(p, 1)
            travel(p, -1)
            p.get_by_role("button", name="Analyst workspace", exact=True).click()
        return [w, h, down, up, d, u, capacity]
    return [w, h, down, up]


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        page = browser.new_page()
        page.set_default_timeout(6000)
        page.goto(Path("docs/index.html").resolve().as_uri())
        for w, h in sizes:
            print(check_viewport(page, w, h))
        browser.close()
