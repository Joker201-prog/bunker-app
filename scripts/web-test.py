"""Проверка собранного веб-клиента на отдельном локальном сервере через Playwright."""

import os
import re
import socket
import subprocess
import sys
from contextlib import contextmanager
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


def button(page, text):
    return page.get_by_role('button', name=text, exact=True)


def fit(page):
    assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth'), 'Горизонтальная прокрутка'


def leave(page):
    button(page, 'Выйти из игры' if page.locator('.gameGrid').count() else 'Выйти из комнаты').click()
    button(page, 'Выйти').click()
    expect(button(page, 'Создать комнату')).to_be_visible()


def reveal(page):
    button(page, 'Выбрать карту').click()
    if not button(page, 'Открыть всем').count():
        page.locator('.cardlist .face').first.click()
    button(page, 'Открыть всем').click()
    expect(page.locator('dialog')).to_have_count(0)


def motion(page, origin):
    page.emulate_media(reduced_motion='no-preference')
    page.goto(origin + '/play')
    toggle = button(page, 'Анимации')
    expect(toggle).to_have_attribute('aria-pressed', 'true')
    # Первый жест во время вступления сразу открывает нужный диалог.
    button(page, 'С ботами').click()
    expect(page.locator('.gate')).to_have_count(0)
    expect(page.locator('dialog')).to_be_visible()
    button(page, 'Больше игроков').click()
    expect(page.locator('dialog .number')).to_have_text('9')
    expect(page.locator('dialog .number')).to_have_css('animation-name', 'figure')
    page.keyboard.press('Escape')
    expect(page.locator('dialog')).to_have_count(0)
    page.reload()
    expect(toggle).to_be_visible()
    expect(page.locator('.gate')).to_have_count(0)

    # Включение и выключение не дожидается анимации. Выбор действует и на лендинге.
    toggle.click()
    expect(toggle).to_have_attribute('aria-pressed', 'false')
    page.goto(origin + '/')
    expect(page.locator('html')).to_have_attribute('data-still', '')
    button(page, 'Скачать').click()
    expect(page.locator('dialog')).to_have_css('animation-name', 'none')
    button(page, 'Закрыть').click()
    expect(page.locator('dialog')).not_to_be_visible()
    toggle.click()
    expect(toggle).to_have_attribute('aria-pressed', 'true')
    faq = page.locator('#faq details').first
    summary = faq.locator('summary')
    summary.scroll_into_view_if_needed()
    summary.evaluate('el => {el.click(); el.click(); el.click()}')
    expect(faq).to_have_attribute('open', '')
    expect(faq).not_to_have_attribute('data-resizing', '')
    assert faq.evaluate('el => el.clientHeight > el.firstElementChild.offsetHeight')
    summary.evaluate('el => el.click()')
    page.emulate_media(reduced_motion='reduce')
    expect(faq).not_to_have_attribute('open', '')
    expect(toggle).to_be_disabled()
    expect(toggle).to_have_attribute('aria-pressed', 'false')
    page.goto(origin + '/play')
    expect(toggle).to_be_disabled()
    expect(page.locator('.gate')).to_have_count(0)
    button(page, 'С ботами').click()
    button(page, 'Начать игру').click()
    expect(page.locator('.tile')).to_have_count(8)
    assert page.evaluate('document.getAnimations().length') == 0
    reveal(page)
    expect(page.locator('.tile').first.locator('.last')).to_have_css('animation-name', 'none')
    page.emulate_media(reduced_motion='no-preference')
    button(page, 'Меню игры').click()
    expect(toggle).to_be_enabled()
    expect(toggle).to_have_attribute('aria-pressed', 'true')
    button(page, 'Закрыть').click()
    expect(page.locator('dialog')).to_have_count(0)
    leave(page)
    page.close()
    print('Анимации, быстрые жесты, повторный вход и ограничение движения — OK', flush=True)


