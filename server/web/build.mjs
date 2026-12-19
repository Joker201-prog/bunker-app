import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';

const out = '../dist/web';
await build({
  entryPoints: ['main.tsx'],
  bundle: true, minify: true, charset: 'utf8', target: 'es2020',
  outfile: out + '/game.js',
});

// В кэш попадают только общие файлы игры. Снимки комнат и приглашения туда не входят.
const paths = (await readdir('../public')).filter(name =>
  /^(?:minecraft\.html|play\.css|motion\.(?:css|js)|game\.webmanifest|[\w-]+\.(?:svg|png|webp|ttf))$/.test(name)
).sort();
const worker = await readFile('worker.js', 'utf8');
const hash = createHash('sha256').update(worker);
for (const file of ['play.html', ...paths]) hash.update(file).update(await readFile('../public/' + file));
const bundle = await readFile(out + '/game.js');
await writeFile(out + '/game.js.gz', gzipSync(bundle, { level: 9 }));
hash.update(bundle);
const assets = ['/play', '/game.js', ...paths.map(name => '/' + name)];
const version = hash.digest('hex').slice(0, 16);
await writeFile(out + '/play-sw.js', 'const VERSION = ' + JSON.stringify(version) +
  ', ASSETS = ' + JSON.stringify(assets) + ';\n' + worker);
console.log('Сборка игры', version, '· файлов для офлайн-режима', assets.length);
