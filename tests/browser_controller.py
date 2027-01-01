"""Play with nothing but a controller. Run against the README server.

The controller is a stand-in that answers navigator.getGamepads, so this checks
the game's side of it and not a real device. Pass a folder to save screenshots.
"""
import sys
from shutil import which
from playwright.sync_api import sync_playwright, expect

PAD = """
window.fake={id:'Xbox Controller',index:0,connected:true,mapping:'standard',axes:[0,0,0,0],
  buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
navigator.getGamepads=()=>window.unplugged?[null]:[window.fake];
document.hasFocus=()=>true;
let seed=4321;
Math.random=()=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
"""
BUTTONS = dict(a=0, b=1, x=2, y=3, lb=4, rb=5, lt=6, rt=7, view=8, start=9, l3=10, r3=11, up=12, down=13, left=14, right=15)
FRAMES = "n=>new Promise(done=>{const next=()=>n--?requestAnimationFrame(next):done();next();})"
# No lines anywhere. Moving the red gem at 5,5 down one row completes four in a row.
BOARD = """() => {
    board=Array.from({length:ROWS},(_,r)=>Array.from({length:COLS},(_,c)=>'YBGP'[(2*r+c)%4]));
    board[5][5]='R';for(const c of [3,4,6])board[6][c]='R';
    selected=null;enemy.hp=enemy.maxHp=9999;renderAll();
}"""


