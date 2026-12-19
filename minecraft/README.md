# Сигнал 7-Б
Режим с ботами. Планы помещений (008) и журнал после голосований (009) используют отдельный движок. Классические комнаты остаются в src.

Из корня репозитория запустите

    npm ci --prefix server/web --include=dev
    export PATH="$PWD/server/web/node_modules/.bin:$PATH"
    python3 minecraft/pack.py --web
    npm --prefix server/web run build:all

Для Android команда python3 minecraft/pack.py создаёт автономный MC-009.html. Workflow помещает его в android_asset/minecraft.html. Кнопка меню отправляет приложению сообщение home.
