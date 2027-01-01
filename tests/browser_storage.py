"""Pack things from the village storage for a run. Run against the README server.

Pass a folder as the first argument to also save pictures of the screens."""
from shutil import which
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright, expect

SHOTS = Path(sys.argv[1]) if len(sys.argv) > 1 else None
FILL = '''profile.store = {shards: 46.5, gold: 130, items: ['tonic','tonic','ink','smoke','storm_vial','goblet',...Array(7).fill('herb')],
  cards: [], gear: ['R','R','coat','plate']};
  Object.assign(madeCards(), {slots: 2, cards: {masterwork: 2, war_council: 1, ambush: 1, fireball: 2}}); saveMeta()'''


def shot(page, name):
    if SHOTS:
        page.wait_for_timeout(400)
        page.screenshot(path=SHOTS / f'{name}.png')


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=which('chromium'))
    for name, width, height, mobile in (('computer', 1366, 768, False), ('phone', 390, 844, True)):
        page = browser.new_context(viewport=dict(width=width, height=height), device_scale_factor=2 if SHOTS else 1,
                                   has_touch=mobile, is_mobile=mobile, reduced_motion='reduce').new_page()
        page.set_default_timeout(5000)
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.route('https://**', lambda route: route.abort())
        page.goto('http://127.0.0.1:8765/')
        menu = page.locator('#store-menu')
        thing = lambda side, key: page.locator(f'#store-body [data-from={side}][data-key="{key}"]').last
        fits = lambda: page.evaluate("(()=>{const d=document.querySelector('#store-menu'),b=document.querySelector('#store-body');return d.scrollWidth<=d.clientWidth+1&&b.scrollWidth<=b.clientWidth+1&&document.documentElement.scrollWidth<=innerWidth;})()")

        # With only the simple cards a run starts right away.
        page.evaluate("showTitlePage('heroes')")
        page.locator('.cc[data-c=R]').first.click()
        if page.locator('#hero-play').is_visible():   # a touch or narrow screen shows the hero first
            page.locator('#hero-play').click()
        expect(page.locator('#screen-map')).to_be_visible()
        expect(menu).to_be_hidden()

        # During a run the storage can be seen from the village, but nothing can be taken.
        page.evaluate(FILL)
        page.locator('#map-camp').click()
        page.locator('#camp-store').click()
        expect(page.locator('#store-note')).to_contain_text('Locked')
        expect(page.locator('#pack-start')).to_be_hidden()
        assert fits()
        shot(page, f'storage-{name}')
        before = page.evaluate('JSON.stringify([bag, store()])')
        thing('left', 'tonic').click()
        expect(page.locator('#store-look')).to_contain_text('Heal 20 health')
        assert page.evaluate('JSON.stringify([bag, store()])') == before
        page.locator('#store-menu button', has_text='Back').click()
        shot(page, f'village-{name}')
        page.locator('#camp-close').click()

        # Going back from packing keeps the old run.
        page.evaluate('leaveRun()')
        page.evaluate("showTitlePage('heroes')")
        page.locator('.cc[data-c=R]').first.click()
        if page.locator('#hero-play').is_visible():   # a touch or narrow screen shows the hero first
            page.locator('#hero-play').click()
        page.locator('#ask-yes').click()
        expect(menu).to_be_visible()
        page.locator('#store-menu button', has_text='Back').click()
        assert page.evaluate('!!profile.run && JSON.stringify([bag, store()])') == before

        # Pack a few things, put one back, and start.
        page.evaluate("showTitlePage('heroes')")
        page.locator('.cc[data-c=R]').first.click()
        if page.locator('#hero-play').is_visible():   # a touch or narrow screen shows the hero first
            page.locator('#hero-play').click()
        page.locator('#ask-yes').click()
        for key in ('tonic', 'tonic', 'smoke', 'R', 'coat', 'gold', 'shards', 'masterwork 2', 'war_council 1'):
            thing('left', key).click()
        thing('pack', 'tonic').click()
        assert fits()
        # Empty places show how much still fits, and the hero's own cards stand in the deck.
        assert page.evaluate("[document.querySelectorAll('.bag-slot').length,document.querySelectorAll('.bag-slot .thing').length,document.querySelectorAll('.thing-card.own').length].join()") == '6,2,2'
        # The slider sets any amount of gold, without a limit.
        page.locator('#pack-gold').evaluate("slider=>{slider.value=100;slider.dispatchEvent(new Event('input',{bubbles:true}));}")
        assert page.evaluate('[packing.pack.gold,packing.left.gold].join()') == '130,0'
        page.locator('#pack-gold').evaluate("slider=>{slider.value=77;slider.dispatchEvent(new Event('input',{bubbles:true}));}")
        assert page.evaluate('[packing.pack.gold,packing.left.gold].join()') == '100,30'
        # The search finds a card in spite of a typo.
        page.locator('#store-search').fill('ambsh')
        expect(page.locator('.card-pocket')).to_have_count(1)
        expect(thing('left', 'ambush 1')).to_be_visible()
        page.locator('#store-search').press('Escape')
        expect(menu).to_be_visible()
        expect(page.locator('.card-pocket')).to_have_count(7)
        shot(page, f'packing-{name}')
        page.locator('#pack-start').click()
        expect(page.locator('#screen-map')).to_be_visible()
        got = '[bag.join(), player.gold, gcMeta.shards, deck.map(card => card.id + card.rank).join(), metaAtk, player.maxHp - CLASSES.warlord.hp].join(" ")'
        assert page.evaluate(got) == 'tonic,smoke 100 46 fireball2,mend1,iron_wall1,masterwork2,war_council1 1 10'
        assert page.evaluate("[store().gold, store().shards, store().gear.join(), store().items.length].join(' ')") == '30 0.5 R,plate 11'

        # It is all still there after a reload, on both sides.
        page.reload()
        page.locator('#continue-run').click()
        assert page.evaluate(got) == 'tonic,smoke 100 46 fireball2,mend1,iron_wall1,masterwork2,war_council1 1 10'
        assert page.evaluate('store().items.length') == 11

        # A full bag and a full deck take nothing more, for a run played again too.
        page.evaluate('finishRun(false)')
        page.locator('.run-again button', has_text='Play this run again').click()
        for _ in range(7):
            thing('left', 'herb').click()
        expect(page.locator('#store-look')).to_contain_text('full')
        thing('left', 'ambush 1').click()
        assert page.evaluate("[packing.pack.items.length, packing.pack.cards.length, packing.pack.cards.some(({id})=>id==='ambush')].join()") == '6,5,true'
        page.keyboard.press('Escape')
        expect(page.locator('.run-again')).to_be_visible()
        page.evaluate("leaveEndScreen();document.getElementById('overlay').style.display='none'")
        page.evaluate("showTitlePage('play')")
        page.locator('button', has_text='Run code').first.click()
        page.locator('#code-input').fill('W1-7KQ3XC')
        page.locator('#code-play').click()
        page.locator('#pack-start').click()
        assert page.evaluate('[runSeed, bag.length, player.gold].join()') == '7KQ3XC,0,0'

        # The daily run never asks.
        page.evaluate('leaveRun();forgetRun();showDaily()')
        page.locator('#daily-play').click()
        expect(page.locator('#screen-map')).to_be_visible()
        expect(menu).to_be_hidden()
        assert page.evaluate('[bag.length, player.gold, !!daily].join()') == '0,0,true'

        # Between runs the Upgrades screen sends stored shards to a hero. A run in progress locks it.
        page.evaluate("leaveRun();Object.assign(store(),{shards:46.5});loadMeta('warlord').shards=0;saveMeta()")
        send = page.locator('.hero-claim', has_text='storage')
        page.evaluate("showTitlePage('play')")
        page.locator('button', has_text='Upgrades').first.click()
        expect(send).to_be_disabled()
        page.locator('#meta-overlay > button').click()
        page.evaluate('forgetRun()')
        page.evaluate("showTitlePage('play')")
        page.locator('button', has_text='Upgrades').first.click()
        assert page.evaluate("document.getElementById('meta-grid').scrollWidth<=innerWidth")
        shot(page, f'send-{name}')
        send.click()
        expect(send).to_have_count(0)
        assert page.evaluate("[loadMeta('warlord').shards, store().shards].join()") == '46,0.5'
        expect(page.locator('#meta-shards-disp')).to_have_text('46')
        assert not errors, errors
        print(name, 'storage passed')
    browser.close()
