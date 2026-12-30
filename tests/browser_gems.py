"""The Jeweler's gem table: combine, spend and mine, with a mouse and on a phone."""
from shutil import which
from sys import argv

from playwright.sync_api import sync_playwright

URL = 'http://127.0.0.1:8765/'
SETUP = '''startGame('warlord');
const c = camp();
Object.assign(c.built, {prospector: 2, hall: 5});
c.plots.prospector = 'prospector';
for (const name of ['Mora', 'Bram', 'Tilly', 'Osk']) hire(c, {name, skills: {jewels: 2}}).energy = 9;
Object.assign(c.gems, {R: 27, B: 3, R2: 4, G2: 1, Y3: 1});
c.food = 40; store().gold = 900; c.lands = REGIONS.flatMap(region => region.lands); c.known = spotCount(c);
const spot = (type, slot, pay) => ({key: type, type, slot, pay, stay: 9, crew: [], left: 0});
c.spots = [spot('great_vein', 3, [{kind: 'gems', color: 'B', size: 3, amount: 3}, {kind: 'gems', color: 'B', size: 2, amount: 4}, {kind: 'rainbow', amount: 1, chance: .1}]),
  spot('rainbow_cave', 9, [{kind: 'rainbow', amount: 1}, {kind: 'gems', color: 'P', size: 2, amount: 7}])];
showMapScreen();'''

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=which('chromium'))
    for width, height, touch in ((1366, 768, False), (390, 844, True)):
        context = browser.new_context(viewport={'width': width, 'height': height}, has_touch=touch, reduced_motion='reduce', device_scale_factor=2)
        page = context.new_page()
        page.set_default_timeout(5000)
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.route('https://**', lambda route: route.abort())
        page.goto(URL)
        page.evaluate(SETUP)

        def shot(name):
            if len(argv) > 1:
                page.screenshot(path=f'{argv[1]}/{width}-{name}.png')

        gems = lambda *keys: page.evaluate('keys => keys.map(key => camp().gems[key]).join()', list(keys))
        page.locator('#map-camp').click()
        page.locator('#camp-spots [data-post="great_vein"]').click()
        assert 'Everyone needs' in page.locator('#camp-info').inner_text()
        shot('vein')
        page.locator('.camp-tabs [data-view="village"]').click()
        page.locator('#camp-spots [data-post="prospector"]').click(position={'x': 20, 'y': 70})
        shot('jeweler')

        # One, then all that are left, then a giant one. The next level is still locked.
        page.locator('[data-combine="R2"]').first.click()
        assert gems('R', 'R2') == '22,5'
        page.locator('[data-combine="R2"]').last.click()
        assert gems('R', 'R2') == '2,9'
        page.locator('[data-combine="R3"]').first.click()
        assert gems('R2', 'R3') == '4,1'
        assert page.locator('[data-gem-color="rainbow"]').count() == 0

        # Another color shows its own work, and nothing can be made from too few gems.
        page.locator('[data-gem-color="B"]').click()
        assert page.locator('[data-combine]:enabled').count() == 0
        assert page.locator('[data-order="cutB"]').count() == 1 and page.locator('[data-order="cutR"]').count() == 0
        page.locator('[data-gem-color="R"]').click()
        page.locator('[data-order="grandR"]').click()
        assert page.evaluate('camp().sites.prospector.order') == 'grandR'
        assert gems('R3') == '0'
        page.evaluate('campStep(); renderCamp()')
        assert page.evaluate('store().shards') >= 25

        # The top level makes rainbow gems.
        page.evaluate("camp().built.prospector = 3; for (const c of 'RGBYP') Object.assign(camp().gems, {[c + 3]: 1, [c + 2]: 2}); store().gold = 99; for (const w of camp().workers) w.energy = 9; renderCamp()")
        page.locator('[data-gem-color="rainbow"]').click()
        page.locator('[data-combine="rainbow"]').first.click()
        assert gems('rainbow', 'R3') == '1,0'
        shot('rainbow')
        page.locator('[data-order="rainbow_setting"]').click()
        assert page.evaluate('camp().sites.prospector.order') == 'rainbow_setting'
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        assert page.evaluate("(() => { const e = document.getElementById('camp-info'); return e.scrollWidth <= e.clientWidth; })()")
        assert not errors, errors
        print(width, 'gem table passed')
        context.close()
    browser.close()
