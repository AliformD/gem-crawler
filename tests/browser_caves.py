"""Verify the class previews, the map's cave art and the picture behind a fight."""
from shutil import which
from playwright.sync_api import sync_playwright, expect


# The Wildcard shares the picture of World 2.
PICTURES = {'wildcard': 'world-2'}


def check_cave(locator, name, pseudo=None):
    url = locator.evaluate("""(element, pseudo) => {
        const style = getComputedStyle(element, pseudo);
        return style.backgroundImage.match(/url\\("([^"]+)"\\)/)[1];
    }""", pseudo)
    assert url.endswith(f'/caves/{name}.webp'), url
    assert locator.evaluate("""async (element, url) => {
        const img = new Image();
        img.src = url;
        await img.decode();
        return img.naturalWidth >= 1200;
    }""", url)


def check_dungeon(page, selector):
    """The world's own picture, darkened, lies behind the fight and never in front of it."""
    assert not page.locator('.cave-previews').is_visible()
    screen = page.locator(selector)
    expect(screen).to_be_visible()
    scene = page.locator('#fight-scene')
    assert scene.evaluate("""element => {
        const style = getComputedStyle(element);
        return style.display === 'block' && style.zIndex === '-1' && style.pointerEvents === 'none'
            && style.backgroundImage.startsWith('radial-gradient') | style.backgroundImage.startsWith('linear-gradient');
    }""")
    check_cave(scene, 'warlord')


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=which('chromium'))
    page = browser.new_page(viewport=dict(width=1440, height=900))
    page.route('https://**', lambda route: route.abort())
    page.goto('http://127.0.0.1:8765/')
    previews = page.locator('.cave-previews')
    check_cave(previews, 'arcanist')
    page.evaluate("showTitlePage('heroes')")
    page.locator('#hero-upgrades').click()
    check_cave(page.locator('#meta-overlay'), 'warlord', '::before')
    page.get_by_role('button', name='Close').click()

    # Dev mode opens every hero and world.
    page.evaluate("showTitlePage('start')")
    page.locator('nav[data-page=start] button', has_text='Settings').click()
    page.locator('#dev-mode').check()
    page.locator('#resume').click()
    page.evaluate("showTitlePage('heroes');document.activeElement.blur()")
    for name in page.evaluate('Object.keys(CLASSES)'):
        card = page.locator(f'.cc[onclick*="{name}"]')
        scene = previews.locator(f'[data-cave="{name}"]')
        card.hover()
        expect(scene).to_have_css("opacity", "1")
        check_cave(scene, PICTURES.get(name, name))
        page.mouse.move(1, 1)
        expect(scene).to_have_css("opacity", "0")
        card.focus()
        expect(scene).to_have_css("opacity", "1")
        page.keyboard.press('Enter')
        page.locator('.world-card').first.click()
        page.locator('#pack-start').click()   # dev mode owns all four hero cards, so there is a choice
        check_cave(page.locator('#screen-map'), 'warlord', '::before')
        page.locator('.map-node.open').first.click()
        check_dungeon(page, '#screen-game')
        page.evaluate('playerDied()')
        page.get_by_role('button', name='Main Menu').click()
        page.mouse.move(1, 1)
        expect(previews).to_be_visible()
        assert page.evaluate("titleScreen.dataset.page==='heroes'")
        page.evaluate('document.activeElement.blur()')   # the hero screen opens with a hero in focus
        expect(previews.locator('.visible')).to_have_count(0)
        print(name, 'passed')

    page.emulate_media(reduced_motion='reduce')
    page.evaluate("showTitlePage('heroes')")
    page.locator('.cc').first.hover()
    expect(previews.locator('.visible')).to_have_css('transition-duration', '0s')
    phone = browser.new_page(viewport=dict(width=390, height=844), has_touch=True, is_mobile=True)
    phone.route('https://**', lambda route: route.abort())
    phone.goto('http://127.0.0.1:8765/')
    phone.evaluate("showTitlePage('heroes')")
    phone.locator('.cc').first.tap()
    if phone.locator('#hero-play').is_visible():   # a touch or narrow screen shows the hero first
        phone.locator('#hero-play').tap()
    check_cave(phone.locator('#screen-map'), 'warlord', '::before')
    phone.locator('.map-node.open').first.tap()
    phone.locator('#map-go').tap()
    check_dungeon(phone, '#screen-game')
    assert not phone.locator('#map-tooltip').is_visible()
    browser.close()
