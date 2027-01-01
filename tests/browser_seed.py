"""Run codes and the daily run, with true random luck. Run against the README server.

Two players who share nothing but a code make the same moves and must see the same gems.
Pass a folder as the first argument to also save pictures of the new screens."""
from shutil import which
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright, expect

SHOTS = Path(sys.argv[1]) if len(sys.argv) > 1 else None

# Click the first move that clears something.
MOVE = """() => {
    for (let r=0; r<ROWS; r++) for (let c=0; c<COLS-1; c++) {
        const a=board[r][c], b=board[r][c+1];
        if ([a,b].some(gem=>typeof gem!=='string'||gem==='S'||gem==='K')||a===b) continue;
        board[r][c]=b; board[r][c+1]=a;
        const works=findTriggeredGroups(new Set([`${r},${c}`,`${r},${c+1}`])).length;
        board[r][c]=a; board[r][c+1]=b;
        if (!works) continue;
        clickGem(r,c); clickGem(r,c+1);
        return true;
    }
}"""


def open_game(browser, errors, width=1280, height=860, scale=1, mobile=False):
    page = browser.new_context(viewport=dict(width=width, height=height), device_scale_factor=scale,
                               has_touch=mobile, is_mobile=mobile).new_page()
    page.set_default_timeout(5000)
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.route('https://**', lambda route: route.abort())
    page.goto('http://127.0.0.1:8765/')
    page.evaluate('sleep=async()=>{}')
    return page


def shot(page, name):
    if SHOTS:
        page.wait_for_timeout(700)
        page.screenshot(path=SHOTS / f'{name}.png')


def fight(page, moves):
    """Enter the first open square and return everything seen on the way."""
    if page.locator('#pack-start').is_visible():   # something came home from the last run
        page.locator('#pack-start').click()
    seen = [page.evaluate('JSON.stringify(mapData.nodes.map(n=>[n.type,n.enemyId,n.edges]))')]
    page.locator('.map-node.open').first.click()
    page.evaluate('player.hp=player.maxHp=9999')
    for _ in range(moves):
        assert page.evaluate(MOVE)
        page.wait_for_function('!resolving||transitioning')
        if page.evaluate('transitioning'):
            break
        seen.append(page.evaluate('JSON.stringify([board,enemy.hp,player.hp,hand.map(card=>card.id)])'))
    return seen


def fits(page, dialog):
    assert page.evaluate(f"(()=>{{const d=document.querySelector('{dialog}');return d.scrollWidth<=d.clientWidth+1&&document.documentElement.scrollWidth<=innerWidth;}})()")


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=which('chromium'))
    errors = []

    # The first player starts normally and reads the code in the pause menu.
    one = open_game(browser, errors)
    one.evaluate("showTitlePage('heroes')")
    one.locator('.cc[data-c=R]').click()
    if one.locator('#hero-play').is_visible():   # a touch or narrow screen shows the hero first
        one.locator('#hero-play').click()
    one.locator('.map-head .pause-button:not(#map-back)').click()
    code = one.locator('#menu-code strong').inner_text()
    one.context.grant_permissions(['clipboard-read', 'clipboard-write'])
    one.locator('#menu-code button').click()
    expect(one.locator('#menu-code button')).to_have_text('Copied')
    assert one.evaluate('navigator.clipboard.readText()') == code
    shot(one, 'pause-menu')
    one.locator('#resume').click()
    first = fight(one, 9)

    # The second player types it, in small letters.
    two = open_game(browser, errors, 390, 844, 1, True)
    two.evaluate("showTitlePage('play')")
    two.get_by_role('button', name='Run code').click()
    expect(two.locator('#code-play')).to_be_disabled()
    for wrong, reason in [('hello', 'not right'), ('T1-7KQ3XC', 'needs the Templar'), ('W2-7KQ3XC', 'Beat World 1')]:
        two.locator('#code-input').fill(wrong)
        expect(two.locator('#code-info')).to_contain_text(reason)
        expect(two.locator('#code-play')).to_be_disabled()
    two.locator('#code-input').fill(code.lower())
    expect(two.locator('#code-info')).to_contain_text('Warlord · World 1')
    fits(two, '#code-menu')
    shot(two, 'run-code-phone')
    two.locator('#code-input').press('Enter')
    assert fight(two, 9) == first

    # Losing offers the same run again. A new run has a new code.
    one.evaluate('player.hp=0;transitioning=false;schedulePlayerDeath()')
    again = one.get_by_role('button', name='Play this run again (35% shards)')
    again.wait_for()
    expect(one.locator('.run-again .run-code strong')).to_have_text(code)
    shot(one, 'end-screen')
    again.click()
    assert fight(one, 9) == first
    one.reload()
    one.evaluate('sleep=async()=>{}')
    one.locator('#continue-run').click()
    assert fight(one, 9) == first, 'the fight starts over the same after a reload'
    one.evaluate('leaveRun()')
    one.evaluate("showTitlePage('heroes')")
    one.locator('.cc[data-c=R]').click()
    if one.locator('#hero-play').is_visible():   # a touch or narrow screen shows the hero first
        one.locator('#hero-play').click()
    one.locator('#ask-yes').click()
    if one.locator('#pack-start').is_visible():   # something came home from the last run
        one.locator('#pack-start').click()
    one.wait_for_function('code=>runCode(classKey,world,runSeed)!==code', arg=code)

    # The daily run asks before it ends the saved run, and works for a locked hero.
    for page in (one, two):
        page.evaluate("leaveRun();dailyPlan=(plan=>()=>plan)(dailyPlan('2026-12-29'))")
        page.evaluate("showTitlePage('play')")
        page.get_by_role('button', name='Daily run').click()
        fits(page, '#daily-menu')
    shot(one, 'daily')
    shot(two, 'daily-phone')
    days = []
    for page in (one, two):
        page.locator('#daily-play').click()
        page.locator('#ask-yes').click()
        page.wait_for_function("daily!==''")
        assert page.evaluate('runShardPay') == 1
        expect(page.locator('#world-summary')).to_contain_text('Daily run')
        expect(page.locator('#map-camp')).to_be_hidden()
        days.append(fight(page, 6))
    assert days[0] == days[1]
    for page in (one, two):
        page.evaluate('player.hp=0;transitioning=false;schedulePlayerDeath()')
        page.get_by_role('button', name='Try again').wait_for()
        expect(page.locator('.run-again')).to_contain_text('Best score')
        fits(page, '#overlay')
    shot(two, 'daily-end-phone')
    two.locator('#ov-btn').click()
    two.evaluate("showTitlePage('play')")
    two.get_by_role('button', name='Daily run').click()
    expect(two.locator('#daily-body')).to_contain_text('Best today')
    assert not errors, errors
    browser.close()
print('Run codes and the daily run passed')
