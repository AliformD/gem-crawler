"""Exercise the village board with a real mouse and a real finger."""
from shutil import which
from sys import argv

from playwright.sync_api import sync_playwright

URL = 'http://127.0.0.1:8765/'

SETUP = '''startGame('warlord');
const c = camp();
hire(c, {name: 'Mora', skills: {scouting: 2}});
c.lands = LANDS.slice();
c.spots = [
  {key: 'a', type: 'forest', slot: 0, pay: [{kind: 'wood', amount: 4}], stay: 9, crew: [], left: 0},
  {key: 'b', type: 'vault', slot: 7, pay: [{kind: 'ink', amount: 1}], stay: 9, crew: [], left: 0},
  {key: 'c', type: 'lake', slot: 4, pay: [{kind: 'food', amount: 5}], stay: 9, crew: [], left: 0},
  {key: 'd', type: 'quarry', slot: 2, pay: [{kind: 'stone', amount: 5}], stay: 9, crew: [], left: 0},
];
c.wood = 20; c.stone = 9; c.food = 9;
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

        # The wood spot stays open while a group is out gathering.
        page.evaluate("placeWorker(1, camp().spots.find(s => s.steady && s.type === 'quarry').key); campStep(); renderCamp()")
        quarry = page.locator('#camp-spots [data-post]', has=page.locator('.out'))
        assert quarry.count() == 1 and quarry.locator('.seat').count() == 2
        page.evaluate("campStep(); workerById(1).energy = 7; workerById(1).hurt = 0; renderCamp()")

        # A fight shows the enemy, its danger and the chance of a reward.
        page.evaluate("camp().spots = camp().spots.filter(s => s.key !== 'c' && s.slot !== 4); camp().spots.push({key: 'c', type: 'rare_foe', foe: 'fish', slot: 4, pay: [{kind: 'gold', amount: 18}, {kind: 'loot', amount: 1, chance: .5}], stay: 2, crew: [], left: 0}); workerById(2).skills.fighting = 1; renderCamp()")
        assert spot('c').locator('.foe-face').count() == 1 and spot('c').locator('.soon').count() == 1
        assert '50%' in spot('c').locator('.danger').inner_text()

        # Tapping works too.
        page.locator('[data-choose="2"]').click()
        spot('c').click()
        page.locator('#camp-info .go').click()
        assert crew(page, 'c') == [2]

        # Raise a building by dropping a worker on its lot.
        page.locator('.camp-tabs [data-view="village"]').click()
        drag(page, worker(1), spot('plot:market'))
        shot(page, width, 'build')
        page.locator('#camp-info [data-build="farm"]').click()
        assert page.evaluate("camp().sites.farm.order") == 'build'
        assert page.evaluate('[camp().wood, camp().plots.farm].join()') == '12,market'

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
          Object.assign(camp(), {wood: 22, stone: 12}); camp().built.lodge = 1; camp().plots.lodge = 'yard';
          workerById(2).energy = 7; workerById(2).hurt = 0; startBuilding('lodge', 2); campStep(); renderCamp()''')
        site_card('lodge', *page.evaluate('BUILDINGS.lodge.levels.map(level => level.text)'), '2 rows left', 'Improve', 'Paid')
        page.locator('#camp-info [data-close]').click()
        page.evaluate('profile.camp = JSON.parse(kept); renderCamp()')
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