def solo(page, origin, server, engine):
    page.goto(origin + '/')
    for width in (320, 390, 768, 1024, 1440):
        page.set_viewport_size(dict(width=width, height=824))
        fit(page)
    button(page, 'Скачать').click()
    expect(page.locator('dialog a')).to_have_count(2)
    button(page, 'Закрыть').click()
    page.get_by_role('link', name='Играть в браузере').click()
    expect(button(page, 'С ботами')).to_be_visible()
    page.set_viewport_size(dict(width=360, height=740))
    button(page, 'Картотека').click()
    expect(page.locator('dialog .count')).to_contain_text('991 из 991')
    page.get_by_label('Поиск по названию').fill('хирург')
    page.locator('dialog summary').first.click()
    expect(page.locator('dialog details[open]')).to_contain_text('операции')
    expect(page.locator('dialog details[open]')).not_to_contain_text('Теги:')
    button(page, 'Сбросить').click()
    page.get_by_label('Категория').select_option('world')
    expect(page.locator('dialog .count')).to_contain_text('76 из 991')
    page.get_by_label('Категория').select_option('shelter')
    expect(page.locator('dialog .count')).to_contain_text('15 из 991')
    page.keyboard.press('Escape')
    expect(page.locator('dialog')).to_have_count(0)
    page.evaluate("""() => Promise.race([
        navigator.serviceWorker.ready,
        new Promise((_, reject) => setTimeout(() => reject(Error('Нет офлайн-кэша')), 10000))
    ])""")
    paths = page.evaluate("""async () => (await (await caches.open((await caches.keys())[0])).keys())
                              .map(r => new URL(r.url).pathname)""")
    assert {'/play', '/game.js', '/play.css', '/motion.css', '/motion.js'} <= set(paths)
    assert not any(p.startswith(('/api/', '/j/')) for p in paths)
    # Эмуляция offline в WebKit блокирует навигацию даже через Service Worker.
    # Отключаем сам сервер во всех браузерах, а также сеть там, где это возможно.
    server.terminate()
    server.wait()
    if engine != 'webkit':
        page.context.set_offline(True)
    assert page.reload().from_service_worker
    if engine != 'webkit':
        button(page, 'Создать комнату').click()
        expect(page.get_by_text('Нет связи с сервером.', exact=False)).to_be_visible()
        expect(button(page, 'Создать комнату')).to_be_enabled()
    solo_game(page)
    print('Картотека, кэш, одиночная партия без сети и повторная игра — OK', flush=True)


def portable(page, engine):
    # Возвращаем только сам HTML. Любой другой запрос за ресурсами считается ошибкой.
    file = Path('server/dist/ubezhishe.html').resolve()
    assert file.is_file(), 'Выполните node scripts/make-portable.mjs'
    uri = 'http://127.0.0.1/ubezhishe.html'
    unexpected = []

    def respond(route):
        if route.request.url.split('#')[0] == uri and route.request.resource_type == 'document':
            route.fulfill(path=file, content_type='text/html')
        else:
            unexpected.append(route.request.url[:80])
            route.abort()

    page.route('**/*', respond)
    if engine != 'webkit':
        page.context.set_offline(True)
    page.goto(uri)
    button(page, 'Скачать').click()
    expect(page.locator('dialog .stores a')).to_have_count(2)
    button(page, 'Закрыть').click()
    expect(page.locator('dialog')).not_to_be_visible()
    page.get_by_role('link', name='Играть в браузере').first.click()
    expect(button(page, 'С ботами')).to_be_visible()
    expect(page).to_have_url(uri + '#play')
    assert page.locator('.create svg use').first.evaluate('el => el.getBBox().width > 0')
    page.evaluate('Promise.all([...document.images].map(image => image.decode()))')
    button(page, 'Картотека').click()
    expect(page.locator('dialog .count')).to_contain_text('991')
    page.keyboard.press('Escape')
    expect(page.locator('dialog')).to_have_count(0)
    solo_game(page)
    assert not unexpected, unexpected
    print('Автономная версия, пять раундов, перезагрузка и повтор без внешних запросов — OK', flush=True)


