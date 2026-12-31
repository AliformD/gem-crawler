"""The hero guide on the title screen: beside the heroes with a mouse, on its own screen by touch."""
from playwright.sync_api import sync_playwright

URL = "http://127.0.0.1:8765/index.html"
HEROES = ["warlord", "sentinel", "arcanist", "merchant", "wildcard", "templar"]

with sync_playwright() as p:
    browser = p.chromium.launch()

    errors = []
    page = browser.new_page(viewport={"width": 1366, "height": 768})
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(URL)
    page.evaluate("profile.unlocked=heroKeys;preferences.heroDetails=true;savePreferences();updateClassCards();showTitlePage('heroes')")
    for hero in HEROES:
        page.locator(f'.cc[onclick*="{hero}"]').hover(force=True)
        side = page.locator("#hero-side")
        assert side.locator("h2").inner_text().lower() == hero
        assert side.locator(".guide-skills li").count() == 7
        assert "undefined" not in side.inner_text() and "NaN" not in side.inner_text()
        assert page.evaluate("[...document.querySelectorAll('#hero-side .kit-tile')].every(tile => tile.firstElementChild)")
    # A click still starts the run at once.
    page.locator('.cc[onclick*="warlord"]').click()
    page.wait_for_function("!document.getElementById('screen-title').classList.contains('active')")
    assert not page.locator("#hero-menu").is_visible()

    phone = browser.new_page(viewport={"width": 390, "height": 844}, has_touch=True, is_mobile=True)
    phone.on("pageerror", lambda error: errors.append(str(error)))
    phone.goto(URL)
    phone.evaluate("showTitlePage('heroes')")
    assert not phone.locator("#hero-side").is_visible()
    # A locked hero can be read, but not played.
    phone.locator('.cc[onclick*="templar"]').tap(force=True)
    assert phone.locator("#hero-page h2").inner_text().lower() == "templar"
    assert phone.locator("#hero-play").is_disabled()
    for index, hero in enumerate(HEROES):
        phone.locator("#hero-tabs button").nth(index).tap()
        assert phone.locator("#hero-page h2").inner_text().lower() == hero
        assert phone.evaluate("(page => page.scrollWidth <= page.clientWidth)(document.getElementById('hero-page'))")
    phone.locator("#hero-tabs button").first.tap()
    phone.locator("#hero-play").tap()
    phone.wait_for_function("!document.getElementById('screen-title').classList.contains('active')")
    assert not phone.locator("#hero-menu").is_visible()
    assert not errors, errors
    browser.close()
print("hero guide passed")
