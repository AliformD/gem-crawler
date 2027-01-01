"""Seeded end-to-end Chromium checks. Run against the README server."""
from shutil import which
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright

# Evaluate legal one-step moves, prioritizing XP until level 4, red damage and mage shields.
# Restore the board before clicking the two rendered gems. This policy plays no cards.
SWAP = """() => {
    let best = 0, move;
    for (let r=0; r<ROWS; r++) for (let c=0; c<COLS; c++) {
        for (const [y,x] of [[r,c+1],[r+1,c-1],[r+1,c],[r+1,c+1]]) {
            const a = board[r][c], b = board[y]?.[x];
            if (!['R','G','B','Y','P','W','D','N'].includes(a) ||
                !['R','G','B','Y','P','W','D','N'].includes(b) || a===b) continue;
            board[r][c]=b; board[y][x]=a;
            const runs = findTriggeredGroups(new Set([`${r},${c}`, `${y},${x}`]));
            board[r][c]=a; board[y][x]=b;
            let weight=0;
            for (const {color,cells} of runs) {
                const shield = enemy.mageShield && !enemy.mageShieldOpen && color===enemy.mageShieldColor;
                weight += cells.length * (color==='P' && player.level<4 ? 11 : shield ? 30 : color==='R' ? 10 :
                    color==='G' && player.hp<player.maxHp-20 ? 7 : 1);
            }
            if (weight>best) { best=weight; move=[[r,c],[y,x]]; }
        }
    }
    if (!move) throw Error('No legal move');
    for (const [r,c] of move) document.querySelector('[data-r="'+r+'"][data-c="'+c+'"]').click();
}"""


def play(page, expected_outcome):
    page.evaluate("showTitlePage('heroes')")
    page.locator('.cc').first.click()
    if page.locator('#hero-play').is_visible():   # a touch or narrow screen shows the hero first
        page.locator('#hero-play').click()
    shops = stops = fights = purchases = swaps = 0
    for layer in range(15):
        page.wait_for_selector('#screen-map.active')
        node = page.evaluate("""() => {
            const options = mapData.nodes.filter(n => currentNodeId===null ?
                n.layer===0 : mapData.nodes[currentNodeId].edges.includes(n.id));
            return options.find(n=>n.type==='shop') || options.find(n=>n.type==='basic') || options[0];
        }""")
        assert node["layer"] == layer
        page.locator('.map-node').nth(node['id']).click()
        assert page.evaluate("currentNodeId") == node["id"]
        if node["type"] == "shop":
            shops += 1
            assert page.evaluate("overlayMode") == "shop"
            # A won Mystery Bag pays more gold than it costs, so never buy that one.
            card = page.locator('#ov-grid .reward-card:enabled').filter(has_not_text='Mystery Bag').first
            if card.count():
                gold = page.evaluate('player.gold')
                card.click()
                assert page.evaluate('player.gold') < gold
                purchases += 1
        elif node["type"] in ("rest", "mystery"):
            stops += 1
            assert page.evaluate("overlayMode") == "stop"
            page.locator('#ov-grid .reward-card:enabled').first.click()
            page.locator('#ov-btn').click()
            while page.evaluate('overlayMode') == 'skill' and page.locator('#overlay').is_visible():
                page.locator('.skill-card').first.click()
            assert page.evaluate('mapData.nodes[currentNodeId].completed && player.hp > 0')
            continue
        else:
            fights += 1
            for _ in range(250):
                page.evaluate(SWAP)
                swaps += 1
                page.wait_for_function("!resolving && !selected")
                if page.evaluate("transitioning || player.hp<=0"):
                    break
            page.wait_for_selector('#overlay:visible', timeout=8000)
            print(layer, page.evaluate('[enemy.name, enemy.hp, player.hp, player.level, overlayMode]'))
            if page.evaluate('overlayMode') == 'death':
                assert expected_outcome == 'death'
                assert page.evaluate('''enemy.hp > 0 && player.hp === 0 &&
                    overlayMode === "death" && transitioning && !resolving &&
                    !mapData.nodes[currentNodeId].completed && !completedNodes.has(currentNodeId)''')
                assert page.locator('#ov-title').inner_text() == 'You Fell...'
                page.locator('#ov-btn').click()
                break
            assert page.evaluate('enemy.hp===0 && player.hp>0')
            if node['type'] == 'boss':
                break
            while page.evaluate('overlayMode') == 'skill':
                page.locator('.skill-card').first.click()
                page.wait_for_selector('#overlay:visible', timeout=8000)
            assert page.evaluate('overlayMode') == 'reward'
            assert page.locator('#ov-grid .reward-card').count() >= 2
        assert page.evaluate('mapData.nodes[currentNodeId].completed')
        heal = page.locator('#ov-grid button', has_text=' health')
        if node['type'] != 'shop' and heal.count():
            heal.first.click()
        else:
            page.locator('#ov-btn').click()
    if expected_outcome == 'victory':
        assert stops and fights + shops + stops == 15
        assert page.evaluate("overlayMode === 'victory' && isHeroUnlocked('arcanist') && isHeroUnlocked('sentinel')")
        assert page.locator('#ov-title').inner_text() == 'Ember Hollow cleared'
        page.locator('#ov-btn').click()
    else:
        assert page.evaluate('overlayMode') == 'death'
    assert page.evaluate('killCount') == fights - int(expected_outcome == 'death')
    print(f'Boss fight ended in player {expected_outcome}, {fights} fights, {swaps} swaps, {shops} shops, {purchases} purchases')


