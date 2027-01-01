"""Buy, send and refund on the Upgrades screen. Run against the README server.

Uses the mouse or a finger, then the stand-in controller from browser_controller.
Pass a folder as the first argument to also save pictures."""
import re
import sys
from pathlib import Path
from shutil import which
from playwright.sync_api import sync_playwright, expect

SHOTS = sys.argv[1] if len(sys.argv) > 1 else None
PAD = re.search(r'PAD = """(.*?)"""', (Path(__file__).parent / 'browser_controller.py').read_text(), re.S)[1]
BUTTONS = dict(a=0, b=1, lb=4, rb=5, up=12, down=13, left=14, right=15)
FILL = """()=>{
    profile.unlocked=['warlord','sentinel','arcanist'];profile.legacy=0;profile.run=null;
    profile.heroes={warlord:{shards:212,upg:{atk:2,xp:1,gold:1},bestWorld:1,lifetimeXP:640},sentinel:{shards:20,upg:{},bestWorld:0,lifetimeXP:0}};
    gcMeta=loadMeta();Object.assign(store(),{shards:46.5});saveMeta();showMetaScreen('warlord');
}"""
# Nothing sticks out sideways, and no text or button covers another.
FITS = """()=>{
    const grid=document.getElementById('meta-grid');
    if(document.documentElement.scrollWidth>innerWidth||grid.scrollWidth>grid.clientWidth)return 'too wide';
    const parts=[...upgradesOverlay.querySelectorAll('h1,.up-tab,.up-face,.up-hero h2,.up-purse,.up-xp,.up-actions button,.up-gem,.up-text,.up-price,:scope>button')];
    for(const part of parts){
        const a=part.getBoundingClientRect();
        if(a.left<-1||a.right>innerWidth+1)return 'off screen: '+part.className;
        if(part.scrollWidth>part.clientWidth+1&&!part.matches('.up-gem,.up-face'))return 'cut off: '+part.className;
        if(!grid.contains(part))continue;
        for(const other of parts){
            const b=other.getBoundingClientRect();
            if(other!==part&&grid.contains(other)&&a.left<b.right-1&&b.left<a.right-1&&a.top<b.bottom-1&&b.top<a.bottom-1)return part.className+' covers '+other.className;
        }
    }
    const close=upgradesOverlay.lastElementChild.getBoundingClientRect();
    return close.bottom<=innerHeight?'':'Close is off screen';
}"""
STATES = {
    'usual': '',
    'new player': "profile.heroes={};store().shards=0;profile.unlocked=['warlord'];gcMeta=loadMeta()",
    'everything at once': "profile.legacy=12345;profile.unlocked=Object.keys(CLASSES);Object.assign(loadMeta('warlord'),{shards:123456,lifetimeXP:98765,bestWorld:8,refund:4321,upg:Object.fromEntries(upgradesFor('warlord').map(u=>[u.id,123]))});store().shards=9999;storageAvailable=false",
    'run in progress': "profile.run={}",
}


