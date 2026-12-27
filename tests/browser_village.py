"""Exercise the village board with a real mouse and a real finger."""
from shutil import which
from sys import argv

from playwright.sync_api import sync_playwright

URL = 'http://127.0.0.1:8765/'

SETUP = '''startGame('warlord');
const c = camp();
hire(c, {name: 'Mora', skills: {scouting: 2}});
c.lands = REGIONS.flatMap(region => region.lands);
c.spots = [
  {key: 'a', type: 'forest', slot: 0, pay: [{kind: 'wood', amount: 4}], stay: 9, crew: [], left: 0},
  {key: 'b', type: 'vault', slot: 7, pay: [{kind: 'ink', amount: 1}], stay: 9, crew: [], left: 0},
  {key: 'c', type: 'lake', slot: 4, pay: [{kind: 'food', amount: 5}], stay: 9, crew: [], left: 0},
  {key: 'd', type: 'quarry', slot: 2, pay: [{kind: 'stone', amount: 5}], stay: 9, crew: [], left: 0},
];
c.known = spotCount(c); c.wood = 32; c.stone = 9; c.food = 30; store().gold = 60; workerById(1).skills = {wood: 1};
showMapScreen();'''


def drag(page, source, target):
    a, b = source.bounding_box(), target.bounding_box()
    page.mouse.move(a['x'] + a['width'] / 2, a['y'] + 24)
    page.mouse.down()
    page.mouse.move(a['x'] + 40, a['y'] + 60, steps=4)
    page.mouse.move(b['x'] + b['width'] / 2, b['y'] + 24, steps=6)
    page.mouse.up()
    page.wait_for_timeout(60)


def shot(page, width, name):
    if len(argv) > 1:
        page.screenshot(path=f'{argv[1]}/{width}-{name}.png')


