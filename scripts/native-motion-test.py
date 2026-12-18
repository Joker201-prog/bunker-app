"""Проверка экранов приложения через локальный веб-экспорт Expo и Playwright."""

import os
import re

from playwright.sync_api import expect, sync_playwright


def check(page, reduced):
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.set_default_timeout(16000)
    page.goto(os.getenv('EXPO_TEST_URL', 'http://127.0.0.1:8885'))

    def press(text):
        page.get_by_text(text, exact=True).first.click()

    switch = page.get_by_role('switch', name='Анимации')
    expect(switch).to_contain_text('Анимации вкл.')
    if reduced:
        switch.click()
        expect(switch).to_contain_text('Анимации выкл.')
        page.reload()
        expect(switch).to_contain_text('Анимации выкл.')

    page.get_by_label('Ваше имя').fill('Алина')
    press('С ботами')
    for _ in range(4):
        page.get_by_role('button', name='Меньше игроков').click()
    # Игрок получает «Утечку воды», у ботов только ответная защита.
    # Случайные раздачи с активными ботами проверяются в special-sim.js.
    page.evaluate('''() => {
        let seed = 101998;
        Math.random = () => {
            seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
            return seed / 4294967296;
        };
    }''')
    press('Открыть дверь')

    for number in range(1, 6):
        expect(page.get_by_text(re.compile(f'Раунд 0{number}')).first).to_be_visible()
        if number == 1:
            page.get_by_role('button', name='Положение дел: катастрофа и бункер').click()
            press('‹ Назад')
            expect(page.get_by_text('ПОЛОЖЕНИЕ ДЕЛ')).to_have_count(0)
        if number == 2:
            press('Разыграть')
            expect(page.get_by_text('Утечка воды', exact=True).first).to_be_visible()
            press('Применить')
            expect(page.get_by_text('СИГНАЛ 7-Б', exact=True).first).to_be_visible()
            press('Понятно')
            expect(page.get_by_text('Использовано', exact=True).first).to_be_visible()

        # После выбывания игрок по-прежнему ведёт партию. Дожидаемся хода или кнопки перехода.
        page.wait_for_function("""() => document.body.innerText.includes('Ваш ход — открыть досье') ||
            Array.from(document.querySelectorAll('[role=button]')).some(button =>
                button.innerText === 'К обсуждению' && button.getAttribute('aria-disabled') !== 'true')""")
        if page.get_by_text('Ваш ход — открыть досье').count():
            press('Ваш ход — открыть досье')
            press('РАСКРЫТЬ')
            expect(page.get_by_text('ВАШЕ ДОСЬЕ')).to_have_count(0)
        press('К обсуждению')
        if number == 1:
            page.get_by_text(re.compile('Запустить таймер')).first.click()
            page.get_by_text(re.compile('Добавить 30')).first.click()
            page.get_by_label('Сообщение').fill('Могу помочь группе')
            press('Сказать')
            expect(page.get_by_text('Могу помочь группе', exact=False).first).to_be_visible()
        if number < 4:
            press('Завершить раунд')
        else:
            press('К голосованию')
            if page.get_by_text('Выберите, против кого').count():
                page.get_by_role('button', name=re.compile(r'^\d+, ')).first.click()
                page.get_by_text(re.compile('Голосую против')).first.click()
            elif page.get_by_text('Подсчитать голоса', exact=True).count():
                press('Подсчитать голоса')
        press('Следующий раунд' if number < 5 else 'Узнать судьбу бункера')

    expect(page.get_by_text('Итог партии', exact=True)).to_be_visible()
    press('Сыграть ещё раз')
    expect(page.get_by_text(re.compile('Раунд 01')).first).to_be_visible()
    assert not errors, errors
    print('Приложение, пять раундов и повторная игра', 'без анимаций' if reduced else 'с анимациями', '— OK')


if __name__ == '__main__':
    with sync_playwright() as api:
        browser = api.chromium.launch(executable_path=os.getenv('BROWSER_PATH'))
        try:
            for still in (False, True):
                player = browser.new_page(viewport={'width': 360, 'height': 774}, has_touch=True, is_mobile=True)
                check(player, still)
                player.close()
        finally:
            browser.close()
