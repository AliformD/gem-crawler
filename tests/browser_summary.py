"""The run summary with no, few and many unlocks, on desktop and phone. Run against the README server.

Pass a folder as the first argument to save pictures there."""
from pathlib import Path
from shutil import which
import sys

from playwright.sync_api import sync_playwright

SIZES = {'desktop': (1440, 900), 'wide': (2000, 1379), 'laptop': (1280, 720), 'phone': (390, 844), 'sideways': (844, 390)}
# Name: heroes unlocked, achievements earned, whether the run was won.
CASES = {'none': (0, 0, False), 'one': (0, 1, False), 'few': (1, 2, False), 'yours': (2, 5, False),
         'many': (5, 24, False), 'win': (1, 4, True)}


def check(browser, size, case, folder):
    width, height = SIZES[size]
    heroes, medals, won = CASES[case]
    page = browser.new_page(viewport=dict(width=width, height=height), reduced_motion='reduce')
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.route('https://**', lambda route: route.abort())
    page.goto('http://127.0.0.1:8765/')
    page.evaluate("showTitlePage('heroes')")
    page.locator('.cc').first.click()
    if page.locator('#hero-play').is_visible():   # a touch or narrow screen shows the hero first
        page.locator('#hero-play').click()
    page.locator('.map-node.open').first.click()
    page.evaluate("""([heroes,medals,won])=>{
        // Everything is already earned, so the end of the run adds nothing by itself.
        profile.career={stats:{},done:allAchievements().map(item=>item.id),half:[]};
        for(const key of Object.keys(CLASSES).filter(key=>!isHeroUnlocked(key)).slice(0,heroes))unlockHero(key);
        runAchievements=allAchievements().slice(10,10+medals);
        for(const item of runAchievements)toast(itemArt(item),item.name,item.desc);
        Object.assign(runStats,{damage:10723,bestCombo:21.25,bestTurn:2054,gems:822});
        floor=13;score=275641;killCount=7;player.level=9;gcMeta.shards+=72;gcMeta.lifetimeXP+=491;
        if(won)finishRun(true,'World 1 cleared','Boss prize: 60 shards. World 2 is now open!');
        else playerDied();
    }""", [heroes, medals, won])
    if folder:
        page.screenshot(path=folder / f'{case}-{size}.png')

    assert page.locator('.toast').count() == 0
    assert page.locator('.run-heroes > div').count() == heroes
    assert page.locator('.run-medals > div:visible').count() == min(medals, 6)
    assert page.evaluate("document.getElementById('overlay').scrollWidth <= innerWidth")
    assert page.evaluate("""[...document.querySelectorAll('.run-summary *')].every(part=>
        part.scrollWidth<=part.clientWidth+1||getComputedStyle(part).display==='inline')""")
    # Nothing in the top row is cut off at the bottom.
    assert page.evaluate("[...document.querySelectorAll('.run-gains > div')].every(part=>part.scrollHeight<=part.clientHeight+1)")
    in_view = """()=>{const box=document.getElementById('ov-btn').getBoundingClientRect();
        return box.top>=0&&box.bottom<=innerHeight;}"""
    assert page.evaluate(in_view)
    assert page.evaluate('''document.querySelector('.run-summary').getBoundingClientRect().bottom <=
        document.getElementById('ov-btn').getBoundingClientRect().top''')
    more = page.locator('#more-medals')
    assert more.count() == int(medals > 6)
    if more.count():
        more.click()
        assert page.locator('.run-medals > div:visible').count() == medals
        assert page.evaluate(in_view)
        if folder:
            page.screenshot(path=folder / f'{case}-{size}-open.png')
    page.locator('#ov-btn').click()
    page.wait_for_selector('#screen-title.active')
    assert not errors, errors
    page.close()
    print(f'{case} on {size} passed')


with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=which('chromium'))
    folder = Path(sys.argv[1]) if len(sys.argv) > 1 else None
    for case in CASES:
        for size in SIZES:
            check(browser, size, case, folder)
    browser.close()