def check(browser, width, height, mobile):
    page = browser.new_context(viewport=dict(width=width, height=height), device_scale_factor=2 if SHOTS else 1,
                               has_touch=mobile, is_mobile=mobile).new_page()
    page.set_default_timeout(5000)
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.route('https://**', lambda route: route.abort())
    page.goto('http://127.0.0.1:8765/')
    page.add_style_tag(content='#screen-title{visibility:hidden}')
    for name, change in STATES.items():
        page.evaluate(FILL)
        page.evaluate(f"()=>{{const keep=saveMeta;saveMeta=()=>{{}};{change};updateClassCards=()=>{{}};showMetaScreen('warlord');saveMeta=keep;}}")
        assert page.evaluate(FITS) == '', (width, height, name, page.evaluate(FITS))
        if SHOTS:
            page.wait_for_timeout(300)
            page.screenshot(path=f"{SHOTS}/upgrades-{width}x{height}-{name.replace(' ', '-')}.png")
        page.evaluate('storageAvailable=true')

    # Buying takes the price, adds one level and keeps the focus on the same gem.
    page.evaluate(FILL)
    press = lambda selector: page.locator(selector).tap() if mobile else page.locator(selector).click()
    strength = page.locator('[data-upgrade=atk]')
    expect(strength).to_contain_text('Now +2 damage')
    press('[data-upgrade=atk]')
    assert page.evaluate("[loadMeta('warlord').shards,loadMeta('warlord').upg.atk].join()") == '122,3'
    expect(strength).to_contain_text('Now +3 damage')
    expect(strength).to_be_focused()
    expect(page.locator('#meta-shards-disp')).to_have_text('122')
    press('[data-upgrade=atk]')
    expect(strength).to_be_disabled()
    # Another hero has another purse. A locked hero can't be picked.
    press('.up-tab[data-hero=sentinel]')
    expect(page.locator('#meta-shards-disp')).to_have_text('20')
    expect(page.locator('.hero-upgrade:enabled')).to_have_count(0)
    expect(page.locator('.up-tab[data-hero=merchant]')).to_be_disabled()
    # Every hero has two upgrades that no other hero has.
    assert page.locator('.hero-upgrade.own').evaluate_all('list=>list.map(e=>e.dataset.upgrade).join()') == 'vitality,fortitude'
    press('[data-do=send]')
    expect(page.locator('#meta-shards-disp')).to_have_text('66')
    # A refund asks first.
    press('.up-tab[data-hero=warlord]')
    before = page.evaluate("JSON.stringify(loadMeta('warlord'))")
    press('[data-do=reset]')
    page.locator('#ask-menu').get_by_role('button', name='Cancel').click()
    assert page.evaluate("JSON.stringify(loadMeta('warlord'))") == before
    press('[data-do=reset]')
    press('#ask-yes')
    expect(page.locator('.hero-upgrade.lit')).to_have_count(0)
    expect(page.locator('[data-do=reset]')).to_have_count(0)
    page.evaluate("profile.legacy=40;showMetaScreen('warlord')")
    press('[data-do=claim]')
    press('#ask-yes')
    expect(page.locator('[data-do=claim]')).to_have_count(0)
    page.keyboard.press('Escape')
    expect(page.locator('#meta-overlay')).to_be_hidden()
    assert not errors, errors
    print(width, height, 'upgrades passed')
    page.close()


def check_controller(browser):
    page = browser.new_page(viewport=dict(width=1280, height=800))
    page.set_default_timeout(5000)
    page.route('https://**', lambda route: route.abort())
    page.add_init_script(PAD)
    page.goto('http://127.0.0.1:8765/')
    page.evaluate(FILL)

    def press(name):
        for down in ('true', 'false'):
            page.evaluate(f'b=>{{fake.buttons[b]={{pressed:{down},value:1}};return new Promise(done=>{{let n=3;const next=()=>n--?requestAnimationFrame(next):done();next();}})}}', BUTTONS[name])

    press('up')
    page.wait_for_timeout(400)
    # From every button the D-pad leads to every other one.
    stuck = page.evaluate("""()=>{
        const list=padTargets(padLayer());
        for(const start of list){
            const seen=new Set([start]),queue=[start];
            while(queue.length){
                const from=queue.shift();
                for(const way of ['up','down','west','east']){
                    padWay=way;const to=targetToward(way,from,list);padWay='';
                    if(to&&!seen.has(to)){seen.add(to);queue.push(to);}
                }
            }
            if(seen.size<list.length)return list.filter(e=>!seen.has(e)).map(e=>e.textContent+' from '+start.textContent).join();
        }
        return list.length;
    }""")
    assert isinstance(stuck, int) and stuck > 9, stuck
    press('rb')
    assert page.evaluate('upgradesOverlay.dataset.hero') == 'sentinel'
    press('lb')
    assert page.evaluate('upgradesOverlay.dataset.hero') == 'warlord'
    page.evaluate("highlight(document.querySelector('[data-upgrade=atk]'))")
    press('a')
    assert page.evaluate("loadMeta('warlord').upg.atk") == 3
    expect(page.locator('[data-upgrade=atk]')).to_be_focused()
    if SHOTS:
        page.wait_for_timeout(700)
        page.screenshot(path=f'{SHOTS}/upgrades-controller.png')
    press('b')
    expect(page.locator('#meta-overlay')).to_be_hidden()
    print('controller passed')


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=which('chromium'))
    for size in ((1366, 768, False), (1920, 1080, False), (1280, 720, False), (820, 1180, True), (390, 844, True), (360, 640, True), (844, 390, True)):
        check(browser, *size)
    check_controller(browser)
    browser.close()
