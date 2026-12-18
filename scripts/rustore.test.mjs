import test from 'node:test';
import assert from 'node:assert/strict';
import { publish } from './rustore.mjs';

for (const [status,code,send,count] of [
  ['ACTIVE',14,true,4], ['ACTIVE',14,false,1], ['ACTIVE',13,true,1],
  ['DRAFT',14,true,1], ['MODERATION',14,true,1], ['UNKNOWN',14,true,1],
  ['UPLOAD_ERROR',14,true,3]
]) {
  test(status + ' ' + code + ' send=' + send, async () => {
    const calls = [];
    async function request(route, body) {
      calls.push(route);
      if (!body) {
        const content = [{ versionStatus:'ACTIVE', versionCode:13 }];
        if (!['ACTIVE','UPLOAD_ERROR'].includes(status))
          content.push({ versionStatus:status, versionCode:12 });
        return { totalPages:1, totalElements:content.length, content };
      }
      if (calls.length === 2) {
        assert.equal(body.publishType,'INSTANTLY');
        return 42;
      }
      if (calls.length === 3) {
        assert.match(route,/\/42\/apk\?/);
        assert.equal(body.get('file').name,'ubezhishe.apk');
        if (status === 'UPLOAD_ERROR') throw Error('upload');
      } else assert.match(route,/\/42\/commit$/);
    }
    const result = publish({code, notes:'Тест', apk:Buffer.from('apk'), send, request});
    if (status === 'ACTIVE' && code > 13) await result;
    else await assert.rejects(result);
    assert.equal(calls.length,count);
  });
}

import { credentials } from './rustore.mjs';
import { generateKeyPairSync } from 'node:crypto';
test('RuStore legacy key and JSON', () => {
  const raw = generateKeyPairSync('rsa',{modulusLength:2048}).privateKey
    .export({format:'der',type:'pkcs8'}).toString('base64');
  assert.throws(() => credentials({RUSTORE_API_KEY:raw}), /RUSTORE_KEY_ID/);
  assert.equal(credentials({RUSTORE_API_KEY:raw,RUSTORE_KEY_ID:'123'}).keyId,'123');
  assert.equal(credentials({RUSTORE_API_KEY:JSON.stringify({keyId:123,privateKey:raw})}).keyId,'123');
  assert.throws(() => credentials({RUSTORE_API_KEY:'{oops'}), /RSA/);
});
