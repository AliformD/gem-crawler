"""Exercise the village screen with a real mouse, a real finger and the keyboard."""
from shutil import which
from sys import argv

from playwright.sync_api import sync_playwright

URL = 'http://127.0.0.1:8765/'

SETUP = '''startGame('warlord');
const c = camp();
Object.assign(c.workers[0], {name: 'Pip', face: 0});
hire(c, {name: 'Mora', skills: {scouting: 2}});
c.lands = REGIONS.flatMap(region => region.lands);
window.spot = (key, type, slot, kind, amount, more) => ({key: 'spot' + key, type, slot, pay: [{kind, amount}], stay: 9, most: 9, crew: [], left: 0, ...more});
c.nextSpot = 90; c.seen = 90;
c.spots = [spot(1, 'forest', 0, 'wood', 4), spot(2, 'vault', 7, 'ink', 1), spot(3, 'meadow', 5, 'food', 5), spot(4, 'quarry', 2, 'stone', 5)];
c.known = spotCount(c); c.wood = 32; c.stone = 9; c.food = 20; store().gold = 50;
c.cleared = ['market', 'farm', 'yard'];
showMapScreen();'''


def drag(page, source, target):
    a, b = source.bounding_box(), target.bounding_box()
    page.mouse.move(a['x'] + a['width'] / 2, a['y'] + min(24, a['height'] / 2))
    page.mouse.down()
    page.mouse.move(a['x'] + 40, a['y'] + 40, steps=4)
    page.mouse.move(b['x'] + b['width'] / 2, b['y'] + min(24, b['height'] / 2), steps=6)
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
        info = page.locator('#camp-info')
        close = lambda: page.locator('#camp-info [data-close]').click()
        draw = lambda code='': page.evaluate(code + ';renderCamp()')

        # The screen fills the window.
        box = page.locator('#camp-menu').bounding_box()
        assert (box['width'], box['height']) == (width, height), box

        # Drag a worker out, move them to another spot, and bring them home.
        energy = page.evaluate('workerById(1).energy')
        drag(page, worker(1), spot('spot1'))
        assert crew(page, 'spot1') == [1]
        assert page.evaluate('workerById(1).energy') == energy - 1
        drag(page, spot('spot1').locator('.pawn'), spot('spot4'))
        assert crew(page, 'spot1') == [] and crew(page, 'spot4') == [1]
        drag(page, spot('spot4').locator('.pawn'), page.locator('#camp-crew'))
        assert crew(page, 'spot4') == [] and page.evaluate('workerById(1).energy') == energy

        # A spot that needs a skill turns the wrong worker away.
        drag(page, worker(1), spot('spot2'))
        assert crew(page, 'spot2') == []

        # Two presses send the best worker. The card stays while there is room, and the board shows the new pay.
        spot('spot3').click()
        assert page.locator('#camp-info .go').inner_text() == 'Send Pip'
        assert page.locator('.team-table tr').count() == 2
        assert 'Common' in info.inner_text() and 'Gone in 9 days' in info.inner_text() and 'XP' in info.inner_text()
        shot(page, width, 'spot')
        page.locator('#camp-info .go').click()
        assert crew(page, 'spot3') == [1] and page.locator('#camp-info .go').inner_text() == 'Add Mora'
        page.locator('#camp-info .go').click()
        assert crew(page, 'spot3') == [1, 2] and info.is_hidden()
        both = page.evaluate("postPlan(postByKey('spot3'), postByKey('spot3').crew.map(workerById)).gains[0].amount")
        assert both > 10 and spot('spot3').locator('.chip.raised').inner_text().strip() == str(both)
        spot('spot3').click()
        page.locator('#camp-info [data-back]').first.click()
        page.locator('#camp-info [data-back]').first.click()
        assert crew(page, 'spot3') == []
        close()

        # The worker the player chose goes first. The border shows how everyone is.
        page.locator('[data-choose="2"]').click()
        spot('spot1').click()
        assert page.locator('#camp-info .go').inner_text() == 'Send Mora'
        close()
        page.locator('.worker[data-worker="2"] [data-choose]').click()
        draw('workerById(2).energy = 0')
        assert worker(2).get_attribute('data-mood') == 'tired' and worker(1).get_attribute('data-mood') == 'free'
        draw('workerById(2).energy = 5')

        # Only who has nothing to do counts as free, on the map and for the Send button. Who was picked by hand can still move.
        draw("window.kept = JSON.stringify(profile.camp); const c = camp(); c.food = 50; hire(c, {name: 'Bram', skills: {}}); for (const w of c.workers) w.energy = 5; placeWorker(1, 'spot1'); startWork('hall', 'recruit', 2)")
        badge = lambda: page.locator('#map-camp').text_content().strip()
        page.locator('#camp-close').click()
        assert badge() == 'Village 1 free', badge()
        page.locator('#map-camp').click()
        spot('spot3').click()
        page.locator('#camp-info .go').click()
        assert crew(page, 'spot1') == [1] and len(crew(page, 'spot3')) == 1
        assert page.locator('#camp-info .go').inner_text() == 'Every worker is busy'
        draw("campWorker = 1")
        assert page.locator('#camp-info .go').inner_text() == 'Add Pip'
        draw("campWorker = null; campPick = null; campStep()")
        page.locator('#camp-close').click()
        assert badge() == 'Village', badge()
        page.locator('#map-camp').click()
        draw("profile.camp = JSON.parse(kept)")

        # A place that asks for a skill takes only those who have it, until one is there.
        draw("window.kept = JSON.stringify(profile.camp); camp().food = 50; for (const name of ['Bram', 'Tilly']) hire(camp(), {name, skills: {}}); camp().spots.push(spot(6, 'lake', 4, 'food', 8), spot(7, 'berries', 1, 'food', 20, {rare: true})); workerById(2).skills.fishing = 1")
        drag(page, worker(1), spot('spot6'))
        assert crew(page, 'spot6') == [] and 'Quiet Lake: First send a worker with fishing.' in page.locator('#camp-news').inner_text()
        drag(page, worker(2), spot('spot6'))
        drag(page, worker(1), spot('spot6'))
        assert crew(page, 'spot6') == [2, 1] and page.locator('#camp-news').is_hidden()
        draw("takeBack(1); takeBack(2)")

        # Too few workers are told apart from a group that is ready, and come home when the village closes.
        spot('spot7').click()
        assert 'Needs any 3 workers' in info.inner_text()
        page.locator('#camp-info .go').click()
        page.locator('#camp-info .go').click()
        assert "Can't leave yet: needs 1 more worker" in info.inner_text() and spot('spot7').locator('.lacks').inner_text() == 'Needs 1 more worker'
        assert page.locator('.worker[data-mood=wait]').count() == 2
        shot(page, width, 'too-few')
        page.locator('#camp-info .go').click()
        assert 'Ready to go' in info.inner_text() and page.locator('.worker[data-mood=wait]').count() == 0
        # The spot itself shows how long the work takes, then how much of it is left.
        days = page.evaluate("postPlan(postByKey('spot7'), postByKey('spot7').crew.map(workerById)).rows")
        assert spot('spot7').locator('.clock').inner_text().strip() == f'{days} days'
        draw("window.before = JSON.stringify(profile.camp); campStep()")
        assert spot('spot7').locator('.clock').inner_text().strip() == ('1 day left' if days == 2 else f'{days - 1} days left')
        assert spot('spot7').locator('.clock i.done').count() == 1
        draw("profile.camp = JSON.parse(before)")
        page.locator('#camp-info [data-back]').first.click()
        assert spot('spot7').locator('.clock').count() == 0
        close()
        page.locator('#camp-close').click()
        assert crew(page, 'spot7') == [] and 'came home. Rich Berry Grove needs 1 more worker.' in page.locator('.toast').inner_text()
        page.locator('#map-camp').click()
        draw("profile.camp = JSON.parse(kept)")

        # A fight shows the enemy, its danger and the chance of a reward. Rarity has its own mark.
        draw("camp().spots.push(spot(5, 'rare_foe', 4, 'gold', 18, {foe: 'fish', stay: 2})); workerById(2).skills.fighting = 1")
        assert spot('spot5').locator('.foe-face').count() == 1 and spot('spot5').locator('.stays.last').count() == 1
        assert '%' in spot('spot5').locator('.danger').inner_text() and spot('spot5').locator('.rarity').inner_text() == 'Rare'

        # Every spot shows a clock, and its color says how long the spot is still there.
        draw("postByKey('spot1').stay = 4")
        assert spot('spot1').locator('.stays.soon').count() == 1 and spot('spot3').locator('.stays:not(.soon, .last)').count() == 1
        sizes = page.evaluate("[...document.querySelectorAll('#camp-spots :is(.stays, .lock) .art')].map(icon => icon.getBoundingClientRect().width)")
        assert len(sizes) > 4 and min(sizes) > 12, sizes

        # Looking for one thing hides the rest.
        page.locator('[data-find="stone"]').click()
        assert page.locator('#camp-spots .spot').count() == 1 and spot('spot4').is_visible()
        shot(page, width, 'find')
        page.locator('[data-find=""]').click()
        assert page.locator('#camp-spots .spot').count() == 5

        # Clearing a spot costs gold.
        gold, price = page.evaluate('[store().gold, clearPrice()]')
        spot('spot4').click()
        page.locator('#camp-info [data-clear]').click()
        assert page.evaluate("[store().gold, postByKey('spot4').leaving].join()") == f'{gold - price},true'
        close()

        # Open a plot with gold, then raise a building by dropping a worker on a free one.
        page.locator('.camp-tabs [data-view="village"]').click()
        spot('plot:smithy').click()
        page.locator('#camp-info [data-open]').click()
        assert page.evaluate("plotOpen('smithy')") and page.locator('#camp-info [data-build]').count() > 3
        close()
        drag(page, worker(1), spot('plot:market'))
        shot(page, width, 'build')
        page.locator('#camp-info [data-build="farm"]').click()
        assert page.evaluate("buildSite('farm').crew.join() + camp().plots.farm") == '1market'

        # A hero home shows its talents, and a click picks one of a pair.
        draw("camp().built.home_sentinel = 2; camp().plots.home_sentinel = 'yard'; campPick = 'home_sentinel'")
        assert page.locator('#camp-info [data-talent]').count() == 2
        page.locator('#camp-info [data-talent="%s"]' % page.evaluate("HOMES.sentinel.talents.find(t => t.tier === 2).id")).click()
        assert page.evaluate("camp().homes.sentinel[2] === HOMES.sentinel.talents.find(t => t.tier === 2).id && !homeWaits('sentinel')")
        draw("delete camp().built.home_sentinel; delete camp().plots.home_sentinel; campPick = null")

        # The plan stays readable while the work goes on.
        spot('farm').click()
        text = info.inner_text()
        for part in ('Under construction', 'Pip', 'Paid', '2 days left', page.evaluate('BUILDINGS.farm.levels[0].text')):
            assert part in text, (part, text)
        assert page.locator('#camp-info .price.short').count() == 0
        draw('campNews = campStep()')
        assert '1 day left' in info.inner_text()
        draw('campNews = campStep()')
        assert page.evaluate("buildingLevel('farm')") == 1
        close()
        page.locator('#camp-news [data-news]').click()
        assert page.locator('#camp-news').is_hidden()
        assert spot('farm').locator('.chip').first.inner_text().strip() == '+1'

        # The inn takes guests while it grows. Everyone comes and goes alone.
        draw('''window.kept = JSON.stringify(profile.camp); const c = camp(); Object.assign(c, {wood: 300, stone: 300, hides: 90, food: 50});
          c.built.lodge = 1; c.plots.lodge = 'yard'; for (const name of ['Bram', 'Tilly', 'Osk']) hire(c, {name, skills: {}}).energy = 1''')
        spot('lodge').click(position={'x': 20, 'y': 70})
        assert '0 of 3 beds' in info.inner_text() and page.locator('.bed.empty').count() == 3
        page.locator('.bed.empty').first.click()
        page.locator('.bed.empty').first.click()
        assert page.evaluate("camp().sites.lodge.crew.length") == 2
        page.locator('#camp-info [data-build="lodge"]').click()
        assert page.evaluate("[camp().sites.lodge.crew.length, buildSite('lodge').crew.length].join()") == '2,1'
        # Time passes, and the last tired worker finds the free bed alone.
        draw('campStep()')
        assert page.locator('.bed.empty').count() == 0
        shot(page, width, 'inn')
        page.locator('.bed[data-back]').first.click()
        assert page.locator('.bed.empty').count() == 1
        close()
        draw('profile.camp = JSON.parse(kept)')

        # Move a building to an empty plot, change the mind once, then trade places.
        near = {'x': 20, 'y': 70}
        move = lambda: (spot('farm').click(position=near), page.locator('[data-move]').click())
        move()
        page.locator('[data-stay]').click()
        assert page.locator('.lot-label.target').count() == 0
        move()
        spot('plot:yard').click()
        assert page.evaluate('camp().plots.farm') == 'yard'
        draw("camp().built.lodge = 1; camp().plots.lodge = 'farm'")
        move()
        spot('lodge').click()
        assert page.evaluate('[camp().plots.farm, camp().plots.lodge].join()') == 'farm,yard'
        move()
        page.keyboard.press('Escape')
        assert page.evaluate('campMoving') is None and page.locator('#camp-menu').is_visible()

        # A beaten boss has a monument, which tells who won and when.
        assert page.locator('.trophy').count() == 0
        draw("recordBossWin(1)")
        painted = page.evaluate("trophiesPainted")
        assert page.locator('.trophy').count() == painted   # none without the painted sheet
        draw("trophiesPainted = true")
        page.locator('.trophy').click()
        text = info.inner_text()
        for part in ('Dragon', 'Beaten by the Warlord', page.evaluate('whenText(Date.now())').split(',')[0]):
            assert part in text, (part, text)
        shot(page, width, 'monument')
        close()
        draw(f"trophiesPainted = {str(painted).lower()}; profile.trophies = {{}}; gcMeta.bestWorld = 0")

        # A death is told on the map, stays in the village until it is closed, and is remembered on the Workers page.
        draw("window.kept = JSON.stringify(profile.camp); hire(camp(), {name: 'Bram', skills: {}}); closeCamp(); bury(camp().workers.at(-1), {type: 'den', slot: 0, foe: 'vampire'}); showMapScreen()")
        dialog = page.locator('#fallen-menu')
        assert dialog.is_visible() and 'Bram is dead' in page.locator('#fallen-heading').text_content()
        assert 'Killed by the Vampire Lord in the Homelands' in dialog.inner_text()
        dialog.locator('button').click()
        page.evaluate('showMapScreen()')
        assert dialog.is_hidden()
        page.locator('#map-camp').click()
        page.evaluate("openPage('village')")
        assert page.locator('.crew-mourn').is_visible()
        page.locator('[data-mourn]').click()
        assert page.locator('.crew-mourn').count() == 0
        page.evaluate("openPage('people')")
        assert 'Bram' in page.locator('.fallen-list').inner_text()
        page.evaluate("profile.camp = JSON.parse(kept); openPage('village')")

        # A bigger hall opens more areas. One fills the board, and the buttons switch between them.
        assert page.locator('#camp-regions button').count() == 0
        draw('''window.kept = JSON.stringify(profile.camp); camp().built.hall = 5; camp();
          REGIONS.forEach((region, at) => camp().spots.push(spot(20 + at, 'gem_vein', region.from + region.lands.length - 1, 'gems', 3)))''')
        assert page.locator('#camp-regions [role=tab]').count() == page.evaluate('DISTRICTS.filter(part => part.hall < 6).length + 1')
        page.locator('#camp-regions [data-area=hillside]').click()
        assert page.locator('#camp-regions [aria-selected=true]').get_attribute('data-area') == 'hillside'
        assert page.locator('.area').count() == 1
        area, board = page.locator('.area[data-area=hillside]').bounding_box(), page.locator('#camp-board').bounding_box()
        assert area['height'] > board['height'] - 8 and area['width'] > board['width'] - 8, (area, board)
        page.locator('.camp-tabs [data-view=wilds]').click()
        assert page.locator('#camp-regions [role=tab]').count() == 6
        page.locator('#camp-regions [data-area=lost]').click()
        assert spot('spot24').bounding_box()['y'] < height
        assert page.locator('.area').count() == 1

        # All areas at once is a choice that lasts. Picking one area ends it.
        page.locator('#camp-regions [data-area=all]').click()
        assert page.locator('.area').count() == 5
        page.locator('.camp-tabs [data-view=village]').click()
        assert page.locator('.area').count() == page.evaluate('DISTRICTS.filter(part => part.hall < 6).length')
        page.locator('#camp-regions [data-area=square]').click()
        page.locator('.camp-tabs [data-view=wilds]').click()
        assert page.locator('.area').count() == 1 and page.evaluate("JSON.parse(localStorage.gc_settings).allAreas") is False
        page.evaluate("openArea('all')")

        # Dragging to the edge scrolls along.
        if not touch:
            start, board = worker(2).bounding_box(), page.locator('#camp-board').bounding_box()
            page.mouse.move(start['x'] + 40, start['y'] + 20)
            page.mouse.down()
            page.mouse.move(board['x'] + 300, board['y'] + 200, steps=4)
            page.mouse.move(board['x'] + 300, board['y'] + board['height'] - 20, steps=4)
            page.wait_for_function("campPart('board').scrollTop > 100")
            page.mouse.move(start['x'] + 40, start['y'] + 20, steps=3)
            page.mouse.up()
            page.wait_for_timeout(50)

            # Holding a worker over the name of an area opens it.
            page.evaluate("openArea('land')")
            tab = page.locator('#camp-regions [data-area=lost]').bounding_box()
            page.mouse.move(start['x'] + 40, start['y'] + 20)
            page.mouse.down()
            page.mouse.move(tab['x'] + 20, tab['y'] + 12, steps=5)
            page.wait_for_function("campArea.wilds === 'lost' && document.querySelector('.area').dataset.area === 'lost'")
            page.mouse.move(start['x'] + 40, start['y'] + 20, steps=3)
            page.mouse.up()
            page.wait_for_timeout(50)

            # Keys: areas, village and wilds, workers, storage, and out.
            page.keyboard.press('3')
            assert page.evaluate('campArea.wilds') == 'river'
            page.keyboard.press('w')
            assert page.evaluate('campView') == 'village'
            page.keyboard.press('s')
            assert page.locator('#store-menu').is_visible()
            page.keyboard.press('s')
            assert page.locator('#store-menu').is_hidden() and page.locator('#camp-menu').is_visible()
            page.keyboard.press('c')
            assert page.locator('#camp-people').is_visible()
            page.keyboard.press('c')
            assert page.evaluate('campView') == 'village'
            page.keyboard.press('v')
            assert page.locator('#camp-menu').is_hidden()
            page.keyboard.press('v')
            assert page.locator('#camp-menu').is_visible()

        # Fifty workers: the page of one of them, and back to the place they work at.
        draw("while (camp().workers.length < 50) hire(camp(), newWorker()); camp().food = 90; placeWorker(2, 'spot1')")
        page.locator('.camp-tabs [data-view=people]').click()
        assert page.locator('.person').count() == 50
        page.locator('.person[data-choose="2"]').click()
        detail = page.locator('#camp-crew').inner_text()
        for part in ('Mora', 'Level 1', '/ 24 XP', 'Old Forest', 'Scouting', 'Skills'):
            assert part in detail, (part, detail)
        shot(page, width, 'worker')
        page.locator('[data-goto="2"]').click()
        assert page.evaluate("campView + campPick") == 'wildsspot1' and info.is_visible()
        assert page.evaluate("(() => { const e = campPart('info'); return e.scrollWidth <= e.clientWidth && campBox.scrollWidth <= campBox.clientWidth; })()")
        close()
        page.evaluate("profile.camp = JSON.parse(kept); openPage('wilds')")

        # What was set up survives a reload.
        page.evaluate('saveRun(); saveMeta()')
        page.reload()
        page.locator('#continue-run').click()
        assert page.evaluate("[buildingLevel('farm'), camp().workers.length, camp().plots.farm].join()") == '1,2,farm'
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        assert not errors, errors
        print(width, 'village screen passed')
        context.close()
    browser.close()
