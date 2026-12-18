// Stateless GitHub Actions notification sender. Only the random seed is a secret;
// subscriptions stay sealed in owner-authored GitHub issues. No endpoints or keys
// are written to disk, workflow artifacts, logs, caches or the repository.
import crypto from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { b64u, unb64u, unseal, encryptPayload, vapidAuthorization, PUSH_MARKER } from './push.mjs';

const OWNER = 'eman2XR';
const REPO = `${OWNER}/vietwars`;
const API = `https://api.github.com/repos/${REPO}`;
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const WELCOME = { title: 'Notifications are on', body: 'Học tiếng Việt can now notify you even when your Mac is off.', url: './', tag: 'welcome' };

// Two independent P-256 scalars derived from a uniformly random 256-bit seed.
// A candidate outside the curve order is rejected, not reduced modulo the order.
export function deriveKeys(seed) {
  if (typeof seed !== 'string' || !/^[a-fA-F0-9]{64}$/.test(seed)) throw new Error('VIETWARS_PUSH_SEED must be exactly 64 hexadecimal characters generated randomly');
  const raw = Buffer.from(seed, 'hex');
  const pair = (label) => {
    for (let i = 0; i < 100; i++) {
      const d = Buffer.from(crypto.hkdfSync('sha256', raw, Buffer.from('vietwars cloud push seed v1'), Buffer.from(`${label}:${i}`), 32));
      const ecdh = crypto.createECDH('prime256v1');
      try {
        ecdh.setPrivateKey(d);
      } catch {
        continue;
      }
      const pub = ecdh.getPublicKey();
      return { public: b64u(pub), jwk: { kty: 'EC', crv: 'P-256', x: b64u(pub.subarray(1, 33)), y: b64u(pub.subarray(33)), d: b64u(d) } };
    }
    throw new Error('Could not derive P-256 key');
  };
  return { vapid: pair('vapid'), inbox: pair('inbox') };
}

export const publicKeys = (keys) => ({ vapid: keys.vapid.public, inbox: keys.inbox.public });
const owner = (login) => typeof login === 'string' && login.toLowerCase() === OWNER.toLowerCase();
const markerBlock = /<!-- vietwars-push -->\s*```json\s*([\s\S]*?)\s*```/;
const answerMarker = /<!-- vietwars-answer\s/;

export function allowedEndpoint(endpoint) {
  if (typeof endpoint !== 'string' || endpoint.length > 4096) return false;
  try {
    const u = new URL(endpoint);
    const host = u.hostname;
    return u.protocol === 'https:' && !u.username && !u.password && !u.port && !u.hash &&
      (host === 'web.push.apple.com' || host.endsWith('.push.apple.com') ||
       host === 'fcm.googleapis.com' || host === 'updates.push.services.mozilla.com' ||
       host.endsWith('.notify.windows.com'));
  } catch { return false; }
}

function sizedB64(value, size) {
  return typeof value === 'string' && /^[A-Za-z0-9_-]+$/.test(value) && unb64u(value).length === size;
}

export function subscriptionFrom(issue, keys) {
  if (!owner(issue.user?.login) || issue.pull_request || !issue.title?.startsWith('Notifications for ') ||
      typeof issue.body !== 'string' || issue.body.length > 20_000) return null;
  const block = issue.body.match(markerBlock);
  if (!block) return null;
  try {
    const req = JSON.parse(block[1]);
    if (req.kind !== 'push') return null;
    const sub = unseal(req.sealed, keys.inbox);
    if (!allowedEndpoint(sub.endpoint) || !sizedB64(sub.keys?.auth, 16) || !sizedB64(sub.keys?.p256dh, 65) ||
        unb64u(sub.keys.p256dh)[0] !== 4) return null;
    return { number: issue.number, state: issue.state, endpoint: sub.endpoint, keys: sub.keys };
  } catch { return null; } // Old key generations and malformed requests are ignored.
}

