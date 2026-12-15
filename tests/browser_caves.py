"""Check each class background on map and board, plus the title and upgrades."""
from shutil import which
from playwright.sync_api import sync_playwright


def check_cave(page, selector, name):
    url = page.locator(selector).evaluate("""element => {
        const style = getComputedStyle(element, '::before');
        return style.backgroundImage.match(/url\\("([^"]+)"\\)/)[1];
    }""")
    assert url.endswith(f'/caves/{name}.webp'), url
    assert page.evaluate("""async url => {
        const img = new Image();
        img.src = url;
        await img.decode();
        return img.naturalWidth >= 1200;
    }""", url)


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=which('chromium'))
    page = browser.new_page(viewport=dict(width=1440, height=900))
    page.route('https://**', lambda route: route.abort())
    page.goto('http://127.0.0.1:8765/')
    check_cave(page, '#screen-title', 'arcanist')
    page.locator('button[onclick="showMetaScreen()"]').click()
    check_cave(page, '#meta-overlay', 'frost')
    page.get_by_role('button', name='Close').click()
    for name in page.evaluate('Object.keys(CLASSES)'):
        page.locator(f'.cc[onclick*="{name}"]').click()
        check_cave(page, '#screen-map', name)
        page.locator('g[role=button] circle').first.click()
        check_cave(page, '#screen-game', name)
        page.evaluate('playerDied()')
        page.get_by_role('button', name='Try Again').click()
        check_cave(page, '#screen-title', 'arcanist')
        print(name, 'passed')
    browser.close()
