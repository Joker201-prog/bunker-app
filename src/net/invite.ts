/**
 * Приглашения в комнату через интернет.
 *
 * Ведущий отправляет друзьям обычную https-ссылку на свой сервер: https://<сервер>/j/1234.
 * Сервер отдаёт страничку с кнопкой «Открыть в приложении», которая открывает
 * ubezhishe://join?server=…&code=1234 — приложение само подставит адрес и код.
 */
export const APP_SCHEME = 'ubezhishe';
export const PACKAGE = 'ru.ubezhishe.bunker';
export const DOWNLOAD_URL = 'https://github.com/Joker201-prog/bunker-app/releases/latest';

export interface Invite {
  server: string;
  code: string;
}

/** Ссылка-приглашение для друзей (открывается в любом браузере и мессенджере). */
export function inviteLink(server: string, code: string): string {
  return `${server.replace(/\/+$/, '')}/j/${code}`;
}

/** Ссылка, которую открывает приложение. */
export function appLink(server: string, code: string): string {
  return `${APP_SCHEME}://join?server=${encodeURIComponent(server)}&code=${code}`;
}

/** Разбор ссылки ubezhishe://join?server=…&code=…; null — это не приглашение. */
export function parseInvite(url: string | null | undefined): Invite | null {
  if (!url || !url.toLowerCase().startsWith(`${APP_SCHEME}://`)) return null;
  const q = url.indexOf('?');
  if (q < 0) return null;
  const params: Record<string, string> = {};
  for (const pair of url.slice(q + 1).split('&')) {
    const eq = pair.indexOf('=');
    if (eq < 0) continue;
    try {
      params[pair.slice(0, eq)] = decodeURIComponent(pair.slice(eq + 1).replace(/\+/g, ' '));
    } catch {
      // битый параметр — пропускаем
    }
  }
  const server = (params.server || '').trim().replace(/\/+$/, '');
  const code = (params.code || '').trim();
  if (!/^https?:\/\/[^\s/?#]+$/i.test(server) || !/^\d{4}$/.test(code)) return null;
  return { server, code };
}

/** Текст, который ведущий отправляет друзьям. */
export function inviteMessage(opts: { code: string; server?: string; lan: boolean }): string {
  if (opts.lan) {
    return (
      `Заходи в «Убежище»! Подключись к той же Wi-Fi сети, что и я, ` +
      `открой приложение → «Войти по коду» → ${opts.code}`
    );
  }
  const link = inviteLink(opts.server || '', opts.code);
  return `Заходи в «Убежище»! Комната ${opts.code}: ${link}\nИли в приложении: «Войти по коду» → ${opts.code}`;
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

/**
 * Страничка приглашения. Адрес сервера берётся из адресной строки браузера (location.origin),
 * поэтому работает за любым туннелем.
 */
export function invitePage(code: string, exists: boolean, browser = false): string {
  const c = escapeHtml(code);
  const body = exists
    ? `<p>Вас зовут в комнату</p>
  <div class="code">${c}</div>
  ${browser ? `<a class="btn play" href="/play?code=${c}">Играть в браузере</a>` : ''}
  <a id="open" class="btn" href="#">Открыть в приложении</a>
  <p class="small"><a href="${DOWNLOAD_URL}">Скачать «Убежище» для Android</a></p>
  <p class="small">Или в приложении: «Войти по коду» → <b>${c}</b></p>`
    : `<p>Комнаты ${c} уже нет: партия закончилась или сервер перезапускали.</p>
  <p class="small">Попросите ведущего прислать новое приглашение.</p>
  ${browser ? '<a class="btn play" href="/play">Главное меню</a>' : ''}`;
  return `<!doctype html>
<html lang="ru"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>«Убежище» — приглашение</title>
${browser ? '<link rel="stylesheet" href="/motion.css"><script src="/motion.js"></script>' : ''}
<style>
body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0b1419;font-family:system-ui,sans-serif;color:#f6f4e9}
main{background:#132027;width:min(90%,390px);padding:26px;box-sizing:border-box;border-radius:18px;border:1px solid #31434c;text-align:center}
h1{font-size:26px;letter-spacing:2px;text-transform:uppercase;margin:0 0 12px}
.code{font:700 44px/1.1 monospace;letter-spacing:6px;color:#ffbf4a;margin:8px 0 20px}
.btn{display:block;background:#20333d;color:#f6f4e9;text-decoration:none;font-weight:700;padding:14px;border-radius:10px;font-size:17px;margin-bottom:10px}
.play{background:#ffbf4a;color:#111c22}
.small{font-size:14px;line-height:1.45;color:#bfccd0}
a{color:#ffcf72}
</style></head>
<body class="invitation"><main>
  <h1>«Убежище»</h1>
  ${body}
</main>
<script>
(function(){
  var server = location.origin, code = ${JSON.stringify(code)};
  var a = document.getElementById('open'); if (!a) return;
  var q = 'join?server=' + encodeURIComponent(server) + '&code=' + code;
  var android = /Android/i.test(navigator.userAgent);
  a.href = android
    ? 'intent://' + q + '#Intent;scheme=${APP_SCHEME};package=${PACKAGE};S.browser_fallback_url=' + encodeURIComponent(${JSON.stringify(DOWNLOAD_URL)}) + ';end'
    : '${APP_SCHEME}://' + q;
})();
</script>
</body></html>`;
}