def crew(page, key):
    return page.evaluate('key => postByKey(key)?.crew ?? null', key)


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=which('chromium'))
    for width, height, touch in ((1366, 768, False), (390, 844, True)):
        context = browser.new_context(viewport={'width': width, 'height': height}, has_touch=touch, reduced_motion='reduce')
        page = context.new_page()
        page.set_default_timeout(5000)
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.route('https://**', lambda route: route.abort())
        page.goto(URL)
        page.evaluate(SETUP)
        page.locator('#map-camp').click()
        worker = lambda number: page.locator(f'.worker[data-worker="{number}"]')
        spot = lambda key: page.locator(f'#camp-spots [data-post="{key}"]')

        # Drag a worker out, move them to another spot, and bring them home.
        energy = page.evaluate('workerById(1).energy')
        drag(page, worker(1), spot('a'))
        assert crew(page, 'a') == [1]
        assert page.evaluate('workerById(1).energy') == energy - 1
        drag(page, spot('a').locator('.pawn'), spot('d'))
        assert crew(page, 'a') == [] and crew(page, 'd') == [1]
        drag(page, spot('d').locator('.pawn'), page.locator('#camp-crew'))
        assert crew(page, 'd') == [] and page.evaluate('workerById(1).energy') == energy

        # The board shows what the workers standing there will really bring.
        reward = lambda: spot('a').locator('.chip').inner_text().strip()
        assert reward() == '4'
        drag(page, worker(1), spot('a'))
        if not touch:     # on a phone the second worker is off the side of the screen
            drag(page, worker(2), spot('a'))
        raised = page.evaluate("postPlan(postByKey('a'), postByKey('a').crew.map(workerById)).gains[0].amount")
        assert raised > 4 and reward() == str(raised) and spot('a').locator('.chip.raised').count() == 1
        while spot('a').locator('.pawn').count():
            drag(page, spot('a').locator('.pawn').first, page.locator('#camp-crew'))
        assert reward() == '4'

        # A spot that needs a skill turns the wrong worker away.
        drag(page, worker(1), spot('b'))
        assert crew(page, 'b') == []

        # A bigger group brings more in the same time.
        one, two = page.evaluate("[[1], [1, 2]].map(ids => postPlan(postByKey('a'), ids.map(workerById)))")
        assert two['rows'] == one['rows'] and two['gains'][0]['amount'] > one['gains'][0]['amount'] * 1.7

        # A fight shows the enemy, its danger and the chance of a reward.
        page.evaluate("camp().spots = camp().spots.filter(s => s.key !== 'c' && s.slot !== 4); camp().spots.push({key: 'c', type: 'rare_foe', foe: 'fish', slot: 4, pay: [{kind: 'gold', amount: 18}, {kind: 'loot', amount: 1, chance: .5}], stay: 2, crew: [], left: 0}); workerById(2).skills.fighting = 1; renderCamp()")
        assert spot('c').locator('.foe-face').count() == 1 and spot('c').locator('.soon').count() == 1
        risk = page.evaluate("Math.round(postPlan(postByKey('c'), []).risk * 100)")
        assert risk > 30 and f'{risk}%' in spot('c').locator('.danger').inner_text()

        # Tapping works too.
        page.locator('[data-choose="2"]').click()
        spot('c').click()
        page.locator('#camp-info .go').click()
        assert crew(page, 'c') == [2]

        # Raise a building by dropping a worker on its lot.
        page.locator('.camp-tabs [data-view="village"]').click()
        # The plot has to be bought first.
        spot('plot:market').click()
        page.locator('#camp-info [data-clear="market"]').click()
        assert page.evaluate("plotOpen('market') && store().gold") == 56
        page.evaluate('campPick = null; renderCamp()')
        drag(page, worker(1), spot('plot:market'))
        shot(page, width, 'build')
        page.locator('#camp-info [data-build="farm"]').click()
        assert page.evaluate("camp().sites['build:farm'].order") == 'build'
        assert page.evaluate('[camp().wood, camp().plots.farm].join()') == '12,market'

        # A hero home shows its talents, and a click picks one of a pair.
        page.evaluate("camp().built.home_sentinel = 2; camp().plots.home_sentinel = 'yard'; campPick = 'home_sentinel'; renderCamp()")
        assert page.locator('#camp-info [data-talent]').count() == 2
        page.locator('#camp-info [data-talent="%s"]' % page.evaluate("HOMES.sentinel.talents.find(t => t.tier === 2).id")).click()
        assert page.evaluate("camp().homes.sentinel[2] === HOMES.sentinel.talents.find(t => t.tier === 2).id && !homeWaits('sentinel')")
        page.evaluate("delete camp().built.home_sentinel; delete camp().plots.home_sentinel; campPick = 'farm'; renderCamp()")

        # The plan stays readable while the work goes on, for a new building and a better one.
        def site_card(key, *parts):
            if not page.locator('#camp-info .now').count():
                spot(key).click()
            text = page.locator('#camp-info').inner_text()
            for part in ('Under construction', 'Mora' if key == 'lodge' else page.evaluate('workerById(1).name'), *parts):
                assert part in text, (part, text)
            assert page.locator('#camp-info .price.short').count() == 0
            shot(page, width, f'under-construction-{key}')
        page.evaluate("camp().wood = 0; renderCamp()")
        farm = page.evaluate('BUILDINGS.farm.levels[0].text')
        site_card('farm', farm, '2 rows left', 'Paid')
        page.evaluate('campNews = campStep(); renderCamp()')
        site_card('farm', farm, '1 row left', 'Paid')
        page.evaluate('campNews = campStep(); renderCamp()')
        assert page.evaluate("buildingLevel('farm')") == 1
        page.locator('#camp-info [data-close]').click()
        page.evaluate('''window.kept = JSON.stringify(profile.camp);
          Object.assign(camp(), {wood: 80, stone: 50, hides: 10, food: 9}); camp().built.lodge = 1; camp().plots.lodge = 'yard'; camp().cleared.push('yard');
          camp().spots = camp().spots.filter(s => !s.crew.includes(2)); workerById(2).energy = 7; workerById(2).hurt = 0; startBuilding('lodge', 2); campStep(); renderCamp()''')
        site_card('lodge', *page.evaluate('BUILDINGS.lodge.levels.slice(0, 2).map(level => level.text)'), '2 rows left', 'Improve', 'Paid')
        page.locator('#camp-info [data-close]').click()
        page.evaluate("profile.camp = JSON.parse(kept); camp().cleared.push('yard'); renderCamp()")
        assert page.locator('#camp-news').inner_text()
        assert spot('farm').locator('.chip').inner_text().strip() == '+1'

        # Move it to an empty plot, change the mind once, then trade places.
        move = lambda: (spot('farm').click(position=near), page.locator('[data-move]').click())
        near = {'x': 20, 'y': 70}
        move()
        shot(page, width, 'move')
        page.locator('[data-stay]').click()
        assert page.locator('.lot-label.target').count() == 0
        move()
        spot('plot:yard').click()
        assert page.evaluate('camp().plots.farm') == 'yard'
        page.evaluate("camp().built.lodge = 1; camp().plots.lodge = 'farm'; renderCamp()")
        move()
        spot('lodge').click()
        assert page.evaluate('[camp().plots.farm, camp().plots.lodge].join()') == 'farm,yard'
        shot(page, width, 'moved')
        move()
        page.keyboard.press('Escape')
        assert page.evaluate('campMoving') is None and page.locator('#camp-menu').is_visible()

        # A bigger hall opens more of the land and of the village, each with its own tab.
        assert page.locator('#camp-regions button').count() == 0
        page.evaluate("window.kept = JSON.stringify(profile.camp); camp().built.hall = 4; camp().cleared.push('hillside-market'); camp(); renderCamp()")
        assert page.locator('#camp-regions [role=tab]').count() == 3
        move()
        page.locator('#camp-regions [data-view=hillside]').click()
        spot('plot:hillside-market').click()
        assert page.evaluate('camp().plots.farm') == 'hillside-market' and spot('farm').is_visible()
        shot(page, width, 'hillside')
        page.locator('.camp-tabs [data-view=land]').click()
        assert page.locator('#camp-regions [role=tab]').count() == 4 and page.locator('#camp-regions button:disabled').count() == 1
        page.locator('#camp-regions [data-view=peaks]').click()
        assert page.locator('#camp-spots .spot').count() == page.evaluate("camp().spots.filter(s => regionAt(s.slot).id === 'peaks').length")
        shot(page, width, 'peaks')
        page.evaluate("profile.camp = JSON.parse(kept); renderCamp()")
        assert page.evaluate('campView') == 'land'

        # What was set up survives a reload.
        page.evaluate('saveRun()')
        page.reload()
        page.locator('#continue-run').click()
        assert page.evaluate("[buildingLevel('farm'), camp().workers.length, camp().plots.farm].join()") == '1,2,farm'
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        assert not errors, errors
        print(width, 'village board passed')
        context.close()
    browser.close()