def solo_game(page):
    # Одиночная партия проходит базовый маршрут. Случайную раздачу и реакции
    # проверяют special-sim.js и special-web-test.py. Для этого теста фиксируем генератор.
    page.evaluate('''() => {
      let x=29;
      Math.random=()=>{ x=(Math.imul(x,1664525)+1013904223)>>>0; return x/4294967296; };
    }''')
    page.get_by_label('Ваше имя').fill('Лилия')
    button(page, 'С ботами').click()
    page.get_by_label('Игроков вместе с вами').press('Home')
    button(page, 'Начать игру').click()
    expect(page.locator('.tile')).to_have_count(4)
    expect(page.locator('.tile').first).to_have_css('animation-name', 'unseal')
    page.locator('.world').click()
    button(page, 'Бункер').click()
    expect(page.locator('.shelter .item')).to_have_count(3)
    button(page, 'Закрыть').click()
    page.locator('.tile').nth(1).click()
    expect(page.locator('.face:disabled')).to_have_count(9)
    page.locator('textarea').fill('Запомнить профессию')
    button(page, 'Закрыть').click()
    page.reload()
    page.locator('.tile').nth(1).click()
    expect(page.locator('textarea')).to_have_value('Запомнить профессию')
    button(page, 'Закрыть').click()
    for n in range(1, 6):
        expect(page.locator('.round')).to_contain_text(f'0{n}')
        expect(page.locator('.track .active')).to_have_text('Стол')
        fit(page)
        if not page.locator('.tile').first.evaluate("el => el.classList.contains('out')"):
            reveal(page)
        if n == 1:
            expect(page.locator('.last.known').first).to_have_css('animation-name', 'scan')
        button(page, 'К обсуждению').click()
        expect(page.locator('.chat')).to_be_visible()
        if n == 1:
            button(page, 'Запустить таймер').click()
            expect(page.locator('.dial circle')).to_have_count(2)
            button(page, '15 с').click()
            expect(page.locator('.timer')).to_contain_text('01:1')
            page.get_by_label('Сообщение').fill('Я помогу группе')
            button(page, 'Отправить').click()
            expect(page.locator('.mine')).to_contain_text('Я помогу группе')
            expect(page.locator('.mine')).to_have_css('animation-name', 'transmit')
            expect(page.locator('.messages .system').first).to_have_css('animation-name', 'none')
        if n <= 3:
            button(page, 'Итоги раунда').click()
        else:
            button(page, 'К голосованию').click()
            expect(page.locator('.vote')).to_be_visible()
            if page.locator('.vote .radio').count():
                page.locator('.choice').first.click()
                expect(page.locator('.picked .radio')).to_have_css('animation-name', 'stamp')
                page.locator('.dock .danger').click()
            else:
                button(page, 'Подсчитать голоса').click()
        expect(page.locator('.report')).to_be_visible()
        if n > 3:
            expect(page.locator('.tally i').first).to_have_css('animation-name', 'fill-line')
            assert page.locator('.tally i').first.evaluate('el => el.style.width') == '100%'
        button(page, 'Следующий раунд' if n < 5 else 'Узнать исход').click()
    expect(page.locator('.survivors button')).to_have_count(2)
    button(page, 'Ещё раз').click()
    expect(page.locator('.round')).to_contain_text('01')
    leave(page)
    page.close()


