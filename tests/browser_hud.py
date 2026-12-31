"""Exercise the combat HUD over HTTP or from a standalone file with networking off."""
from pathlib import Path
from shutil import which
import sys

from playwright.sync_api import sync_playwright, expect


def check(browser, width, mobile, offline):
    page = browser.new_page(viewport=dict(width=width, height=844), has_touch=mobile,
                            is_mobile=mobile, reduced_motion='reduce' if mobile else 'no-preference')
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('requestfailed', lambda req: errors.append(req.url) if offline else None)
    page.route('https://**', lambda route: route.abort())
    page.context.set_offline(offline)
    page.add_init_script("""let seed=4321;
        Math.random=()=> (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;""")
    if offline:
        # Cloud Chromium blocks file navigation. Serve only the packed bytes
        # from an isolated origin and leave all network access disabled.
        url = 'https://gem-crawler.invalid/play'
        page.route(url, lambda route: route.fulfill(
            path=Path(sys.argv[1]).resolve(), content_type='text/html'))
        page.goto(url)
        assert page.evaluate(r'''async () => {
            const images = new Set();
            for(const sheet of document.styleSheets) for(const rule of sheet.cssRules){
                for(const [,src] of rule.cssText.matchAll(/url\("([^"]+)"\)/g)){
                    if(!src.startsWith('data:image/')) return false;
                    images.add(src);
                }
            }
            await Promise.all([...images].map(src=>{
                const img = new Image();
                img.src = src;
                return img.decode();
            }));
            return images.size >= 11 && !navigator.onLine;
        }''')
    else:
        page.goto('http://127.0.0.1:8765/')

    def press(selector):
        item = page.locator(selector).first
        item.tap() if mobile else item.click()

    page.evaluate("unlockHero('sentinel');updateClassCards()")
    page.evaluate("showTitlePage('heroes')")
    press('.cc[data-c=G]')
    if page.locator('#hero-play').is_visible():   # a touch or narrow screen shows the hero first
        press('#hero-play')
    press('.map-node.open')
    if mobile:
        press('#map-go')
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    assert page.evaluate("document.querySelector('#e-art').classList.contains('illustrated')")
    assert page.locator('[role=meter]').count() >= 4
    expect(page.locator('#combo-value')).to_have_text('×1')
    page.locator('#vol-slider').press('ArrowRight')
    press('#mute')
    assert page.evaluate('volumes.master === 0')
    press('#mute')
    assert page.evaluate('volumes.master === .41')
    page.evaluate('bpCharges.smash=4;updateBPUI()')
    press('#bp-smash')
    count = page.locator('#board .gem[data-t=S]').count()
    assert count > 0 and page.locator('.smash-target').count() == count
    press('#bp-smash')
    assert page.evaluate("baState.mode===null && bpCharges.smash===4")
    assert not page.locator('.smash-target').count()
    press('#bp-smash')
    press('.smash-target')
    assert page.evaluate("baState.mode===null && bpCharges.smash===0")
    page.wait_for_function('!resolving')  # smashing a stone can start a cascade

    # Real adjacent swap makes four reds. Two greens fall in line with a third.
    page.evaluate("""() => {
        board = Array.from({length:ROWS}, () => Array(COLS).fill('S'));
        board[0].splice(0,5,...'RSGGS');
        board[1].splice(0,5,...'BRRRG');
        randGem=()=>'S';
        combo=0;updateComboBadge();   // the cascade above may have left one
        renderBoard();
        window.bursts=0;
        new MutationObserver(records=>{
            for(const record of records)for(const node of record.addedNodes)
                if(node.classList?.contains('clear-effects'))bursts++;
        }).observe(document.querySelector('#board'), {childList:true});
    }""")
    press('#cell-0-0')
    press('#cell-1-0')
    expect(page.locator('#combo-value')).to_have_text('×1.13')
    assert page.evaluate('combo===1.25 && movesLeft===2')
    page.wait_for_function('!resolving')
    assert page.evaluate('bursts') == (0 if mobile else 2)
    assert not page.locator('.clear-effects').count()
    assert not errors, errors
    page.close()
    print(width, 'HUD, volume, Smash, combo and effects passed')


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=which('chromium'))
    for width in [1440, 390]:
        check(browser, width, width == 390, len(sys.argv) > 1)
    browser.close()