// Only the newest sealed request for each endpoint counts, and only owner requests
// are considered. The endpoint is never exposed even for malformed inputs.
export function currentSubscriptions(issues, keys) {
  const byEndpoint = new Map();
  for (const issue of [...issues].sort((a, b) => a.number - b.number)) {
    const sub = subscriptionFrom(issue, keys);
    if (sub) byEndpoint.set(sub.endpoint, sub);
  }
  return [...byEndpoint.values()];
}

export function newLessons(previous, current) {
  const old = new Set(previous.lessons.map((l) => l.id));
  return current.lessons.filter((l) => !old.has(l.id) && /^lesson-\d+$/.test(l.id) && l.file === `${l.id}.json`);
}

export function isAnswer(event) {
  const { issue, comment } = event;
  return !!issue && !issue.pull_request && owner(issue.user?.login) &&
    (issue.body || '').includes('<!-- vietwars-question -->') &&
    !!comment && (owner(comment.user?.login) || ['OWNER', 'MEMBER', 'COLLABORATOR'].includes(comment.author_association)) &&
    answerMarker.test(comment.body || '');
}

function apiClient(token) {
  const headers = { Accept: 'application/vnd.github+json', Authorization: `Bearer ${token}`, 'X-GitHub-Api-Version': '2022-11-28' };
  return async (path, method = 'GET', body) => {
    const res = await fetch(`${API}/${path}`, {
      method, headers: { ...headers, 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      redirect: 'error', signal: AbortSignal.timeout(30_000),
    });
    if (!res.ok) throw new Error(`GitHub API returned ${res.status}`);
    return res.status === 204 ? null : res.json();
  };
}

async function listSubscriptions(api, keys) {
  const issues = [];
  for (let page = 1; ; page++) {
    const batch = await api(`issues?state=all&creator=${OWNER}&per_page=100&page=${page}`);
    issues.push(...batch.filter((i) => (i.body || '').includes(PUSH_MARKER)));
    if (batch.length < 100) break;
  }
  return currentSubscriptions(issues, keys);
}

// No redirects; credentials and the encrypted payload can go only to recognised
// HTTPS push-service domains. Timeout and errors are reported without URLs.
export async function sendCloud(sub, message, keys, fetcher = fetch) {
  if (!allowedEndpoint(sub.endpoint)) return 0;
  try {
    const res = await fetcher(sub.endpoint, {
      method: 'POST',
      headers: {
        Authorization: vapidAuthorization(sub.endpoint, keys.vapid),
        'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream',
        TTL: String(4 * 24 * 3600), Urgency: 'normal',
      },
      body: encryptPayload(JSON.stringify(message), sub.keys),
      redirect: 'error', signal: AbortSignal.timeout(20_000),
    });
    return res.status;
  } catch { return 0; }
}

async function welcomePending(api, subs, keys) {
  for (const sub of subs.filter((s) => s.state === 'open')) {
    const status = await sendCloud(sub, WELCOME, keys);
    if (status >= 200 && status < 300) {
      await api(`issues/${sub.number}/comments`, 'POST', { body: 'Registered by the cloud notification sender. A welcome notification was accepted by the push service.' });
      await api(`issues/${sub.number}`, 'PATCH', { state: 'closed', state_reason: 'completed' });
      sub.state = 'closed';
      console.log(`Subscription #${sub.number}: welcome accepted`);
    } else {
      console.log(`Subscription #${sub.number}: welcome not accepted (${status || 'network error'}); will retry`);
    }
  }
}

async function broadcast(subs, msg, keys) {
  let accepted = 0;
  for (const sub of subs) {
    const status = await sendCloud(sub, msg, keys);
    if (status >= 200 && status < 300) accepted++;
    else console.log(`Subscription #${sub.number}: not accepted (${status || 'network error'})`);
  }
  console.log(`Notification accepted by ${accepted} of ${subs.length} push service(s)`);
  return accepted;
}

async function readAt(api, file, sha) {
  if (!/^[a-f0-9]{40}$/.test(sha)) throw new Error('Invalid commit reference');
  const r = await api(`contents/${file}?ref=${sha}`);
  return JSON.parse(Buffer.from(r.content, 'base64').toString('utf8'));
}

async function deployedLessons(api, run) {
  // Compare successful deployments, not merely pushes; do not notify about a
  // lesson whose build failed or a rerun of the same deployment.
  if (run.conclusion !== 'success' || run.head_branch !== 'main') return [];
  const prevRuns = await api('actions/workflows/pages.yml/runs?branch=main&status=success&per_page=100');
  const previous = prevRuns.workflow_runs.find((r) => r.id !== run.id && r.run_number < run.run_number && r.head_branch === 'main');
  if (!previous || previous.head_sha === run.head_sha) return [];
  const before = await readAt(api, 'web/lessons/index.json', previous.head_sha);
  const after = await readAt(api, 'web/lessons/index.json', run.head_sha);
  return Promise.all(newLessons(before, after).map((l) => readAt(api, `web/lessons/${l.file}`, run.head_sha)));
}

async function main() {
  const seed = process.env.VIETWARS_PUSH_SEED;
  const cmd = process.argv[2];
  if (!seed) {
    if (cmd === 'public') throw new Error('Add the VIETWARS_PUSH_SEED repository Actions secret first');
    console.log('Cloud notifications not configured: no seed');
    return;
  }
  const keys = deriveKeys(seed);
  if (cmd === 'public') {
    // This command outputs PUBLIC keys only; used by the owner-only setup job.
    console.log(JSON.stringify(publicKeys(keys), null, 1));
    return;
  }
  const config = JSON.parse(readFileSync(`${ROOT}web/push.json`, 'utf8'));
  if (config.vapid !== keys.vapid.public || config.inbox !== keys.inbox.public) {
    console.log('Cloud keys do not match the site; run the Setup cloud keys workflow first');
    return;
  }
  if (process.env.GITHUB_REPOSITORY !== REPO || !process.env.GH_TOKEN) throw new Error('Run in the Viet Wars notification workflow');
  const api = apiClient(process.env.GH_TOKEN);
  const event = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8'));
  const kind = process.env.GITHUB_EVENT_NAME;
  const subs = await listSubscriptions(api, keys);
  console.log(`${subs.length} current cloud subscription(s)`);
  await welcomePending(api, subs, keys);
  const ready = subs.filter((s) => s.state === 'closed');
  if (!ready.length) return;
  if (kind === 'workflow_run') {
    for (const l of await deployedLessons(api, event.workflow_run)) {
      await broadcast(ready, { title: `Issue ${l.number} is ready`, body: l.title, url: `#/lesson/${l.id}`, tag: 'issue' }, keys);
    }
  } else if (kind === 'issue_comment' && isAnswer(event)) {
    await broadcast(ready, { title: 'Your question has an answer', body: 'Read the answer in Ask.', url: '#/ask', tag: 'answer' }, keys);
  } else if (kind === 'schedule' && process.env.GITHUB_RUN_ATTEMPT === '1') {
    const { dueNow, waitingIssue } = await import('./reviews.mjs');
    const { due } = dueNow();
    if (!due.length || waitingIssue()) return console.log('No separate review reminder needed');
    await broadcast(ready, { title: due.length === 1 ? '1 word to review' : `${due.length} words to review`, body: 'A couple of minutes now keeps them.', url: '#/review', tag: 'review' }, keys);
  } else if (kind === 'workflow_dispatch' && event.inputs?.mode === 'test') {
    await broadcast(ready, WELCOME, keys);
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch(() => {
    // Do not print raw exception data (could contain a private endpoint).
    console.error('Cloud push failed. Check the configuration and event permissions.');
    process.exitCode = 1;
  });
}
