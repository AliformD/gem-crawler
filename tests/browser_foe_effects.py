"""What foes do to the board, in a real browser. Run against the README server.

Every foe plays the same moves twice, with its animations and without them. Both
fights must end up the same, nothing may stay behind on the page, and with reduced
motion only still outlines and numbers may show. World numbers as arguments test only those."""
from shutil import which
import sys
from playwright.sync_api import sync_playwright

WORLDS = [int(number) for number in sys.argv[1:]] or list(range(1, 9))

# The first move that clears something, six times over: two enemy turns.
FIGHT = """async ([foe,number,shows]) => {
    FOE_SHOWS=shows?window.realShows:undefined;
    startGame('warlord',number,'7KQ3XC');
    const node=reachableNodes()[0];
    node.type=foeById(foe).isBoss?'boss':'basic';
    node.enemyId=foe;
    showMapScreen();
    document.querySelector('.map-node.open').click();
    player.hp=player.maxHp=9999;
    enemy.hp=enemy.maxHp=99999;
    const seen=[];
    const note=()=>seen.push(JSON.stringify([board,squares,enemy.hp,enemy.timer,player.hp,player.mp,combo,hand.map(card=>card.id)]));
    note();
    for (let turn=0; turn<12; turn++) {
        const move=findHint();
        if (!move) break;
        await doSwap(...move.flat());
        note();
    }
    return seen;
}"""


def open_game(browser, errors, **options):
    page = browser.new_context(viewport=dict(width=1280, height=860), **options).new_page()
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('console', lambda line: errors.append(line.text) if line.type == 'error' and 'ERR_FAILED' not in line.text else None)
    page.route('https://**', lambda route: route.abort())
    page.goto('http://127.0.0.1:8765/')
    page.evaluate("""() => {
        window.sleeps=[];
        sleep=async time=>{sleeps.push(time);};
        window.realShows={...FOE_SHOWS};
        const changes=realShows.changes;
        window.times=[];
        realShows.changes=(...all)=>{const time=changes(...all);times.push(time);return time;};
        openProfile(0,true);
        profile.openAll=true;
    }""")
    return page


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=which('chromium'))
    errors = []
    page = open_game(browser, errors)
    calm = open_game(browser, errors, reduced_motion='reduce')
    foes = page.evaluate('numbers=>numbers.flatMap(n=>[...WORLDS[n].basic,...WORLDS[n].strong,WORLDS[n].boss].filter(Boolean).map(foe=>[foe.id,n]))', WORLDS)
    for foe, number in foes:
        shown = page.evaluate(FIGHT, [foe, number, True])
        assert len(shown) > 6, f'{foe}: too few moves to compare'
        assert page.evaluate(FIGHT, [foe, number, False]) == shown, f'{foe}: its animation changed the fight'
        assert calm.evaluate(FIGHT, [foe, number, True]) == shown, f'{foe}: reduced motion changed the fight'
        kinds = calm.evaluate("[...document.querySelectorAll('.fx')].map(element=>element.className)")
        assert not [kind for kind in kinds if kind not in ('fx foe-plate', 'fx foe-square', 'fx hit-number')], f'{foe}: moving things in {kinds}'
        assert not errors, f'{foe}: {errors}'
    assert max(page.evaluate('times')) <= 1000
    assert max(calm.evaluate('times')) == 0
    page.wait_for_timeout(2500)
    assert page.locator('.fx,.foe-old').count() == 0, 'something stayed on the page'
    print(f'Foe effects passed for {len(foes)} foes')
    browser.close()