def network(host, guest, origin):
    # Браузер сообщает об отсутствии сети при доступном игровом сервере.
    for page in (host, guest):
        page.add_init_script("Object.defineProperty(navigator, 'onLine', {get: () => false})")
    host.goto(origin + '/play')
    host.get_by_label('Ваше имя').fill('Ведущий')
    button(host, 'Создать комнату').click()
    code = host.locator('.share strong').inner_text()
    assert re.fullmatch(r'\d{4}', code)
    guest.goto(origin + '/j/' + code)
    expect(guest.locator('#open')).to_have_attribute('href', re.compile(r'ubezhishe://join'))
    guest.get_by_role('link', name='Играть в браузере').click()
    expect(guest.locator('.roomNumber')).to_have_value(code)
    guest.locator('dialog input[aria-label="Ваше имя"]').fill('Гость')
    button(guest, 'Войти в комнату').click()
    expect(host.locator('.member')).to_have_count(2)
    guest.goto(origin + '/play?code=0000')
    expect(guest.locator('dialog')).to_contain_text('Приглашение в комнату 0000')
    button(guest, 'Отмена').click()
    expect(guest.locator('.share strong')).to_have_text(code)
    host.locator('.settings select').first.select_option('vote')
    button(guest, 'Выбрать ведущим Ведущий').click()
    expect(button(host, 'Выбрать ведущим Ведущий')).to_contain_text('1')
    expect(button(guest, 'Добавить бота')).to_have_count(0)
    for n in (3, 4):
        button(host, 'Добавить бота').click()
        expect(guest.locator('.member')).to_have_count(n)
    guest.reload()
    expect(guest.locator('.member')).to_have_count(4)
    button(host, 'Начать игру').click()
    expect(guest.locator('.tile')).to_have_count(4)
    guest.locator('.tile').first.click()
    expect(guest.locator('.face:disabled')).to_have_count(9)
    button(guest, 'Закрыть').click()
    reveal(host)
    reveal(guest)
    button(host, 'К обсуждению').click()
    message = '<b>Текст, а не разметка</b>'
    guest.get_by_label('Сообщение').fill(message)
    button(guest, 'Отправить').click()
    expect(host.locator('.messages')).to_contain_text(message)
    guest.context.set_offline(True)
    expect(guest.locator('.reconnect')).to_be_visible()
    button(host, 'Итоги раунда').click()
    guest.context.set_offline(False)
    expect(guest.locator('.report')).to_be_visible()
    button(host, 'Меню игры').click()
    button(host, 'Передать роль ведущего').click()
    button(host, 'Гость').click()
    expect(button(guest, 'Следующий раунд')).to_be_visible()
    button(guest, 'Меню игры').click()
    button(guest, 'Вернуть всех в лобби').click()
    button(guest, 'В лобби').click()
    expect(host.locator('.member')).to_have_count(4)
    host.locator('.settings select').first.select_option('creator')
    host.get_by_label('Ведущий тоже играет').uncheck()
    expect(button(host, 'Начать игру')).to_be_disabled()
    button(host, 'Добавить бота').click()
    expect(guest.locator('.member')).to_have_count(5)
    button(host, 'Начать игру').click()
    expect(host.locator('.tile')).to_have_count(4)
    expect(button(host, 'Мои карты')).to_have_count(0)
    button(host, 'Пропустить').click()
    button(host.locator('dialog'), 'Пропустить').click()
    button(host, 'К обсуждению').click()
    expect(guest.locator('.chat')).to_be_visible()
    leave(host)
    expect(button(guest, 'Итоги раунда')).to_be_visible()
    leave(guest)
    guest.goto(origin + '/j/' + code)
    expect(guest.locator('body')).to_contain_text('уже нет')
    expect(guest.locator('#open')).to_have_count(0)
    guest.get_by_role('link', name='Главное меню').click()
    button(guest, 'Войти по коду').click()
    guest.locator('.roomNumber').fill('0000')
    button(guest, 'Войти в комнату').click()
    expect(guest.locator('dialog [role="alert"]')).to_be_visible()
    assert host.request.get(origin + '/health').json()['rooms'] == 0
    print('Сетевая партия, переизбрание, переподключение, ведущий без карт и выход — OK', flush=True)


@contextmanager
def local_server():
    with socket.socket() as s:
        s.bind(('127.0.0.1', 0))
        port = s.getsockname()[1]
    root = Path(__file__).resolve().parents[1]
    process = subprocess.Popen(['node', 'server/dist/server/server.js'], cwd=root,
                               env={**os.environ, 'PORT': str(port)}, stdout=subprocess.PIPE)
    try:
        assert process.stdout.readline(), 'Сервер не запустился'
        yield process, 'http://127.0.0.1:' + str(port)
    finally:
        process.terminate()
        process.wait()


if __name__ == '__main__':
    with sync_playwright() as pw:
        name = os.getenv('WEB_BROWSER', 'chromium')
        browser = getattr(pw, name).launch(executable_path=os.getenv('BROWSER_PATH'))
        errors = []

        def player(width):
            page = browser.new_page(viewport={'width': width, 'height': 844})
            page.set_default_timeout(10000)
            page.on('pageerror', lambda error: errors.append(str(error)))
            return page

        try:
            if '--portable' in sys.argv:
                portable(player(390), name)
            else:
                with local_server() as (server, origin):
                    motion(player(390), origin)
                    solo(player(1440), origin, server, name)
                with local_server() as (_, origin):
                    network(player(1280), player(390), origin)
            assert not errors, errors
        finally:
            browser.close()
