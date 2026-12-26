"""Aim cards at the board by mouse, touch and keyboard, and read the Cards tab. Run against the README server.

Pass a folder as the first argument to save pictures there."""
import sys
from shutil import which
from playwright.sync_api import sync_playwright, expect

BOARD = """() => {
    board = Array.from({length:ROWS}, (_,r) =>
        Array.from({length:COLS}, (_,c) => 'RYBGP'[(2*r+c)%5]));
    board[6][5] = 'K';
    player.mp = player.maxMp;
    hand = ['turntable','stir','magnet_pull','light_fuse','bomb_walk'].map(id => newCard(id));
    renderAll();
}"""


def check(browser, width, height, mobile, shots):
    page = browser.new_page(viewport=dict(width=width, height=height), has_touch=mobile,
                            is_mobile=mobile, device_scale_factor=2)
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('console', lambda line: errors.append(line.text) if line.type == 'error' and 'ERR_FAILED' not in line.text else None)
    page.route('https://**', lambda route: route.abort())
    page.goto('http://127.0.0.1:8765/')
    page.evaluate("profile.unlocked=Object.keys(CLASSES);startGame('arcanist');travelToNode(0);enemy.hp=enemy.maxHp=9999")
    page.evaluate(BOARD)
    name = 'phone' if mobile else 'computer'

    def press(selector, times=1):
        item = page.locator(selector).first
        for _ in range(times):
            item.tap() if mobile else item.click()

    def play(card):   # a touch reads the card first
        press(f'#hand [data-card={card}]', 2 if mobile else 1)

    def shot(what):
        if shots:
            page.locator('#board').scroll_into_view_if_needed()
            page.wait_for_timeout(300)
            page.screenshot(path=f'{shots}/{what}-{name}.png')

    picker = page.locator('.color-picker')
    inside = """() => {
        const box = document.querySelector('.color-picker').getBoundingClientRect();
        const board = document.querySelector('#board').getBoundingClientRect();
        return box.left >= board.left && box.right <= board.right
            && box.top >= board.top && box.bottom <= board.bottom;
    }"""
    play('turntable')
    expect(page.locator('#hand .aiming')).to_have_count(1)
    for row, col in [(0, 0), (0, 11), (11, 0), (11, 11), (4, 4)]:
        page.evaluate('([r,c])=>clickGem(r,c)', [row, col])
        assert page.evaluate(inside), (width, row, col)
        expect(page.locator('#board .aimed')).to_have_count(9)
    shot('turntable')
    mana = page.evaluate('player.mp')
    press('.color-picker button:has-text("Right")')
    page.wait_for_function('!resolving')
    assert page.evaluate('player.mp') < mana and page.evaluate("baState.mode === null && hand.length >= 4")

    # Choosing the same card again puts it back for free.
    page.evaluate(BOARD)
    play('stir')
    mana = page.evaluate('player.mp')
    play('stir')
    assert page.evaluate("baState.mode === null && hand.length === 5") and page.evaluate('player.mp') == mana

    play('light_fuse')
    expect(page.locator('#board .bomb-ready')).to_have_count(1)
    press('#cell-6-5')
    page.wait_for_function('!resolving')
    assert page.evaluate("!hand.some(card => card.id === 'light_fuse')")

    page.evaluate(BOARD)
    play('bomb_walk')
    expect(page.locator('#hero-states')).to_contain_text('next turn')
    page.evaluate("board[5].splice(3,2,'N','N');board[5][5]='G';board[6][5]='N';board[5][5]='K';startPlayerTurn();renderAll()")
    expect(page.locator('#board .bomb-ready')).to_have_count(1)
    shot('bomb-runner')
    press('#cell-5-5')
    press('#cell-6-5')
    page.wait_for_function('!resolving&&movesLeft===2')
    assert page.evaluate("!lasting.bomb_walk")

    if not mobile:
        page.evaluate(BOARD)
        play('magnet_pull')
        page.keyboard.press('Escape')
        assert page.evaluate("baState.mode === null && !document.querySelector('dialog[open]')")
        play('magnet_pull')
        page.evaluate('cursorRow=2;cursorCol=2')
        page.locator('#board').focus()
        page.keyboard.press('Enter')
        page.keyboard.press('Tab')
        page.keyboard.press('Enter')
        page.wait_for_function('!resolving')
        assert page.evaluate("baState.mode === null && document.activeElement.id === 'board'")
        # Hovering shows the tiles before the click.
        page.evaluate(BOARD)
        play('turntable')
        page.locator('#cell-4-4').hover()
        expect(page.locator('#board .aimed')).to_have_count(9)
        page.keyboard.press('Escape')

    page.evaluate("profile.career={stats:{},done:['wins1','combo5','turn300']};showCareer()")
    page.locator('[data-career=cards]').click()
    total = page.evaluate('Object.values(CARDS).filter(card => card.earn || card.boss).length')
    expect(page.locator('.card-shelf .deck-card')).to_have_count(total)
    expect(page.locator('.card-shelf .closed')).to_have_count(total - 3)
    assert page.evaluate("document.getElementById('career-menu').scrollWidth <= innerWidth")
    if shots:
        page.wait_for_timeout(300)
        page.screenshot(path=f'{shots}/cards-tab-{name}.png')
    page.locator('[data-career=medals]').click()
    expect(page.locator('.medal-prize')).to_have_count(page.evaluate('Object.keys(EARNED_CARDS).length'))
    if shots:
        page.screenshot(path=f'{shots}/achievements-{name}.png')
    assert not errors, errors
    page.close()
    print(name, 'aiming passed')


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=which('chromium'))
    folder = sys.argv[1] if len(sys.argv) > 1 else None
    check(browser, 1440, 900, False, folder)
    check(browser, 390, 844, True, folder)
    browser.close()
