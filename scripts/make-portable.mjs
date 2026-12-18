// Отдельный HTML-файл для локального открытия без веб-сервера и установки PWA.
// Сборка не меняет обычный сайт и его service worker.
import { readFile, readdir, mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const web = new URL('../server/web/', import.meta.url);
const { build } = createRequire(web)('esbuild');
const source = name => readFile(new URL('../public/' + name, web), 'utf8');
const mime = { svg: 'image/svg+xml', webp: 'image/webp', jpg: 'image/jpeg', ttf: 'font/ttf' };
const assets = {};
for (const file of await readdir(new URL('../public/', web))) {
  const type = mime[file.split('.').pop()];
  if (!type || file === 'icons.svg') continue;
  const data = await readFile(new URL('../public/' + file, web));
  assets['/' + file] = 'data:' + type + ';base64,' + data.toString('base64');
}

const index = await source('index.html');
const landing = index.match(/<body[^>]*>([\s\S]*)<\/body>/)[1].replaceAll('href="/play"', 'href="#play"');
const icons = (await source('icons.svg')).replace('<svg ', '<svg width="0" height="0" style="position:absolute" aria-hidden="true" ');
const api = await readFile(new URL('../../src/net/api.ts', web), 'utf8');
const server = api.match(/export const DEFAULT_SERVER = '(https:\/\/[^']+)'/)[1];
// Собираем тот же клиент, меняются только базовый адрес и пути к ресурсам.
const result = await build({
  absWorkingDir: fileURLToPath(web), write: false, bundle: true, minify: true, target: 'es2020', charset: 'utf8',
  define: { 'location.origin': JSON.stringify(server) },
  // Не регистрируем service worker для file://. После входа в партию оставляем имя файла в URL.
  plugins: [{
    name: 'local-navigation',
    setup(builder) {
      builder.onLoad({ filter: /[\\/](?:main\.tsx|client\.ts)$/ }, async ({ path }) => {
        const code = await readFile(path, 'utf8');
        const contents = code
          .replace("if ('serviceWorker' in navigator)", 'if (false)')
          .replaceAll("history.replaceState(null, '', '/play')", "history.replaceState(null, '', '#play')");
        if (contents === code) throw Error('Проверьте локальные маршруты в ' + path);
        return { contents, loader: path.endsWith('.tsx') ? 'tsx' : 'ts' };
      });
    },
  }],
  stdin: {
    resolveDir: fileURLToPath(web),
    contents: `
      import { options } from 'preact';
      const original = options.vnode;
      options.vnode = v => {
        const props = v.props;
        if (v.type === 'img' && asset[props.src]) props.src = asset[props.src];
        if (v.type === 'use' && props.href?.startsWith('/icons.svg#')) props.href = props.href.slice(10);
        if (v.type === 'a' && props.href === '/') props.href = '#top';
        original?.(v);
      };
      require('./main.tsx');
    `,
  },
});
const js = result.outputFiles[0].text;
const literal = s => JSON.stringify(s).replaceAll('<', '\\u003c');
const licenses = await Promise.all(['golostext', 'russoone'].map(name => source(name + '-OFL.txt')));
const html = `<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#0b1419">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; connect-src ${server}; img-src data:; font-src data:; script-src 'unsafe-inline'; style-src 'unsafe-inline'; base-uri 'none'">
<title>Убежище · Сигнал 7-Б</title>
<style>${await source('motion.css')}</style>
</head>
<body>
<script>
(() => {
  const asset = ${literal(assets)};
  const play = location.hash === '#play';
  const style = document.createElement('style');
  const css = play ? ${literal(await source('play.css'))} : ${literal(await source('site.css'))};
  style.textContent = css.replace(/url\\(\\/?([\\w.-]+)\\)/g, (_, file) => 'url(' + asset['/' + file] + ')') +
    (play ? '.homeTools .install{display:none}' : '');
  document.head.insertBefore(style, document.querySelector('style'));
  ${await source('motion.js')}
  window.addEventListener('hashchange', () => {
    if ((location.hash === '#play') !== play) location.reload();
  });
  if (play) {
    document.body.className = 'app';
    document.body.insertAdjacentHTML('afterbegin', ${literal(icons + '<div id="app"></div>')});
    ${js.replace(/<\/script/gi, '<\\/script')}
  } else {
    document.body.id = 'top';
    document.body.className = 'site';
    const template = document.createElement('template');
    template.innerHTML = ${literal(landing)};
    for (const img of template.content.querySelectorAll('img[src]')) {
      img.src = asset['/' + img.getAttribute('src')];
    }
    document.body.prepend(template.content);
  }
})();
</script>
<noscript>Чтобы играть, включите JavaScript.</noscript>
<script type="application/json" id="font-licenses">${literal(licenses)}</script>
</body></html>`;
const out = new URL('../dist/', web);
await mkdir(out, { recursive: true });
await writeFile(new URL('ubezhishe.html', out), html);
console.log('Готово — server/dist/ubezhishe.html');
