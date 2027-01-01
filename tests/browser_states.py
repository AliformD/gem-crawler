"""The effects beside the hero and the enemy, in a real browser. Run against the README server."""
from shutil import which
from playwright.sync_api import sync_playwright, expect

START = """() => {
    openProfile(0,true);
    profile.openAll=true;
    startGame('warlord',1,'7KQ3XC');
    document.querySelector('.map-node.open').click();
    frenzyCount=0;
    updateUI();
}"""
MANY = """() => {
    playerPoison=3;
    for (const id of ['ember_aura','regrowth','domino','encore']) lasting[id]={value:6,turns:CARDS[id].turns,cards:[]};
    updateUI();
}"""

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=which('chromium'))
    errors = []
    for size in (dict(width=1280, height=860), dict(width=360, height=780)):
        page = browser.new_context(viewport=size).new_page()
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.route('https://**', lambda route: route.abort())
        page.goto('http://127.0.0.1:8765/')
        page.evaluate(START)
        frenzy = page.locator('#hero-states [data-state=frenzy]')
        expect(frenzy).to_contain_text('4 more red matches')

        # The same tile lights up, so the highlight of a controller stays on it.
        frenzy.focus()
        page.evaluate('frenzyReady=true;updateUI()')
        expect(frenzy).to_contain_text('×3')
        assert page.evaluate("document.activeElement.dataset.state") == 'frenzy'
        assert page.locator('#board[data-frenzy]').count() == 1

        # With many effects the harmless ones shrink to a picture and a number.
        page.evaluate(MANY)
        ember = page.locator('#hero-states [data-state=ember_aura]')
        expect(ember.locator('b')).to_have_text('3')
        expect(ember.locator('strong')).to_be_hidden()
        expect(page.locator('#hero-states [data-state=poison]')).to_contain_text('-3 health a turn')
        page.locator('#board').focus()
        page.keyboard.press('Tab')
        ember.focus()
        expect(page.locator('#tip')).to_contain_text('Ember Aura')
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')

        # The combo sign never covers the damage of the next attack.
        for wide, high in (size['width'], size['height']), (1366, 768), (1000, 800), (320, 640), (390, 844):
            page.set_viewport_size(dict(width=wide, height=high))
            page.wait_for_timeout(150)   # the board takes its new size a moment later
            page.evaluate('enemy.timer=3;movesLeft=3;combo=12;updateUI()')
            room = page.evaluate("document.querySelector('#combo-disp').getBoundingClientRect().left-document.querySelector('.strike').getBoundingClientRect().right")
            assert room >= 0, (wide, high, room)
        page.set_viewport_size(size)

        page.evaluate('lasting={};playerPoison=0;frenzyReady=false;updateUI()')
        assert page.locator('#hero-states .state').count() == 1
        assert page.locator('#board[data-frenzy]').count() == 0
    assert not errors, errors
    browser.close()
print('Effects show, shrink, explain themselves and go away.')
