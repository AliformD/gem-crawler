"""Pick a color with Recolor Gem and Inject Color by mouse, touch and keyboard on the README server."""
import sys
from shutil import which
from playwright.sync_api import sync_playwright, expect

# No lines anywhere. A yellow gem at 0,1 completes a line of three.
BOARD = """() => {
    board = Array.from({length:ROWS}, (_,r) =>
        Array.from({length:COLS}, (_,c) => 'RYBGP'[(2*r+c)%5]));
    board[0].splice(0, 4, ...'YNYR');
    bpCharges.recolor = 5;
    renderAll(); updateBPUI();
}"""


def check(browser, width, height, mobile, shots):
    page = browser.new_page(viewport=dict(width=width, height=height), has_touch=mobile,
                            is_mobile=mobile, device_scale_factor=2)
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.route('https://**', lambda route: route.abort())
    page.goto('http://127.0.0.1:8765/')
    page.evaluate("profile.unlocked=Object.keys(CLASSES);startGame('arcanist');travelToNode(0)")
    page.evaluate(BOARD)

    def press(selector):
        item = page.locator(selector).first
        item.tap() if mobile else item.click()

    picker = page.locator('.color-picker')
    inside = """() => {
        const box = document.querySelector('.color-picker').getBoundingClientRect();
        const board = document.querySelector('#board').getBoundingClientRect();
        return box.left >= board.left && box.right <= board.right
            && box.top >= board.top && box.bottom <= board.bottom;
    }"""
    press('#bp-recolor')
    for row, col in [(0, 0), (0, 11), (11, 0), (11, 11), (6, 5)]:
        # Corners matter most: the colors must never leave the board.
        page.evaluate('([r,c])=>clickGem(r,c)', [row, col])
        assert page.evaluate(inside), (width, row, col)
    if shots:
        page.evaluate("document.querySelector('#board').scrollIntoView({block:'center'})")
        page.wait_for_timeout(6000)  # let the achievement pop-up leave
        page.screenshot(path=f'{shots}/recolor-{"phone" if mobile else "computer"}.png')
    press('#cell-6-5')
    expect(picker).to_have_count(0)
    press('#cell-0-1')
    expect(picker.locator('button')).to_have_count(6)
    expect(picker.locator('button:disabled')).to_have_text('❄️White')
    moves = page.evaluate('movesLeft')
    gold = page.evaluate('player.gold')
    press('.color-picker button:has-text("Gold")')
    page.wait_for_function('!resolving')
    expect(picker).to_have_count(0)
    assert page.evaluate('bpCharges.recolor') < 5 and page.evaluate('player.gold') > gold
    assert page.evaluate('movesLeft') == moves

    # Inject uses the same colors, for a hero whose color was once fixed.
    page.evaluate("startGame('templar');travelToNode(0)")
    page.evaluate(BOARD)
    page.evaluate("bpCharges.inject=7;updateBPUI()")
    press('#bp-inject')
    for row, col in [(0, 0), (0, 11), (11, 0), (11, 11), (2, 5), (3, 5)]:
        page.evaluate('([r,c])=>clickGem(r,c)', [row, col])
        assert page.evaluate(inside), (width, row, col)
    press('#cell-3-5')
    expect(picker).to_have_count(0)
    press('#cell-0-1')
    expect(picker.locator('button')).to_have_count(6)
    expect(page.locator('.inject-near')).to_have_count(5)
    assert page.evaluate(inside)
    if shots:
        page.screenshot(path=f'{shots}/inject-{"phone" if mobile else "computer"}.png')
    gold = page.evaluate('player.gold')
    press('.color-picker button:has-text("Gold")')
    page.wait_for_function('!resolving')
    assert page.evaluate("player.gold") > gold and page.evaluate("baState.mode===null")

    if not mobile:
        page.evaluate("startGame('arcanist');travelToNode(0)")
        page.evaluate(BOARD)
        press('#bp-recolor')
        page.evaluate('cursorRow=5;cursorCol=5')
        page.locator('#board').focus()
        page.keyboard.press('Enter')
        expect(picker).to_have_count(1)
        page.keyboard.press('Escape')
        expect(picker).to_have_count(0)
        assert page.evaluate("baState.mode==='recolor'&&bpCharges.recolor===5&&!document.querySelector('dialog[open]')")
        page.keyboard.press('Enter')
        page.keyboard.press('Tab')
        label = page.evaluate('document.activeElement.textContent')
        page.keyboard.press('Enter')
        page.wait_for_function('!resolving')
        assert label and page.evaluate("baState.mode===null&&document.activeElement.id==='board'")
    assert not errors, errors
    page.close()
    print(width, 'Recolor and Inject passed')


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=which('chromium'))
    shots = sys.argv[1] if len(sys.argv) > 1 else None
    check(browser, 1440, 900, False, shots)
    check(browser, 390, 844, True, shots)
    browser.close()