def death_and_persistence(page):
    page.wait_for_selector('#screen-title.active')
    save = page.evaluate('gcMeta')
    assert save['lifetimeXP'] > 0
    page.reload()
    assert page.evaluate('gcMeta') == save
    page.evaluate("showTitlePage('heroes')")
    page.locator('.cc').first.click()
    if page.locator('#hero-play').is_visible():   # a touch or narrow screen shows the hero first
        page.locator('#hero-play').click()
    if save['bestWorld']:
        # A second world opens the picker. The newest one is ready to go.
        assert page.evaluate("document.activeElement.classList.contains('newest')")
        assert page.locator('.world-card:enabled').count() == 2
        page.keyboard.press('Enter')
    page.wait_for_timeout(100)
    if page.locator('#pack-start').is_visible():   # something came home from the last run
        page.locator('#pack-start').click()
    if save['bestWorld']:
        assert page.evaluate('world') == 2
    page.locator('.map-node.open').first.click()
    # Lethal next attack fixture. Trigger it through a normal swap.
    page.evaluate("""() => {
        sleep=async()=>{};
        enemy.hp=enemy.maxHp=1e6; // a lucky swap must not win the fight first
        enemy.timer=1;
        enemy.atk=10000;
        movesLeft=1;
    }""")
    page.evaluate(SWAP)
    page.wait_for_selector('#overlay:visible', timeout=8000)
    assert page.evaluate('player.hp===0 && overlayMode==="death" && transitioning')
    page.locator('#ov-btn').click()
    page.wait_for_selector('#screen-title.active')
    print("Save reload and lethal attack passed")


def verify_run(browser, seed, outcome):
    # A fresh browser context isolates progression between the two seeded runs.
    print(f'Run seed {seed}')
    page = browser.new_page(viewport=dict(width=1440, height=900))
    page.set_default_timeout(3000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda e: errors.append(e.text) if e.type == 'error' and
            not e.text.startswith('Failed to load resource') else None)
    page.route("https://**", lambda route: route.abort())
    page.add_init_script(f"""let seed={seed};
        Math.random=()=> (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;""")
    if outcome == 'victory':
        # A new hero is not meant to win this fast, so start with some upgrades.
        page.add_init_script("""if (!localStorage.gc_classes_v1) localStorage.gc_classes_v1 = JSON.stringify(
            {legacy:0, heroes:{warlord:{shards:0, bestWorld:0, lifetimeXP:0, upg:{atk:60, vampirism:60, xp:150}}}});""")
    if len(sys.argv) > 1:
        page.context.set_offline(True)
        url = 'https://gem-crawler.invalid/play'
        page.route(url, lambda route: route.fulfill(
            path=Path(sys.argv[1]).resolve(), content_type='text/html'))
        page.goto(url)
    else:
        page.goto("http://127.0.0.1:8765/")
    page.evaluate("sleep=async()=>{}")
    try:
        play(page, outcome)
        death_and_persistence(page)
    finally:
        page.close()
        assert not errors, errors


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=which('chromium'))
    verify_run(browser, 12, 'death')
    verify_run(browser, 6, 'victory')
    browser.close()
