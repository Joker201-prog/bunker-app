import { createPrivateKey, sign } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const path = '/v1/application/ru.ubezhishe.bunker/version';

export async function publish({ code, notes, apk, send, request }) {
  if (!Number.isSafeInteger(code) || code < 1 || !notes || notes.length > 5000)
    throw Error('Проверьте versionCode и описание обновления');
  const versions = await request(path + '?page=0&size=100&filterTestingType=ALL');
  if (versions?.totalPages !== 1 || !Array.isArray(versions.content) ||
      versions.totalElements !== versions.content.length)
    throw Error('Не удалось проверить все версии RuStore');
  let active = false;
  for (const v of versions.content) {
    if (!['ACTIVE','PREVIOUS_ACTIVE','ARCHIVED','REJECTED_BY_MODERATOR'].includes(v.versionStatus))
      throw Error('Незавершённая версия RuStore. Проверьте черновики и модерацию');
    if (v.versionStatus === 'ACTIVE') active = true;
    if (!Number.isInteger(v.versionCode) || v.versionCode >= code)
      throw Error('Нужен новый versionCode. Проверьте версии в RuStore');
  }
  if (!active) throw Error('Нет активной версии');
  if (!send) return console.log('Доступ на чтение и версия проверены. Отправка отключена');
  const id = await request(path, { publishType: 'INSTANTLY', whatsNew: notes });
  if (!Number.isSafeInteger(id) || id < 1) throw Error('Проверьте созданный черновик');
  console.log('Черновик RuStore', id);
  const form = new FormData();
  form.append('file', new Blob([apk]), 'ubezhishe.apk');
  await request(path + '/' + id + '/apk?servicesType=Unknown&isMainApk=true', form);
  await request(path + '/' + id + '/commit', {});
  console.log('Отправлено на модерацию. После одобрения публикация автоматическая');
}

export function credentials(env) {
  let keyId = env.RUSTORE_KEY_ID?.trim();
  let raw = (env.RUSTORE_PRIVATE_KEY || env.RUSTORE_API_KEY || '').trim();
  let key;
  try {
    if (raw.startsWith('{')) {
      const obj = JSON.parse(raw);
      keyId ||= String(obj.keyId ?? obj.key_id ?? '').trim();
      raw = obj.privateKey ?? obj.private_key ?? obj.key;
    }
    key = createPrivateKey(raw.includes('-----BEGIN') ? raw :
      { key: Buffer.from(raw, 'base64'), format: 'der', type: 'pkcs8' });
    if (key.asymmetricKeyType !== 'rsa') throw Error();
  } catch {
    throw Error('Нужен приватный RSA-ключ RuStore в RUSTORE_API_KEY или RUSTORE_PRIVATE_KEY');
  }
  if (!keyId) throw Error('RSA-ключ распознан. Добавьте RUSTORE_KEY_ID');
  return { key, keyId };
}

async function main() {
  if (process.argv[2] === '--validate-key') {
    credentials(process.env);
    return console.log('Формат ключа и наличие ID проверены');
  }
  const { MODE, CODE, VERSION } = process.env;
  const { keyId, key } = credentials(process.env);
  const timestamp = new Date().toISOString();
  const signature = sign('RSA-SHA512', Buffer.from(keyId + timestamp), key).toString('base64');
  let token;
  async function request(route, data) {
    const headers = token ? { 'Public-Token': token } : {};
    const form = data instanceof FormData;
    if (data && !form) headers['Content-Type'] = 'application/json';
    const response = await fetch('https://public-api-m.rustore.ru/public' + route, {
      headers, redirect: 'error', method: data ? 'POST' : 'GET',
      body: form ? data : JSON.stringify(data), signal: AbortSignal.timeout(180000)
    });
    const result = await response.json().catch(() => null);
    if (!response.ok || result?.code !== 'OK')
      throw Error('Ошибка RuStore ' + route + ' HTTP ' + response.status);
    return result.body;
  }
  token = (await request('/auth/', { keyId, timestamp, signature }))?.jwe;
  if (!token) throw Error('Нет токена RuStore');
  const section = readFileSync('release-notes.md','utf8').split(/^## /m)[1];
  if (!section.split('\n')[0].includes(VERSION)) throw Error('Обновите release-notes.md');
  const notes = section.slice(section.indexOf('\n')).replaceAll('**','')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').trim();
  await publish({ code: Number(CODE), notes, apk: readFileSync('store.apk'),
    send: MODE === 'publish', request });
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) await main();
