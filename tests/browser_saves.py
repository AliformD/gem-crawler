"""Cards, save slots, resuming a run and dev mode. Run against the README server."""
from shutil import which
from playwright.sync_api import sync_playwright, expect

SEED = """let seed=4321;
Math.random=()=> (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;"""


def check(browser, width, mobile):
    page = browser.new_page(viewport=dict(width=width, height=844), has_touch=mobile, is_mobile=mobile)
    page.set_default_timeout(4000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.route('https://**', lambda route: route.abort())
    page.add_init_script(SEED)
    page.goto('http://127.0.0.1:8765/')

    # A new player owns the Warlord only.
    assert page.locator('.cc[aria-disabled=false]').count() == 1
    expect(page.locator('#continue-run')).to_be_hidden()
    page.evaluate("showTitlePage('heroes')")
    page.locator('.cc[data-c=B]').click(force=True)
    if page.locator('#hero-menu').is_visible():
        expect(page.locator('#hero-play')).to_be_disabled()
        page.locator('#hero-menu').get_by_role('button', name='Back').click()
    assert page.locator('#screen-title.active').count() == 1
    page.locator('.cc[data-c=R]').click()
    if page.locator('#hero-play').is_visible():   # a touch or narrow screen shows the hero first
        page.locator('#hero-play').click()

    # Play a card. On a phone the first tap only explains it.
    page.locator('.map-node.open').first.click()
    page.evaluate("player.mp=18;enemy.hp=enemy.maxHp=100;hand=[newCard('fireball'),newCard('mend')];updateUI()")
    card = page.locator('.hand-card[data-card=fireball]')
    card.tap() if mobile else card.click()
    if mobile:
        assert page.evaluate('enemy.hp') == 100
        expect(page.locator('#hand-hint')).to_contain_text('Fireball')
        card.tap()
    page.wait_for_function('enemy.hp===20 && !resolving')
    assert page.evaluate('player.mp===8 && movesLeft===3 && combo===0')
    expect(page.locator('.hand-card')).to_have_count(1)
    expect(page.locator('#used-pile b')).to_have_text('1')

    # Win, take a reward and come back to the saved run after a reload.
    page.evaluate('enemy.hp=0;checkEnemyDead()')
    page.locator('#ov-grid .reward-card').first.click()
    page.wait_for_selector('#screen-map.active')
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    before = page.evaluate('JSON.stringify([player,deck,currentNodeId,mapData.nodes.map(n=>n.type)])')
    page.locator('.map-node.open').first.click()   # leave in the middle of a stop
    # The run remembers its achievements, also those earned since the map was last open.
    page.evaluate("best('bestCombo',5);checkAchievements()")
    medals = page.evaluate('runAchievements.map(item=>item.id).join()')
    assert 'wins1' in medals and 'combo5' in medals
    page.reload()
    page.locator('#continue-run').click()
    assert page.evaluate('runAchievements.map(item=>item.id).sort().join()') == ','.join(sorted(medals.split(',')))
    assert page.evaluate('JSON.stringify([player,deck,currentNodeId,mapData.nodes.map(n=>n.type)])') == before
    page.locator('.map-head .pause-button:not(#map-back)').click()
    page.locator('#save-quit').click()

    # The other slots are separate games.
    page.locator('#open-saves').click()
    expect(page.locator('.save-slot').first).to_contain_text('Run in progress')
    page.locator('.save-slot').nth(1).get_by_role('button', name='Start new').click()
    page.locator('#saves-menu > button').last.click()
    expect(page.locator('#open-saves')).to_have_text('💾 Save 2')
    expect(page.locator('#continue-run')).to_be_hidden()
    page.reload()
    assert page.evaluate('activeSlot') == 1
    page.locator('#open-saves').click()
    page.locator('.save-slot').nth(2).get_by_role('button', name='Start new').click()
    page.locator('.save-slot').first.get_by_role('button', name='Load').click()
    # Erasing asks first. Cancel and Escape both keep the save.
    page.locator('.save-slot').nth(1).get_by_role('button', name='Copy my game here').click()
    erase = page.locator('.save-slot').nth(1).get_by_role('button', name='Erase')
    erase.click()
    page.locator('#ask-menu').get_by_role('button', name='Cancel').click()
    erase.click()
    page.keyboard.press('Escape')
    expect(page.locator('.save-slot').nth(1)).not_to_contain_text('Empty')
    erase.click()
    page.locator('#ask-yes').click()
    expect(page.locator('.save-slot').nth(1)).to_contain_text('Empty')
    page.locator('#saves-menu > button').last.click()
    expect(page.locator('#continue-run')).to_be_visible()
    real = page.evaluate('localStorage.gc_classes_v1')

    # Dev mode: everything open, a test run high up, then one press back to nothing.
    page.locator('nav[data-page=start] button', has_text='Settings').click()
    page.locator('#dev-mode').check()
    page.locator('#resume').click()
    assert page.locator('.cc[aria-disabled=false]').count() == 6
    page.locator('#open-dev').click()
    page.locator('#dev-options select').nth(0).select_option('templar')
    page.locator('#dev-options select').nth(1).select_option('3')
    page.locator('#dev-options select').nth(2).select_option('9')
    page.locator('#dev-options select').nth(3).select_option('5')
    page.get_by_role('button', name='Raise Strength').click()
    # A village that is under way, without playing for it.
    page.get_by_role('button', name='Move the village forward').click()
    assert page.evaluate("[buildingLevel('hall'),buildingLevel('farm'),camp().workers.length].join()") == '2,2,10'
    assert page.evaluate('document.activeElement.textContent') == '⛺ Move the village forward'
    page.get_by_text('Upgrade one building').click()
    page.get_by_role('button', name='Upgrade Farm', exact=True).click()
    assert page.evaluate("buildingLevel('farm')") == 3
    expect(page.get_by_role('button', name='Upgrade Smithy')).to_be_visible()
    page.get_by_role('button', name='Start test run').click()
    for _ in range(2):
        page.locator('.skill-card').first.click()
    assert page.evaluate("[classKey,world,floor,player.level,metaAtk,overlayMode].join()") == 'templar,3,8,5,1,'
    page.locator('.map-node.open').first.click()
    page.keyboard.press('Escape')
    page.locator('#dev-tab').click()
    page.get_by_role('button', name='+100 gold').click()
    assert page.evaluate('player.gold') >= 100
    page.keyboard.press('Escape')
    page.locator('#dev-tab').click()
    page.locator('#dev-tools').get_by_role('button', name='Move the village forward').click()
    assert page.evaluate("[buildingLevel('hall'),camp().workers.length].join()") == '3,15'
    page.keyboard.press('Escape')
    page.locator('#save-quit').click()
    page.locator('#open-dev').click()
    page.get_by_role('button', name='Reset to a brand-new player').click()
    page.locator('#dev-menu > button').click()
    assert page.locator('.cc[aria-disabled=false]').count() == 1
    assert page.evaluate('gcMeta.shards===0 && !profile.run && !everythingOpen()')
    page.locator('nav[data-page=start] button', has_text='Settings').click()
    page.locator('#dev-mode').uncheck()
    page.locator('#resume').click()
    assert page.evaluate('localStorage.gc_classes_v1') == real
    expect(page.locator('#continue-run')).to_be_visible()
    assert not errors, errors
    page.close()
    print(width, 'cards, saves, resume and dev mode passed')


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=which('chromium'))
    check(browser, 1440, False)
    check(browser, 390, True)
    browser.close()
