"""Moving a save to another device as a file or as text. Run against the README server."""
import json
import tempfile
from pathlib import Path
from shutil import which
from playwright.sync_api import sync_playwright, expect

URL = 'http://127.0.0.1:8765/'
PROFILE = 'JSON.stringify(profile)'


def device(browser, mobile, errors):
    size = dict(width=390 if mobile else 1440, height=844)
    page = browser.new_context(viewport=size, has_touch=mobile, is_mobile=mobile).new_page()
    page.set_default_timeout(5000)
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.route('https://**', lambda route: route.abort())
    page.goto(URL)
    return page


def play(page, hero, shards):
    """A game with a run in progress and a kind of data this code has never seen."""
    page.evaluate("""([hero,shards])=>{
      unlockHero(hero);loadMeta(hero).shards=shards;profile.somethingNew={gems:[1,2,3],name:'Zoë ’ 💎'};
      startGame(hero,1);saveRun();leaveRun();}""", [hero, shards])


def pick(page, file):
    page.locator('#open-saves').click()
    page.locator('#load-file').click()
    page.locator('#move-body input[type=file]').set_input_files(file)


def check(browser, folder, from_phone):
    errors = []
    old, new = device(browser, from_phone, errors), device(browser, not from_phone, errors)
    play(old, 'sentinel', 777)
    sent = json.loads(old.evaluate(PROFILE))
    old.locator('#open-saves').click()
    old.get_by_role('button', name='Move to another device').click()
    with old.expect_download() as download:
        old.get_by_role('button', name='Save as a file').click()
    file = folder / download.value.suggested_filename
    download.value.save_as(file)
    assert file.name.startswith('Gem-Crawler-Save-1-') and 'gc_' not in file.read_text()

    # Copied text holds the same save. Without the clipboard it can be copied by hand.
    old.evaluate("navigator.clipboard.writeText=()=>Promise.reject();document.execCommand=()=>false")
    old.get_by_role('button', name='Copy as text').click()
    expect(old.locator('#move-body textarea')).to_be_visible()
    text = old.locator('#move-body textarea').input_value()
    print('text length', len(text), 'file size', file.stat().st_size)

    # An empty slot is filled without a question, and the run goes on.
    pick(new, file)
    expect(new.locator('#move-body')).to_contain_text('777')
    assert new.evaluate('document.documentElement.scrollWidth<=innerWidth')
    new.locator('#move-body').get_by_role('button', name='Put in Save 1').click()
    expect(new.locator('#move-menu')).to_be_hidden()
    assert json.loads(new.evaluate(PROFILE)) == sent
    expect(new.locator('.save-slot.replaced')).to_have_count(0)
    new.locator('#saves-menu > button').last.click()
    new.reload()
    assert json.loads(new.evaluate(PROFILE)) == sent
    new.locator('#continue-run').click()
    new.wait_for_selector('#screen-map.active')
    new.evaluate('leaveRun()')

    # Loading over a game asks first, and Cancel changes nothing.
    play(new, 'arcanist', 5000)
    mine = json.loads(new.evaluate(PROFILE))
    new.locator('#open-saves').click()
    new.locator('#load-file').click()
    box = new.locator('#move-body textarea')
    box.fill('hello')
    expect(new.locator('#move-body [role=status]')).to_contain_text('not a complete')
    box.fill('{"file":"gem-crawler-save","save":{}}')
    expect(new.locator('#move-body [role=status]')).to_contain_text('not a Gem Crawler save')
    # A run with an enemy this copy does not know would never open.
    strange = json.loads(file.read_text())
    strange['save']['run']['nodes'][0]['enemyId'] = 'from_the_future'
    box.fill(json.dumps(strange))
    expect(new.locator('#move-body [role=status]')).to_contain_text('different version')
    # Messages may break long text into lines.
    box.fill('\n'.join(text[i:i + 70] for i in range(0, len(text), 70)))
    target = new.locator('#move-body').get_by_role('button', name='Put in Save 1')
    target.click()
    new.locator('#ask-menu').get_by_role('button', name='Cancel').click()
    assert json.loads(new.evaluate('localStorage.gc_classes_v1')) == mine

    # No room for both saves: nothing changes.
    new.evaluate("""()=>{const real=Storage.prototype.setItem;window.fixStorage=()=>{Storage.prototype.setItem=real;};
      Storage.prototype.setItem=function(key,value){if(key==='gc_classes_v1')throw Error('full');real.call(this,key,value);};}""")
    target.click()
    new.locator('#ask-yes').click()
    expect(new.locator('#move-body [role=status]')).to_contain_text('Nothing was changed')
    new.evaluate('fixStorage()')
    assert json.loads(new.evaluate('localStorage.gc_classes_v1')) == mine
    assert new.evaluate('localStorage.gc_before_load===undefined')

    # Replace it, then swap back and forth. Neither game is ever lost.
    target.click()
    new.locator('#ask-yes').click()
    expect(new.locator('#move-menu')).to_be_hidden()
    assert json.loads(new.evaluate(PROFILE)) == sent
    back = new.locator('.save-slot.replaced').get_by_role('button')
    for expected in (mine, sent, mine):
        back.click()
        new.locator('#ask-yes').click()
        new.wait_for_function('hero=>profile.run.hero===hero', arg=expected['run']['hero'])
        assert json.loads(new.evaluate(PROFILE)) == expected
    # Bringing back into an erased slot needs no question and uses the copy up.
    new.locator('.save-slot').first.get_by_role('button', name='Erase').click()
    new.locator('#ask-yes').click()
    back.click()
    expect(new.locator('.save-slot.replaced')).to_have_count(0)
    assert json.loads(new.evaluate(PROFILE)) == sent
    assert not errors, errors
    print('phone to computer' if from_phone else 'computer to phone', 'passed')


with sync_playwright() as pw, tempfile.TemporaryDirectory() as folder:
    browser = pw.chromium.launch(executable_path=which('chromium'))
    check(browser, Path(folder), False)
    check(browser, Path(folder), True)
    browser.close()
