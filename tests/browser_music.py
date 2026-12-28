"""Check that every screen plays its own song, and that messages show over dialogs."""
import sys
from pathlib import Path
from shutil import which

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
URL = Path(sys.argv[1]).resolve().as_uri() if len(sys.argv) > 1 else (ROOT / 'index.html').as_uri()

SCREENS = {
    'map-1': "startGame('warlord')",
    'village': 'showCamp()',
    'fight': "document.getElementById('camp-menu').close();travelToNode(0)",
    'hard': "document.getElementById('overlay').style.display='none';enemy={...enemy,...WORLDS[1].strong[0]}",
    'boss-1': 'enemy.isBoss=true',
    'boss-2': 'world=2',
    'shop': 'showShopScreen()',
    'map-8': "world=8;document.getElementById('overlay').style.display='none';document.getElementById('screen-game').classList.remove('active')",
}
LOUDNESS = '''() => {
  if (!window.songMeter) {
    window.songMeter = soundContext.createAnalyser();
    songMeter.fftSize = 8192;
    musicOutput.connect(songMeter);
  }
  const wave = new Float32Array(8192);
  songMeter.getFloatTimeDomainData(wave);
  return Math.sqrt(wave.reduce((sum, x) => sum + x * x, 0) / wave.length);
}'''

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=which('chromium'))
    page = browser.new_page(viewport={'width': 1366, 'height': 768})
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.route('https://**', lambda route: route.abort())
    page.goto(URL)
    page.mouse.click(5, 5)
    page.wait_for_function("songPlaying && songName==='title'")
    page.evaluate(LOUDNESS)         # connects the meter
    for name, setup in SCREENS.items():
        page.evaluate(setup)
        page.wait_for_function("name => songName===name || songName.startsWith(name+'-') && /fight|hard/.test(name)", arg=name)
        name = page.evaluate('songName')
        page.wait_for_function('name => songPlaying.source.buffer && MUSIC[name] && Math.abs(songPlaying.source.loopEnd-MUSIC[name].loop-(MUSIC[name].intro||0)-MUSIC[name].pad)<.001', arg=name)
        page.wait_for_timeout(1500)
        level = max(page.evaluate(LOUDNESS) for _ in range(8) if page.wait_for_timeout(200) is None)
        assert level > .005, (name, level)
        print(name, round(level, 3))
    page.evaluate("showCamp();toast(art('cascade'),'Chain Starter','Reach a combo of 5.');toast(art('jewel'),'Gem Collector','Clear 5,000 gems.',{now:2500,goal:5000})")
    page.wait_for_timeout(700)
    box = page.locator('.toast')
    assert box.count() == 1, 'two messages at once'
    where = box.bounding_box()
    assert abs(where['x'] + where['width'] / 2 - 683) < 2 and 150 < where['y'] < 384, where
    assert page.evaluate("document.querySelector('.toast').closest('dialog').id") == 'camp-menu'
    if len(sys.argv) > 2:
        page.screenshot(path=sys.argv[2] + '-1.png')
        page.wait_for_timeout(5300)
        page.screenshot(path=sys.argv[2] + '-2.png')
    assert not errors, errors
    browser.close()
print('music ok')
