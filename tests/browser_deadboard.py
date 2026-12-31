"""A board with no legal swap is reshuffled for free. Run against the README server."""
from shutil import which
from playwright.sync_api import sync_playwright


def enter_fight(page):
    page.evaluate("showTitlePage('heroes')")
    page.locator('.cc').first.click()
    if page.locator('#hero-play').is_visible():   # a touch or narrow screen shows the hero first
        page.locator('#hero-play').click()
    page.locator('.map-node.open').first.click()
    page.wait_for_selector('#screen-game.active #board')


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=which('chromium'))
    page = browser.new_page(viewport=dict(width=1440, height=900))
    page.set_default_timeout(5000)
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.route('https://**', lambda route: route.abort())
    page.add_init_script("""let seed=4321;
        Math.random=()=> (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;""")
    page.goto('http://127.0.0.1:8765/')
    enter_fight(page)

    # BBGB -> BBBG clears three blue gems. RYB refills the holes to
    # complete a pattern with no repeated color within two cells on either axis.
    page.evaluate("""() => {
        board = Array.from({length:ROWS}, (_,r) =>
            Array.from({length:COLS}, (_,c) => 'RYBGP'[(2*r+c)%5]));
        board[0].splice(0,4,...'BBGB');
        const refill = [...'RYB'], original = randGem;
        randGem = () => {
            const gem = refill.shift();
            if (!refill.length) randGem = original;
            return gem;
        };
        renderBoard();
    }""")
    assert page.evaluate('!findMatches().length && hasLegalSwap(1)')
    for col in (2, 3):
        page.locator(f'#cell-0-{col}').click()
    page.wait_for_function("document.querySelector('#log-box').textContent.includes('reshuffled')")
    assert page.evaluate("""!transitioning && !resolving && movesLeft===2 &&
        hasLegalSwap(1) && !findMatches().length""")
    assert not page.locator('#overlay').is_visible()
    # Input still works afterwards.
    tile = page.locator('#board .gem[data-t=R]').first
    position = tile.evaluate('el => [Number(el.dataset.r), Number(el.dataset.c)]')
    tile.click()
    assert page.evaluate('selected') == position
    assert not errors, errors
    browser.close()
    print('Free reshuffle and input passed')
