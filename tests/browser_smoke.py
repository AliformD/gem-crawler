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
    if file == "index.html":
        page.locator("#class-practice").check()
    states = page.evaluate("""() => Object.keys(CLASSES).map(c => {
        """ + SEED + """
        startGame(c);
        travelToNode(mapData.nodes[0].id);
        return JSON.parse(JSON.stringify({c, player, enemy, mapData, board, movesLeft}));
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


def keyboard_run(browser, size):
    page = browser.new_page(viewport=dict(width=390, height=844))
    page.route("https://**", lambda route: route.abort())
    page.add_init_script(SEED)
    page.goto(BASE)
    page.get_by_role("button", name="Settings").click()
    page.select_option("#size", str(size))
    page.locator("#motion").check()
    page.locator("#resume").click()
    page.locator(".cc").first.press("Enter")
    page.locator("g[role=button]").first.press("Space")
    assert page.locator("#board .gem").count() == size * size
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    assert page.evaluate("document.documentElement.classList.contains('reduce-motion')")
    # Y N Y Y becomes N Y Y Y at the top left for all three sizes.
    page.locator("#board").press("Enter")
    page.keyboard.press("ArrowRight")
    page.keyboard.press("Space")
    page.wait_for_function("movesLeft === 2 && !resolving", timeout=12000)
    assert page.evaluate("player.gold >= 3 && document.activeElement.id === 'board'")
    page.close()
    print(f"Keyboard {size} passed")


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=which("chromium"))
    expected = openings(browser, "gem-crawler-v16.html")
    # First-world opponents gain 35% HP, before any depth scaling.
    for state in expected:
        enemy = state["enemy"]
        enemy["hp"] = enemy["maxHp"] = int(enemy["maxHp"] * 1.35)
    templar = next(state for state in expected if state["c"] == "templar")
    assert templar["player"]["hp"] == templar["player"]["maxHp"] == 120
    templar["player"].update(hp=135, maxHp=135)
    assert openings(browser, "index.html") == expected
    smoke(browser, 1440, 900, False)
    smoke(browser, 390, 844, True)
    smoke(browser, 360, 740, True)
    for size in [12, 11, 13]:
        keyboard_run(browser, size)
    browser.close()
