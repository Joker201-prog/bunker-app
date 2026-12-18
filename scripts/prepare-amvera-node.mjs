// Run after npm ci --prefix server/web --include=dev
import { execFileSync } from 'node:child_process';
import { cp, mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const { build } = createRequire(new URL('../server/web/package.json', import.meta.url))('esbuild');
execFileSync('npm', ['--prefix', 'server/web', 'run', 'build:all'], { stdio: 'inherit' });
await mkdir('.build', { recursive: true });
const dir = await mkdtemp('.build/amvera-node-');
const entry = 'server/release/server/server.cjs';
await build({
  entryPoints: ['server/server.ts'], outfile: join(dir, entry),
  target: 'node22', platform: 'node', format: 'cjs', bundle: true, charset: 'utf8',
});
for (const file of ['game.js', 'game.js.gz', 'play-sw.js']) {
  await cp('server/dist/web/' + file, join(dir, 'server/release/web', file));
}
await cp('server/public', join(dir, 'server/public'), { recursive: true });
await writeFile(join(dir, 'amvera.yml'), `meta:
  environment: nodejs
  toolchain:
    name: npm
    version: 22
build:
  skip: true
run:
  command: node ${entry}
  containerPort: 8080
`);
console.log(dir);
