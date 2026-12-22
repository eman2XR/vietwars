// Plays the pre-generated clip for a Vietnamese string, falling back to the device's own Vietnamese voice.

import { nfc } from './vi.js';

let clips = {};
let slowerIds = new Set();
let inIssue40 = false;

// Review words vary by device. Use separate recordings only inside this issue.
export function setAudioLesson(id) {
  inIssue40 = id === 'lesson-40';
}

function recording(text) {
  const id = clips[nfc(text).trim()];
  return inIssue40 && slowerIds.has(id) ? 'lesson-40/' + id : id;
}
const player = typeof Audio === 'undefined' ? null : new Audio();
if (player) player.preload = 'auto';
// Automated checks (?test in the address, or window.vwSilent) stay silent: clips play muted and nothing is spoken.
const silent = typeof location !== 'undefined' && (new URLSearchParams(location.search).has('test') || Boolean(globalThis.vwSilent));
if (player && silent) player.muted = true;

export async function loadAudio() {
  try {
    const res = await fetch('audio/index.json');
    clips = res.ok ? await res.json() : {};
  } catch {
    clips = {};
  }
  try {
    const res = await fetch('audio/lesson-40/index.json');
    slowerIds = new Set(res.ok ? await res.json() : []);
  } catch {
    slowerIds = new Set();
  }
}

const blobs = {};

// These text IDs have replacement recordings for lessons 35–36. Bypass cached VieNeu
// audio without invalidating the learner's other offline recordings.
const rerecorded = new Set([
  '03ee2c29e0d1', '07190e8596f6', '08a26618ed9a', '20a15dab336a', '2aee4cfa65a5',
  '31dc77c08e7e', '343732582809', '35457d322b44', '4c2e5ec76d1c', '55a2a06c3807',
  '5dd365773680', '5eb0456c70b0', '6854a26d51ac', '6c2c2f8ef1f4', '6fe34e188b5c',
  '71d8eb06f369', '77a03a59f080', '78e4336fa183', '78f47e9cda52', '7c59526dbdf0',
  '821ad0fb7ccf', '8eb40be9b815', '96962aec37e8', '9a67d37ff46a', '9e4b96832697',
  'a3c8e382e5fc', 'a76fc5db5de8', 'b498670aa440', 'c0f568b33ef2', 'c15b2f21407a',
  'c39d57374c64', 'c3c89c336c0a', 'd33f65ef2850', 'd6883e7752c0', 'e31e8dd49187',
  'eeeea10fc125', 'ef2b447018fc', 'f0eee166c7ac', 'f2c4a613fa1e', 'f4f86ab59312',
  'f96fd829a5e3',
]);

function clipUrl(id) {
  return `audio/${id}.m4a${rerecorded.has(id) ? '?rev=2' : ''}`;
}

// Fetches clips into memory ahead of time, so playback starts instantly and works offline.
export async function preload(texts) {
  const ids = [...new Set(texts.map((t) => recording(t)).filter((id) => id && !blobs[id]))];
  await Promise.all(
    ids.map(async (id) => {
      try {
        const res = await fetch(clipUrl(id));
        if (res.ok) blobs[id] = URL.createObjectURL(await res.blob());
      } catch {
        /* Falls back to streaming the file when played. */
      }
    }),
  );
}

export function hasClip(text) {
  return Boolean(recording(text));
}

function speak(text, slow) {
  if (silent || !('speechSynthesis' in window)) return;
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'vi-VN';
  u.rate = slow ? 0.6 : 0.9;
  const voice = speechSynthesis.getVoices().find((v) => v.lang.replace('_', '-').toLowerCase().startsWith('vi'));
  if (voice) u.voice = voice;
  speechSynthesis.cancel();
  speechSynthesis.speak(u);
}

let sequence = 0;

export function play(text, { slow = false } = {}) {
  if (!player) return;
  sequence += 1;
  player.onended = null;
  const id = recording(text);
  if (!id) {
    speak(text, slow);
    return;
  }
  player.pause();
  player.src = blobs[id] || clipUrl(id);
  player.playbackRate = slow ? 0.65 : 1;
  player.preservesPitch = true;
  player.webkitPreservesPitch = true;
  const p = player.play();
  if (p && p.catch) p.catch(() => {});
}

// Plays the lines of a conversation one after another, with a short pause between speakers. Any other play stops it.
export function playAll(texts, gap = 450) {
  if (!player || !texts.length) return;
  sequence += 1;
  const run = sequence;
  const next = (i) => {
    if (run !== sequence || i >= texts.length) return;
    const id = recording(texts[i]);
    if (!id) {
      speak(texts[i], false);
      setTimeout(() => next(i + 1), 600 + texts[i].length * 90 + gap);
      return;
    }
    player.pause();
    player.src = blobs[id] || clipUrl(id);
    player.playbackRate = 1;
    player.onended = () => {
      player.onended = null;
      setTimeout(() => next(i + 1), gap);
    };
    const p = player.play();
    if (p && p.catch) p.catch(() => {});
  };
  next(0);
}

export function stop() {
  if (!player) return;
  sequence += 1;
  player.onended = null;
  player.pause();
  if ('speechSynthesis' in window) speechSynthesis.cancel();
}
