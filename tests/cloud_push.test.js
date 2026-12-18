import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { deriveKeys, publicKeys, allowedEndpoint, subscriptionFrom, currentSubscriptions, sendCloud, newLessons, isAnswer } from '../scripts/cloud_push.mjs';
import { seal } from '../web/js/push.js';
import { b64u, unseal } from '../scripts/push.mjs';

// Random test fixtures only; not deployed keys.
const seed = crypto.randomBytes(32).toString('hex');
const keys = deriveKeys(seed);
const ua = crypto.createECDH('prime256v1');
ua.generateKeys();
const sub = { endpoint: 'https://web.push.apple.com/test-subscription', keys: { p256dh: b64u(ua.getPublicKey()), auth: b64u(crypto.randomBytes(16)) } };

async function issue(number, login = 'eman2XR', subscription = sub, keyset = keys) {
  const sealed = await seal(subscription, keyset.inbox.public, crypto.webcrypto.subtle);
  return { number, state: 'open', user: { login }, title: 'Notifications for test device',
    body: '<!-- vietwars-push -->\n```json\n' + JSON.stringify({ kind: 'push', sealed }) + '\n```' };
}

test('cloud seed derives separate stable P-256 keys, and exports only the public parts', async () => {
  assert.deepEqual(publicKeys(deriveKeys(seed)), publicKeys(keys));
  assert.notEqual(keys.vapid.public, keys.inbox.public);
  assert.notDeepEqual(publicKeys(deriveKeys(crypto.randomBytes(32).toString('hex'))), publicKeys(keys));
  assert.deepEqual(Object.keys(publicKeys(keys)).sort(), ['inbox', 'vapid']);
  assert.ok(!JSON.stringify(publicKeys(keys)).includes(keys.inbox.jwk.d));
  assert.throws(() => deriveKeys('short'));
  const sealed = await seal(sub, keys.inbox.public, crypto.webcrypto.subtle);
  assert.deepEqual(unseal(sealed, keys.inbox), sub);
  const signingKey = crypto.createPrivateKey({ key: keys.vapid.jwk, format: 'jwk' });
  assert.ok(crypto.sign('sha256', Buffer.from('test'), signingKey));
});

test('only known HTTPS web push hosts, not arbitrary destinations, are accepted', () => {
  for (const u of ['https://web.push.apple.com/abc', 'https://fcm.googleapis.com/fcm/send/abc', 'https://updates.push.services.mozilla.com/wpush/v2/abc'])
    assert.equal(allowedEndpoint(u), true, u);
  for (const u of ['https://web.push.apple.com.evil.test/a', 'http://web.push.apple.com/a', 'https://web.push.apple.com:8443/a',
    'https://web.push.apple.com@evil.test/a', 'https://user@web.push.apple.com/a', 'https://127.0.0.1/a', 'file:///tmp/hello', 'https://web.push.apple.com/a#x'])
    assert.equal(allowedEndpoint(u), false, u);
});

test('only owner-issued subscriptions encrypted to the current key are loaded, newest per endpoint', async () => {
  const old = await issue(3);
  const latest = { ...await issue(9), state: 'closed' };
  const otherUser = await issue(10, 'someoneElse');
  const staleKey = await issue(11, 'eman2XR', sub, deriveKeys(crypto.randomBytes(32).toString('hex')));
  const unapprovedHost = await issue(12, 'eman2XR', { ...sub, endpoint: 'https://example.com/anything' });
  assert.equal(subscriptionFrom(otherUser, keys), null);
  assert.equal(subscriptionFrom(staleKey, keys), null);
  assert.equal(subscriptionFrom(unapprovedHost, keys), null);
  assert.equal(subscriptionFrom({ ...old, pull_request: {} }, keys), null);
  const got = currentSubscriptions([latest, staleKey, old, otherUser, unapprovedHost], keys);
  assert.equal(got.length, 1);
  assert.equal(got[0].number, 9);
  assert.equal(got[0].state, 'closed');
});

test('cloud delivery refuses redirects and does not fetch unapproved hosts', async () => {
  let called = 0;
  const mock = async (url, init) => {
    called++;
    assert.equal(url, sub.endpoint);
    assert.equal(init.method, 'POST');
    assert.equal(init.redirect, 'error');
    assert.match(init.headers.Authorization, /^vapid t=/);
    assert.equal(init.headers['Content-Encoding'], 'aes128gcm');
    assert.ok(init.body.length > 20);
    return { status: 201 };
  };
  assert.equal(await sendCloud(sub, { title: 'Test' }, keys, mock), 201);
  assert.equal(await sendCloud({ ...sub, endpoint: 'https://example.com/' }, {}, keys, mock), 0);
  assert.equal(called, 1);
});

test('only newly indexed lessons trigger a lesson notification', () => {
  const row = (n) => ({ id: `lesson-${n}`, file: `lesson-${n}.json` });
  assert.deepEqual(newLessons({ lessons: [row(35)] }, { lessons: [row(35), row(36)] }), [row(36)]);
  assert.deepEqual(newLessons({ lessons: [row(35)] }, { lessons: [row(35), { ...row(36), file: '../bad' }] }), []);
  assert.deepEqual(newLessons({ lessons: [row(35)] }, { lessons: [row(35)] }), []);
});

test('only trusted marked answers on owner questions trigger answer notifications', () => {
  const event = { issue: { user: { login: 'eman2XR' }, body: '<!-- vietwars-question -->' },
    comment: { user: { login: 'eman2XR' }, body: '<!-- vietwars-answer {} -->' } };
  assert.equal(isAnswer(event), true);
  assert.equal(isAnswer({ ...event, comment: { ...event.comment, user: { login: 'stranger' } } }), false);
  assert.equal(isAnswer({ ...event, issue: { ...event.issue, pull_request: {} } }), false);
  assert.equal(isAnswer({ ...event, comment: { ...event.comment, body: 'ordinary comment' } }), false);
});
