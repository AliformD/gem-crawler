"""Run with Python Playwright and Chromium against the README server."""
from shutil import which
from playwright.sync_api import sync_playwright

BASE = "http://127.0.0.1:8765/"
SEED = """let seed = 4321;
Math.random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
"""


def openings(browser, file):
    page = browser.new_page()
    page.route("https://**", lambda route: route.abort())
    page.goto(BASE + file)
    states = page.evaluate("""() => Object.keys(CLASSES).map(c => {
        """ + SEED + """
        startGame(c);
        travelToNode(mapData.nodes[0].id);
        return JSON.stringify({c, player, enemy, mapData, board, movesLeft});
    })""")
    page.close()
    assert len(states) == 6
    return states


def smoke(browser, width, height, mobile):
    page = browser.new_page(viewport=dict(width=width, height=height),
                            has_touch=mobile, is_mobile=mobile)
    page.set_default_timeout(5000)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.route("https://**", lambda route: route.abort())
    page.add_init_script(SEED)
    page.goto(BASE)

    def activate(selector):
        control = page.locator(selector).first
        if mobile:
            control.tap()
        else:
            control.click()

    page.locator('button[onclick="showMetaScreen()"]').focus()
    page.keyboard.press("Enter")
    activate('#meta-overlay button:has-text("Close")')
    activate(".cc")
    page.evaluate("""() => {
        pendingConsumables = {fullMana:true};
        window.travels = 0;
        const travel = travelToNode;
        travelToNode = id => { travels++; travel(id); };
    }""")
    activate('g[style*="pointer"] circle')
    assert page.evaluate("travels === 1 && player.mp === player.maxMp && !selected")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    assert page.locator("#board .gem").count() == 169

    # Use a fixed opening and real input. Accelerate only animation sleeps.
    page.evaluate("sleep = async () => {}")
    for index, (row, col) in enumerate([(0, 3), (1, 9)]):
        before = page.evaluate("board")
        for c in (col, col + 1):
            activate(f'[data-r="{row}"][data-c="{c}"]')
        page.wait_for_function("!resolving && !transitioning && !selected")
        assert page.evaluate("movesLeft") == 3 - index
        assert (before == page.evaluate("board")) == (index == 0)
    assert not errors, errors
    page.close()
    print(f"{width}x{height} passed")


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=which("chromium"))
    assert openings(browser, "index.html") == openings(browser, "gem-crawler-v16.html")
    smoke(browser, 1440, 900, False)
    smoke(browser, 390, 844, True)
    smoke(browser, 360, 740, True)
    browser.close()
