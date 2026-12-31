"""Run with Python Playwright and Chromium against the README server."""
from shutil import which
from playwright.sync_api import expect, sync_playwright

BASE = "http://127.0.0.1:8765/"
SEED = """let seed = 4321;
Math.random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
"""


# A board with no matches and one legal swap: the first two gems of the top row.
ONE_SWAP = """() => {
    board = Array.from({length:ROWS}, (_,r) =>
        Array.from({length:COLS}, (_,c) => 'RYBGP'[(2*r+c)%5]));
    board[0].splice(0, 4, ...'YNYY');
    renderBoard();
}"""


def openings(browser):
    """Every hero opens a fight with their own cards, their powers and a legal board."""
    page = browser.new_page()
    page.route("https://**", lambda route: route.abort())
    page.goto(BASE)
    states = page.evaluate("""() => Object.keys(CLASSES).map(key => {
        profile.unlocked = Object.keys(CLASSES);
        startGame(key);
        travelToNode(0);
        return {own: classCards.every(card => CARDS[card.id].hero === key), cards: classCards.length,
            hand: hand.length, tiles: document.querySelectorAll('.hand-card').length,
            powers: document.querySelectorAll('.bp-btn').length, moves: movesLeft,
            legal: hasLegalSwap(1) && !findMatches().length, face: getComputedStyle(document.querySelector('#e-art')).backgroundImage.includes(
                hasOwnPicture(enemy) ? `foes/${enemy.id}.webp` : 'enemies.webp')};
    })""")
    page.close()
    # The Merchant, fourth in the list, starts with two powers.
    assert states == [dict(own=True, cards=2, hand=2, tiles=2, powers=powers, moves=3, legal=True, face=True) for powers in (1, 1, 1, 3, 1, 1)], states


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

    page.evaluate("showTitlePage('heroes')")
    page.locator('#hero-upgrades').focus()
    page.keyboard.press("Enter")
    activate('#meta-overlay button:has-text("Close")')
    page.evaluate("showTitlePage('heroes')")
    activate(".cc")
    if page.locator("#hero-play").is_visible():   # a touch or narrow screen shows the hero first
        activate("#hero-play")
    page.evaluate("""() => {
        pendingConsumables = {fullMana:true};
        window.travels = 0;
        const travel = travelToNode;
        travelToNode = id => { travels++; travel(id); };
    }""")
    activate('.map-node.open')
    if mobile:
        # A tap only shows what waits there.
        assert page.evaluate("travels === 0")
        expect(page.locator('#map-look')).to_contain_text('health')
        activate('#map-go')
    assert page.evaluate("travels === 1 && player.mp === player.maxMp && !selected")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    assert page.locator("#board .gem").count() == 144

    # Use a fixed opening and real input. Accelerate only animation sleeps.
    page.evaluate("sleep = async () => {}")
    page.evaluate(ONE_SWAP)
    for index, (row, col) in enumerate([(5, 5), (0, 0)]):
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
    page.locator("nav[data-page=start] button", has_text="Settings").click()
    page.locator("#motion").check()
    page.locator("#resume").click()
    page.evaluate("showTitlePage('heroes')")
    page.locator(".cc").first.press("Enter")
    page.keyboard.press("Enter")   # the hero's own screen starts on Play
    page.locator(".map-node.open").first.press("Space")
    assert page.locator("#board .gem").count() == size * size
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    assert page.evaluate("document.documentElement.classList.contains('reduce-motion')")
    # Y N Y Y becomes N Y Y Y at the top left on the board.
    page.evaluate(ONE_SWAP)
    page.locator("#board").press("Enter")
    page.keyboard.press("ArrowRight")
    page.keyboard.press("Space")
    page.wait_for_function("movesLeft === 2 && !resolving", timeout=12000)
    assert page.evaluate("player.gold >= 3 && document.activeElement.id === 'board'")
    page.close()
    print(f"Keyboard {size} passed")


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=which("chromium"))
    openings(browser)
    smoke(browser, 1440, 900, False)
    smoke(browser, 390, 844, True)
    smoke(browser, 360, 740, True)
    for size in [12]:
        keyboard_run(browser, size)
    browser.close()
