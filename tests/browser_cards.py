"""Every deck card at every rank keeps its card shape and its text inside. Run against the README server.

Pass a folder as the first argument to save pictures there."""
from pathlib import Path
from shutil import which
import sys

from playwright.sync_api import sync_playwright

SIZES = {'desktop': (1440, 900), 'laptop': (1280, 720), 'phone': (390, 844), 'small-phone': (360, 740)}

# Anything that spills out of its own box, by card name.
SPILLS = """selector => [...document.querySelectorAll(selector)].filter(card =>
    [card, ...card.querySelectorAll('.card-name,.card-text,.card-kind,.card-art')].some((part, i) =>
        i && (part.scrollWidth > part.clientWidth + 1 || part.clientHeight < 8))).map(card => card.innerText)"""


def check(browser, size, folder):
    width, height = SIZES[size]
    page = browser.new_page(viewport=dict(width=width, height=height), reduced_motion='reduce')
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.route('https://**', lambda route: route.abort())
    page.goto('http://127.0.0.1:8765/')
    page.evaluate("showTitlePage('heroes')")
    page.locator('.cc').first.click()
    if page.locator('#hero-play').is_visible():   # a touch or narrow screen shows the hero first
        page.locator('#hero-play').click()
    page.evaluate("""() => {
        const grid = openScreen({mode: 'deck', title: 'Cards', text: '', button: 'Back'});
        for (const id in CARDS) for (let rank = 1; rank <= MAX_RANK; rank++)
            grid.append(offerCard({card: newCard(id, rank), tag: 'Add to deck'}));
    }""")
    assert page.evaluate(SPILLS, '.deck-card') == []
    # The longest texts may stretch a card a little on the smallest phones.
    assert page.evaluate("""() => [...document.querySelectorAll('.deck-card')].every(card => {
        const shape = card.offsetHeight / card.offsetWidth;
        return card.parentElement.dataset.frame && shape > 1.38 && shape < 1.5;
    })""")
    assert page.evaluate("document.getElementById('overlay').scrollWidth <= innerWidth")

    # Only cards for the deck look like cards.
    page.evaluate("""() => {
        const grid = openScreen({mode: 'shop', title: 'Shop', text: '', button: 'Leave'});
        for (const offer of [SHOP_OFFERS.card(), SHOP_OFFERS.relic(), SHOP_OFFERS.pack()]) grid.append(offerCard(offer));
    }""")
    assert page.locator('#ov-grid .reward-card').count() == 3
    assert page.locator('#ov-grid .deck-card').count() == 1

    # Relics, used-up items and the Merchant each have their own look.
    page.evaluate("""() => {
        player.gold = 200;
        mapData.nodes[0].stock = [SHOP_OFFERS.card(), SHOP_OFFERS.relic(), SHOP_OFFERS.healing(), SHOP_OFFERS.supply(), SHOP_OFFERS.hire()];
        currentNodeId = mapData.nodes[0].id;
        showShopScreen();
    }""")
    looks = page.evaluate("[...document.querySelectorAll('#ov-grid .reward-card')].map(card => card.dataset.look || '')")
    assert looks == ['', 'relic', 'pouch', 'pouch', 'hero'], looks
    assert page.evaluate("""() => [...document.querySelectorAll('#ov-grid .reward-card')].every(card =>
        [...card.querySelectorAll('.rn,.rd,.offer-tag')].every(part => part.scrollWidth <= part.clientWidth + 1))""")
    assert page.evaluate("document.getElementById('overlay').scrollWidth <= innerWidth")
    if folder:
        page.screenshot(path=folder / f'shop-{size}.png')
    page.locator('[data-look=hero]').click()
    assert page.evaluate("isHeroUnlocked('merchant') && player.gold === 50")

    # An item sells even when you could not afford to buy it.
    page.evaluate("bag = ['ink']; player.gold = 0; showBagSale()")
    page.locator('[data-look=pouch]').click()
    assert page.evaluate('player.gold === ITEMS.ink.sale && !bag.length')

    page.evaluate("document.getElementById('overlay').style.display = 'none'; showMapScreen()")
    page.locator('.map-node.open').first.click()
    ids = page.evaluate('Object.keys(CARDS)')
    for start in range(0, len(ids), 5):
        page.evaluate('ids => { hand = ids.map(id => newCard(id)); updateUI(); }', ids[start:start + 5])
        assert page.evaluate(SPILLS, '.hand-card') == []
    if folder:
        page.screenshot(path=folder / f'hand-{size}.png')
    assert not errors, errors
    page.close()
    print(size, 'cards passed')


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=which('chromium'))
    target = Path(sys.argv[1]) if len(sys.argv) > 1 else None
    if target:
        target.mkdir(parents=True, exist_ok=True)
    for size in SIZES:
        check(browser, size, target)
    browser.close()
