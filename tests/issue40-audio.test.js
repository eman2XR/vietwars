import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const read = path => JSON.parse(readFileSync(new URL('../web/' + path, import.meta.url), 'utf8'));

test('issue 40 has separate recordings for every possible returning word and its dialogue', async () => {
  const clips = read('audio/index.json');
  const ids = new Set(read('audio/lesson-40/index.json'));
  for (const id of ids) {
    assert.ok(existsSync(new URL('../web/audio/lesson-40/' + id + '.m4a', import.meta.url)), id);
  }
  const vocabulary = [];
  for (const entry of read('lessons/index.json').lessons) {
    const lesson = read('lessons/' + entry.file);
    vocabulary.push(...lesson.words, ...(lesson.warmup || []));
    if (entry.id === 'lesson-40') {
      for (const w of vocabulary) assert.ok(ids.has(clips[w.vi.normalize('NFC')]), w.vi);
      for (const d of lesson.dialogues) {
        for (const line of d.lines) assert.ok(ids.has(clips[line.vi]), line.vi);
      }
      break;
    }
  }
  let player;
  globalThis.Audio = class {
    constructor() { player = this; }
    pause() {}
    play() {}
  };
  globalThis.fetch = async path => ({ok: true, json: () => read(path)});
  const audio = await import('../web/js/audio.js');
  await audio.loadAudio();
  const word = 'thử';
  audio.setAudioLesson('lesson-40');
  audio.play(word);
  assert.equal(player.src, 'audio/lesson-40/' + clips[word] + '.m4a');
  audio.playAll(['Thử được không?']);
  assert.equal(player.src, 'audio/lesson-40/' + clips['Thử được không?'] + '.m4a');
  audio.setAudioLesson('lesson-39');
  audio.play(word);
  assert.equal(player.src.split('?')[0], 'audio/' + clips[word] + '.m4a');
});
