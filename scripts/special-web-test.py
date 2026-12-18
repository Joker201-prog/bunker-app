"""Проверка сводок, секретности и цепочек действий на изолированном локальном сервере."""
import os, socket, subprocess, tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

def btn(p,name):
    return p.get_by_role('button', name=name, exact=True)

def run(browser, origin):
    out = Path(os.getenv('TEST_OUTPUT',tempfile.gettempdir()))
    people = ['Вера','Роман','Юлия','Фёдор','Ведущий']
    pages = [browser.new_page(viewport={'width':w,'height':h},has_touch=True)
             for w,h in [(390,844),(320,568),(1440,900),(844,390),(375,720)]]
    errors = []
    for p in pages:
        p.set_default_timeout(8000)
        p.on('pageerror',lambda err: errors.append(str(err)))
    request = pages[0].request
    def post(path,**data):
        res = request.post(origin+'/api/rooms'+path,data=data)
        assert res.ok, (res.status, res.json().get('error'))
        return res.json()
    def move(i,verb,**args):
        post('/'+code+'/action',token=clients[i]['token'],action={'type':verb,**args})
    def view(i):
        return request.get(origin+'/api/rooms/'+code+'/state',params={'token':clients[i]['token']}).json()
    def begin():
        nonlocal code,clients
        host = post('',name=people[-1],settings={'hostPlays':False})
        code=host['code']
        clients=[post('/'+code+'/join',name=name) for name in people[:4]]+[host]
        move(4,'start')
        move(4,'advance')
        move(4,'advance')
        move(4,'advance')
        for i,p in enumerate(pages):
            p.goto(origin+'/play')
            p.evaluate("s=>sessionStorage.setItem('7b.connection',JSON.stringify(s))", clients[i])
            p.reload()
            expect(p.locator('.round')).to_contain_text('02')
        assert 'secrets' not in view(0)['game']
    code,clients=None,None
    def play(i,label=None,group=None):
        p=pages[i]
        p.locator('.condition-bar').click()
        modal=p.get_by_role('dialog',name='Особое условие')
        if group: modal.locator('select').select_option(label=group)
        if label: btn(modal,label).click()
        btn(modal,'Применить').click()
        expect(p.locator('dialog.bulletin')).to_be_visible()
    def notice(i,title,shot=None):
        p=pages[i]
        dialog=p.locator('dialog.bulletin')
        expect(dialog).to_be_visible()
        expect(dialog.locator('h2')).to_have_text(title)
        assert dialog.evaluate('d=>d.clientWidth===innerWidth && d.clientHeight===innerHeight && d.scrollWidth<=innerWidth')
        if shot:
            p.wait_for_timeout(600)
            p.screenshot(path=str(out / (shot+'.png')))
        p.keyboard.press('Escape')
        expect(dialog).to_be_visible()
        prior = dialog.element_handle()
        dialog.get_by_role('button').click()
        p.wait_for_function('(d)=>!d.isConnected',arg=prior)
    def end():
        for i,p in enumerate(pages):
            p.evaluate('sessionStorage.clear()')
            p.goto('about:blank')
            move(i,'leave')
    begin()
    pages[2].locator('.tile').first.click()
    expect(pages[2].locator('dialog')).to_be_visible()
    pages[3].context.set_offline(True)
    play(0,'Здоровье','Роман')
    for i in [0,1,2,4]:
        notice(i,'Принудительное признание','special-mobile' if i==0 else 'special-desktop' if i==2 else None)
        notice(i,'Зеркало','special-defense' if i==1 else None)
    assert view(0)['game']['players'][0]['revealed']['health']
    assert not view(0)['game']['players'][1]['revealed']['health']
    btn(pages[2],'Закрыть').click()
    play(2)
    for i in [0,1,2,4]: notice(i,'Дополнительный голос')
    assert view(3)['unread']==3
    pages[3].context.set_offline(False)
    pages[3].reload()
    notice(3,'Принудительное признание','special-landscape')
    pages[3].reload()
    notice(3,'Зеркало')
    notice(3,'Дополнительный голос')
    assert not view(3)['unread']
    end()
    print('Зеркало, досье, 5 участников, переподключение и очередь — OK',flush=True)
    begin()
    play(0,'Роман')
    for i in range(5):
        notice(i,'Обмен профессиями')
        notice(i,'Иммунитет к обмену')
    play(2,'Вера')
    for i in range(5):
        expected=i in [2,4]
        expect(pages[i].locator('.bulletin .private-note')).to_have_count(int(expected))
        notice(i,'Бомба замедленного действия')
    play(3,'Юлия')
    for i in range(5): notice(i,'Проклятая карта')
    for _ in range(3): move(4,'advance')
    for i in range(5): notice(i,'Проклятая карта')
    q=view(4)['game']['question']
    assert q['choices'] and not view(0)['game']['question']['choices']
    pages[4].locator('.option-grid button').first.click()
    btn(pages[4],'Подтвердить').click()
    for i in range(5): notice(i,'Бомба замедленного действия')
    assert view(0)['game']['revealedThisRound'][clients[0]['playerId']]
    end()
    print('Защита от обмена, проклятие, отложенное раскрытие, выбор ведущего — OK',flush=True)
    begin()
    before=view(1)['game']['players'][1]['cards']['health']['title']
    play(0,'Роман')
    for i in range(5):
        expect(pages[i].locator('.bulletin .private-note')).to_have_count(int(i in [0,1,4]))
        notice(i,'Кража здоровья')
    assert view(0)['game']['players'][0]['cards']['health']['title']==before
    assert not view(2)['game']['players'][0]['cards']['health']['title']
    baggage=view(2)['game']['players'][2]['cards']['baggage']['title']
    play(1,'Багаж','Юлия')
    for i in range(5): notice(i,'Зеркальный обмен')
    assert view(1)['game']['players'][1]['cards']['baggage']['title']==baggage
    assert not view(3)['game']['players'][1]['cards']['baggage']['title']
    # В четвёртом раунде два эффекта меняют один и тот же голос Романа.
    # Принудительный голос имеет приоритет над голосом тайного союзника.
    for _ in range(7): move(4,'advance')
    assert view(4)['game']['round']==4 and view(4)['game']['stage']=='discussion'
    expect(pages[2].locator('.condition-bar.ready')).to_be_visible()
    play(2,'Против Вера','Роман')
    for i in range(5): notice(i,'Принудительный голос')
    play(3,'Роман')
    for i in range(5):
        expect(pages[i].locator('.bulletin .private-note')).to_have_count(int(i==3))
        notice(i,'Секретный союзник')
    assert not view(0)['game']['effects']['events'][-1].get('target')
    move(4,'advance')
    ids=[c['playerId'] for c in clients[:4]]
    for player,target in enumerate([3,3,0,2]):
        move(player,'vote',target=ids[target])
    final=view(4)['game']
    assert final['stage']=='result'
    assert final['results'][-1]['tally']==dict(zip(ids,[2,0,1,1]))
    assert view(1)['game']['votes'][ids[1]]==ids[0]
    assert view(2)['game']['votes'][ids[1]]=='?'
    end()
    print('Два обмена, принудительный голос, тайный союзник и итог подсчёта — OK',flush=True)
    begin()
    play(0)
    for i in range(5): notice(i,'Запрет на карты')
    assert not view(1)['game']['offer']['choices']
    move(4,'advance'); move(4,'advance'); move(4,'advance')
    expect(pages[1].locator('.condition-bar.ready')).to_be_visible()
    play(1)
    for i in range(5): notice(i,'Заваленный проход')
    assert view(0)['game']['seats']==1
    end()
    assert not errors,errors
    print('Запрет и снятие запрета, изменение числа мест — OK')

with socket.socket() as sock:
    sock.bind(('127.0.0.1',0))
    port=sock.getsockname()[1]
server=subprocess.Popen(['node','-r','./scripts/special-web-fixture.js','server/dist/server/server.js'],
    env={**os.environ,'PORT':str(port)},stdout=subprocess.PIPE)
try:
    assert server.stdout.readline()
    with sync_playwright() as pw:
        browser = getattr(pw,os.getenv('WEB_BROWSER','chromium')).launch(executable_path=os.getenv('BROWSER_PATH'))
        run(browser,'http://127.0.0.1:'+str(port))
        browser.close()
finally:
    server.terminate()
    server.wait()