def check(browser, width, height, shots):
    page = browser.new_page(viewport=dict(width=width, height=height))
    page.set_default_timeout(5000)
    errors = []
    page.on('pageerror', lambda error: (errors.append(str(error)), print(error)))
    page.route('https://**', lambda route: route.abort())
    page.add_init_script(PAD)
    page.goto('http://127.0.0.1:8765/')
    page.evaluate("chooseLayout('cards')")   # the hand lies below the board

    def frames(count):
        page.evaluate(FRAMES, count)

    def press(*names):
        for name in names:
            page.evaluate('b=>{fake.buttons[b]={pressed:true,value:1}}', BUTTONS[name])
            frames(3)
            page.evaluate('b=>{fake.buttons[b]={pressed:false,value:0}}', BUTTONS[name])
            frames(3)

    def settle():
        page.wait_for_timeout(400)  # a new screen ignores buttons for a moment

    def shot(name):
        if shots:
            page.wait_for_timeout(250)
            page.screenshot(path=f'{shots}/{width}-{name}.png')

    def here(selector):
        return page.evaluate('s=>document.activeElement.matches(s)', selector)

    def go_to(selector, tries=40):
        """Walk to an element the way a player would, looking at where it is."""
        for _ in range(tries):
            if here(selector):
                return
            way = page.evaluate("""s=>{
                const list=padTargets(padLayer()),goal=list.find(e=>e.matches(s));
                if(!goal)return '';
                // The shortest route over the real D-pad moves.
                const seen=new Map([[document.activeElement,'']]),queue=[document.activeElement];
                while(queue.length){
                    const from=queue.shift();
                    if(from===goal)break;
                    for(const way of ['up','down','west','east']){
                        padWay=way;const to=targetToward(way,from,list);padWay='';
                        if(to&&!seen.has(to)){seen.set(to,seen.get(from)||way);queue.push(to);}
                    }
                }
                return seen.get(goal)||'';
            }""", selector)
            assert way, (width, 'no way to', selector, page.evaluate('document.activeElement.outerHTML.slice(0,120)'))
            press(dict(up='up', down='down', west='left', east='right')[way])
        raise AssertionError((width, 'never reached', selector))

    # The first press only shows the highlight.
    page.evaluate("profile.unlocked=Object.keys(CLASSES);updateClassCards()")
    press('a')
    assert page.evaluate("padOn&&document.querySelector('#screen-title.active')!==null")
    expect(page.locator('#pad-guide')).to_be_visible()
    settle()
    page.evaluate("showTitlePage('heroes')")
    settle()
    for card in ['R', 'G', 'P', 'Y', 'W', 'B']:
        go_to(f'.cc[data-c={card}]')
    page.evaluate("showTitlePage('start')")
    go_to('#open-saves')
    shot('title')

    # Settings: sliders, lists and switches.
    go_to('nav[data-page=start] [onclick="openGameMenu()"]')
    press('a')
    settle()
    assert here('#resume')
    go_to('#set-music')
    before = page.evaluate('preferences.music')
    press('right')
    assert page.evaluate('preferences.music') == before + 5
    page.evaluate("document.querySelector('#set-graphics').focus()")
    press('right')
    assert page.evaluate('preferences.graphics') == 'medium'
    press('left')
    go_to('#set-hints')
    press('a')
    assert not page.evaluate('preferences.hints')
    shot('settings')
    press('b')
    assert not page.evaluate('gameMenu.open')
    settle()

    # Every shortcut opens its screen, the next one replaces it and a second press closes it.
    def is_open(name):
        return page.evaluate("()=>openBoxes().map(box=>box.id).join()") == name
    for button, box in [('lt', 'meta-overlay'), ('rt', 'code-menu'), ('x', 'camp-menu'), ('view', 'game-menu')]:
        press(button)
        assert is_open(box), (button, box)
        settle()
    press('view')
    assert is_open('')
    settle()
    for key, box in [('v', 'camp-menu'), ('u', 'meta-overlay'), ('o', 'game-menu'), ('r', 'code-menu')]:
        page.keyboard.press(key)
        assert is_open(box), (key, box)
    assert page.evaluate("codeInput.value===''")
    page.keyboard.type('vuo')   # letters are text here, not shortcuts
    assert is_open('code-menu') and page.evaluate("codeInput.value==='vuo'")
    page.keyboard.press('Escape')

    # Change a button. The action that had it takes the old one. It survives a reload.
    press('up')
    settle()
    press('view')
    settle()
    go_to('#open-keys')
    press('a')
    settle()
    go_to('[data-bind=village][data-kind=pad]')
    press('a', 'up')
    assert page.evaluate("listening!==null")   # the D-pad can't be taken
    shot('keys')
    press('y')
    assert page.evaluate('[bindings.village.pad,bindings.info.pad,bindings.cards.pad].join()') == '3,2,3'
    page.locator('[data-bind=village][data-kind=key]').click()
    page.keyboard.press('Escape')
    assert is_open('game-menu,keys-menu') and page.evaluate('listening===null&&bindings.village.key==="v"')
    page.locator('[data-bind=village][data-kind=key]').click()
    page.keyboard.press('u')
    assert page.evaluate('bindings.village.key+bindings.upgrades.key') == 'uv'
    page.locator('[data-bind=board][data-kind=pad]').click()
    press('r3')   # the first press after the mouse already counts
    assert page.evaluate('bindings.board.pad') == 11
    page.reload()
    assert page.evaluate('[bindings.village.pad,bindings.village.key,bindings.board.pad].join()') == '3,u,11'
    page.evaluate("showButtons()")
    page.locator('#keys-reset').click()
    assert page.evaluate('JSON.stringify(bindings)===JSON.stringify(startButtons())')
    page.keyboard.press('Escape')
    page.evaluate("profile.unlocked=Object.keys(CLASSES);updateClassCards()")
    press('up')
    settle()

    # Start a run and walk to the first fight.
    page.evaluate("showTitlePage('heroes')")
    settle()
    go_to('.cc[data-c=R]')
    press('a')
    settle()
    assert here('.map-node.open')
    expect(page.locator('#map-tooltip')).to_be_visible()
    go_to('#map-deck')
    press('a')
    settle()
    shot('cards')
    press('b')
    settle()
    page.wait_for_selector('#screen-map.active')
    go_to('.map-node.open')
    shot('map')
    press('a')
    settle()
    assert here('#board')

    # Swap two gems, and cancel a pick with B.
    page.evaluate(BOARD)
    page.evaluate('cursorRow=4;cursorCol=5;announceTile()')
    press('down', 'y')
    expect(page.locator('#tip')).to_contain_text('Attack')
    shot('fight')
    press('a')
    assert page.evaluate('selected.join()') == '5,5'
    press('b')
    assert page.evaluate('selected===null')
    press('a', 'down', 'a')
    page.wait_for_function('!resolving&&movesLeft===2&&enemy.hp<9999')
    # The stick moves too, and holding it repeats but never leaves the board.
    page.evaluate('cursorRow=5;fake.axes[1]=.9')
    page.wait_for_timeout(1500)
    page.evaluate('fake.axes[1]=0')
    frames(3)
    assert page.evaluate('cursorRow===ROWS-1') and here('#board')

    # The suggested move takes the highlight along, and the second gem stays lit after the first pick.
    page.evaluate(BOARD)
    page.evaluate("preferences.hints=true;cursorRow=0;cursorCol=0;announceTile();flashHint()")
    first, second = page.evaluate('shownHint')
    assert page.evaluate('[cursorRow,cursorCol]') == first
    shot('hint')
    settle()
    press('a')
    assert page.evaluate("[...document.querySelectorAll('.hinted')].map(gem=>gem.id).join()") == f'cell-{second[0]}-{second[1]}'
    press('b')

    # Jump around the fight.
    press('x')
    assert here('.hand-card')
    press('rt')
    assert here('#bp-list button')
    press('lt')
    assert here('#board')
    page.keyboard.press('2')
    assert here('.hand-card')
    page.keyboard.press('3')
    assert here('#bp-list button')
    page.keyboard.press('1')
    assert here('#board')
    press('up')
    settle()
    page.evaluate('cursorRow=ROWS-1;announceTile()')

    # Play a card and pick a color.
    page.evaluate("""()=>{player.mp=18;hand=[newCard('heavy_strike'),newCard('mend')];
        bpUnlocked.add('recolor');buildBPList();bpCharges.recolor=99;updateUI()}""")
    press('down')
    assert here('.hand-card')
    go_to('[data-card=heavy_strike]')
    shot('hand')
    press('a')
    page.wait_for_function('hand.length===1&&!resolving')
    assert here('.hand-card')
    press('rb')
    go_to('#bp-recolor')
    press('a')
    assert page.evaluate("baState.mode==='recolor'")
    press('b')
    assert page.evaluate('baState.mode===null')
    press('a', 'b')
    page.evaluate("baState={mode:null,extSrc:null};activateBP('recolor')")
    press('b')
    if not here('#board'):
        press('b')
    assert here('#board')
    page.evaluate(BOARD)
    page.evaluate("activateBP('recolor');cursorRow=2;cursorCol=2;announceTile()")
    press('a')
    settle()
    assert here('.color-picker button')
    press('b')
    assert here('#board') and page.evaluate("baState.mode==='recolor'&&!baState.pick")
    settle()
    press('a')
    settle()
    press('right', 'a')
    page.wait_for_function('baState.mode===null&&!resolving')
    assert page.evaluate('bpCharges.recolor') < 5

    # Aim a card. The tiles it would touch light up under the highlight.
    page.evaluate(BOARD)
    page.evaluate("()=>{player.mp=player.maxMp=40;hand=[newCard('turntable'),newCard('heavy_strike')];updateUI()}")
    go_to('[data-card=turntable]')
    press('a')
    assert page.evaluate("baState.mode==='aim'") and here('#board')
    page.evaluate('cursorRow=4;cursorCol=4;announceTile()')
    press('right')
    expect(page.locator('#board .aimed')).to_have_count(9)
    assert page.evaluate("document.getElementById('cell-4-5').classList.contains('aimed')")
    shot('aim')
    press('b')
    assert page.evaluate("baState.mode===null&&hand.length===2")
    expect(page.locator('#hand-hint')).not_to_contain_text('Pick a square')
    go_to('[data-card=turntable]')
    press('a', 'a')
    settle()
    assert here('.color-picker button')
    press('b')
    assert here('#board') and page.evaluate("baState.mode==='aim'&&!baState.pick")
    settle()
    press('a')
    settle()
    shot('aim-choices')
    press('a')
    page.wait_for_function("baState.mode===null&&!resolving&&!hand.some(card=>card.id==='turntable')")
    settle()

    # Holding A through the last hit must not take a reward.
    page.evaluate('enemy.hp=0;checkEnemyDead()')
    page.wait_for_function("overlayMode==='reward'")
    press('a')
    assert page.evaluate("overlayMode==='reward'")
    settle()
    assert here('.reward-card')
    shot('reward')
    press('b')
    assert page.evaluate("overlayMode==='reward'")
    press('a')
    page.wait_for_selector('#screen-map.active')
    settle()

    # Village: a place, a worker, Send. The triggers and sticks change the page.
    go_to('#map-camp')
    press('a')
    settle()
    assert page.evaluate("campView==='wilds'")
    go_to('#camp-spots .spot[data-post]')
    shot('village')
    press('a')
    assert here('#camp-info .go:enabled')
    shot('village-send')
    press('b')
    assert page.evaluate("campPart('info').hidden&&campBox.open") and here('.spot')
    press('a', 'a')
    assert page.evaluate('camp().workers.some(worker=>postOf(worker.id))')
    press('lt')
    assert page.evaluate("campView==='people'") and here('.person')
    shot('workers')
    press('lt', 'rt')
    assert page.evaluate("campView==='village'")
    go_to('.lot-label')
    press('l3')
    assert page.evaluate("document.getElementById('store-menu').open")
    settle()
    press('l3')
    assert page.evaluate("!document.getElementById('store-menu').open&&campBox.open")
    settle()
    page.evaluate("camp().built.hall=5;renderCamp()")
    press('rb')
    assert page.evaluate('campArea.village===DISTRICTS[1].id')
    press('lb')
    assert page.evaluate('campArea.village===DISTRICTS[0].id')
    press('b')
    settle()
    assert page.evaluate('!campBox.open')

    # Menu tabs, then quit and answer the question about the saved run.
    press('start')
    settle()
    press('rb')
    assert page.evaluate("document.querySelector('[data-tab=career]').ariaSelected==='true'")
    shot('menu')
    go_to('#save-quit')
    press('a')
    settle()
    assert here('#screen-title *')
    page.evaluate("showTitlePage('heroes')")
    settle()
    go_to('.cc[data-c=G]')
    press('a')
    settle()
    assert page.evaluate("document.querySelector('#ask-menu').open")
    shot('question')
    press('b')
    assert page.evaluate("!document.querySelector('#ask-menu').open&&!!profile.run&&classKey!=='sentinel'")
    settle()
    press('a')
    settle()
    go_to('#ask-yes')
    press('a')
    page.wait_for_function("classKey==='sentinel'")
    settle()

    # Shop, campsite and talents all start on something useful.
    page.evaluate("""()=>{player.gold=500;const n=mapData.nodes.find(n=>n.layer===0);n.type='shop';n.foe=null;renderMap()}""")
    page.evaluate("travelToNode(mapData.nodes.find(n=>n.type==='shop').id)")
    settle()
    assert here('.reward-card')
    shot('shop')
    press('a')
    settle()
    assert page.evaluate('player.gold<500')
    go_to('#ov-btn')
    press('a')
    page.wait_for_selector('#screen-map.active')

    # Type a run code with the letters on the screen.
    page.evaluate('leaveRun()')
    settle()
    page.evaluate("showCodeMenu()")
    settle()
    for letter in 'W17KQ3XCC':
        go_to(f'#code-keys button:nth-child({page.evaluate("l=>[...document.querySelectorAll('#code-keys button')].findIndex(b=>b.textContent===l)+1", letter)})')
        press('a')
    assert page.evaluate("codeInput.value") == 'W1-7KQ3XC'
    shot('code')
    go_to('#code-play')
    press('a')
    settle()
    if page.evaluate("document.querySelector('#ask-menu').open"):
        go_to('#ask-yes')
        press('a')
        settle()
    if page.locator('#pack-start').is_visible():   # something came home from the last run
        go_to('#pack-start')
        press('a')
    page.wait_for_function("runSeed==='7KQ3XC'&&classKey==='warlord'")

    # A key gives control back to the keyboard. Unplugging hides everything.
    page.keyboard.press('Shift')
    assert not page.evaluate('padOn')
    expect(page.locator('#pad-guide')).to_be_hidden()
    press('up')
    assert page.evaluate('padOn')
    page.evaluate('window.unplugged=true')
    frames(4)
    assert not page.evaluate('padOn||padRunning')
    assert not errors, errors
    page.close()
    print(width, 'controller passed')


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=which('chromium'))
    shots = sys.argv[1] if len(sys.argv) > 1 else None
    check(browser, 1280, 800, shots)   # the size of a Steam Deck screen
    check(browser, 1440, 900, shots)
    browser.close()
