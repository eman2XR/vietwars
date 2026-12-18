---
name: next-lesson
description: Plan, write, review, test and publish the next issue of the Học tiếng Việt magazine (a lesson) from the learner's saved results, feedback and curriculum. Use when the user asks for the next lesson or a new lesson, or when scripts/status.py --decide says next-lesson.
---

# Next lesson

Builds the next issue, `web/lessons/lesson-NN.json`: a story from Vietnamese history or culture told through the issue, the words, real-life moments and a challenge, planned from what the learner's results show. It has it reviewed, tests it on iPhone, iPad and Mac, and publishes it. Read `CLAUDE.md`, `docs/PEDAGOGY.md` and `docs/LESSON_FORMAT.md` first; they hold the rules this skill relies on.

## 1. Gather the data

```sh
python3 scripts/ingest.py
python3 scripts/status.py
```

Read `learner/SUMMARY.md`, `learner/NOTES.md`, `learner/curriculum.json`, `web/lessons/known.json`, the top entries of `docs/LESSON_LOG.md` and the newest lesson file. Use `learner/profile.json` for detail.

If the newest lesson has not been played yet (`newestPlayed: False`), do not build another one unless the user asked for it explicitly: one unplayed lesson should be waiting, not a pile. Say so and stop.

If the learner said something about their knowledge or wishes in the conversation, add it to `learner/NOTES.md` first (newest first, dated). If they said they know certain words, add those to `web/lessons/known.json`.

**Review issue or new words?** Run `node scripts/reviews.mjs`. While 20 or more words are due, build a review issue instead of teaching new words (the learner's request of 2026-12-09; docs/PEDAGOGY.md, Review issues): `"reviewOnly": true`, `"words": []`, no `review` list, a story with untied beats, a dialogue and real-life lines using only words already met, with the weakest words in the scenes, and `mixups` from the latest confusions. Skip the ladder, the frequency and the story-word steps below; everything else (data, reviews, tests, publishing) is the same.

## 2. Decide what to change (always, before planning)

The learner asked for this on 2026-11-24: before every new issue, look at the data and think through what the next issue should change to improve the outcomes. Run

```sh
python3 scripts/outcomes.py
python3 scripts/frequency.py
python3 scripts/sentences.py
```

`frequency.py` lists the most frequent words of spoken Vietnamese still to teach; at least two of the issue's new words come from its top 300 (docs/PEDAGOGY.md, Choosing words).

It shows the last five issues side by side: first-try accuracy, the difficulty, fun and story ratings, reading time, active minutes per phase, accuracy per exercise type, every miss and what the learner wrote. Read it with the summary's struggle table and the review results since the last issue, and write down:

- **Each outcome that is slipping or stuck**, with its numbers and its trend over the issues (for example fun Good, Good, OK, Boring, Boring; real-life prices 4 of 8; a word or price form missed in three issues).
- **The likely cause**, from what changed between the issues that went well and those that did not (length, drill share, kind of words, new exercise types, the story, the pictures), not a guess.
- **The change in this issue that answers it**, and **how the next result will show whether it worked** (the field and the number to beat).
- What went well and must be kept.

For each word the last issue or reviews show the learner struggling with (missed in two or more sessions, or named in `hardest`), add or improve its `remember` cue in its lesson file (the learner asked for this on 2026-11-27), and have the Vietnamese reviewer check it with the new issue.

Put this list in the plan and in the lesson log entry under "What changes and why". If the same problem is still there after two issues that tried to fix it, try something different rather than more of the same, and say so in the log.

## 3. Plan

Plan the story and the words together (docs/PEDAGOGY.md, New words belong to the story): at least two new words come from the story or its subject, each with a beat tied to it.

The app adds up to 12 words due for review to every issue when it starts (a Words coming back part, about two answers each; docs/PEDAGOGY.md), so the issue's own part, which `plan.mjs` counts, should stay near 30 answers; the app then fits the whole issue to about five and a half minutes (docs/PEDAGOGY.md, Five minutes), trimming drills first. List the issue's own `review` words only for words it uses in context.

Write a short plan before any content and show it in your final message:

- Theme and why: the learner's `wantNext`, otherwise the next `planned` unit in `learner/curriculum.json` (reorder units if the data says so). Every fifth issue (15, 20, ...) is a clinic built from the leeches and mix-ups instead (docs/PEDAGOGY.md, Variety).
- Number of new words: the ladder step (+1, -1 or keep) from the last two issues, with the numbers behind it (docs/PEDAGOGY.md, Size and difficulty).
- The headline format: one from the table in docs/PEDAGOGY.md (Variety) that none of the last three issues used, or a new one; say what to build in the engine if it is new, and add it to the table with the issue number.
- Review words and why (weakest meaning, words marked hardest, meaning confusions). Never known-list words.
- A warm-up, if the theme has basics the learner probably knows.
- What the data says to change (tone pairs, spelling, typing with the tone keys, fun and difficulty ratings, the story rating and reading time, real-life scores).
- The story: its subject and hook (the unit's `storyIdea`, or better), its sources, how the beats spread through the issue, the challenge, and the cover scene (reuse one, or draw a new one in context).
- Questions the learner asked (the summary's questions section): teach what they wanted to say when it fits the theme.
- Functional first (docs/PEDAGOGY.md): every line the learner says or picks is the shortest phrase a local would understand (Một cà phê sữa đá, not Cho anh một ...); short forms first in `accept`, polite forms still accepted.
- Talk (the learner's goal: dinner-table conversation and street talk): the issue's sentence frame, its dialogue and setting (alternate table and street), and which earlier frames come back on schedule (docs/PEDAGOGY.md, Conversation).

## 4. Write the lesson

Write `web/lessons/lesson-NN.json` (next number) and add it to `web/lessons/index.json` with today's date. Follow every rule in `docs/PEDAGOGY.md`. Research the article first: fetch the sources from Wikipedia with curl (`https://en.wikipedia.org/w/api.php?action=query&prop=extracts&explaintext=1&redirects=1&format=json&titles=...`, and vi.wikipedia.org) and write only what they support. If the theme needs a new cover scene or a word needs a picture no kind fits, add an original drawing to `web/js/pictures.js` in its inked style (the Cover and stamp rule in `docs/PEDAGOGY.md`), and look at it in every style with `scripts/picture_sheet.py`. Then:

```sh
python3 scripts/make_audio.py
python3 scripts/check_lessons.py
node scripts/plan.mjs lesson-NN
```

Fix every error. Judge every warning: fix it, or note in the log why it stays. `plan.mjs` prints the number of answers (aim for about 45) and where each story beat lands; move or untie beats until they are spread through the whole issue.

Audio preference updated after issue 35: use the Linux VieNeu generator's 75% speed and loudness normalization (-16 LUFS, -1.5 dB true peak), superseding 50%. Check reused phrase clips for consistent speed and loudness too; existing files are otherwise retained by the generator. See the latest entry in `learner/NOTES.md`.

## 5. Review

Run three reviews as subagents in parallel. Give each the file path and the context, not your opinion of the lesson. Ask for "must fix" and "suggestions" with the field path and an exact replacement, under 700 words.

- **Vietnamese accuracy** (a strict native-level Northern reviewer): spelling and tone marks; glosses as used in the North; nothing Southern-only; Hà Nội pronunciation tips; hooks that would teach a wrong sound, vowel length, syllable count or tone direction; contrast words that are real, common and sound different in Hà Nội; natural combos and grammar; every Vietnamese phrase in the article, facts and challenge. Ask it to check that the dialogue sounds like real Hà Nội talk at a table or in the street, and that the frame is used the way people really use it.
- **History and culture fact-check** (give it curl access to Wikipedia): every claim in the story intro and beats, the facts, the real-life lines (realistic prices and customs) and the challenge, against the sources and recent changes; tone and taste for a Vietnamese reader.
- **Learning design** (give it `learner/SUMMARY.md`, `learner/NOTES.md` and the previous lesson too): does the lesson answer the data and what the learner said; is the load right; are hooks memorable and distinct; are there one-mark pairs, near-synonyms or clashing glosses taught together; is it fun and a little surprising; is the article interesting for an adult and the right length.

Apply every must-fix and the suggestions you agree with, except any that make a learner line longer or politer: the learner's Functional first rule wins (keep the short form as the model, add the fuller one to `accept`). Tell the reviewers this rule in their prompts. If the changes are large, send the changed parts back to the Vietnamese reviewer. Then rerun `make_audio.py` and `check_lessons.py`.

## 6. Test

```sh
node --test
/Library/Frameworks/Python.framework/Versions/3.13/bin/python3 scripts/check_site.py
```

All five devices must pass (iPhone 15, iPhone SE, iPad Pro portrait in dark mode and landscape, desktop Safari). Look at the new lesson's screenshots in `.checks/` (the opening with its cover, a story beat, a word card with its fact, a real-life question, the tone keys, results with the stamp) for overflow, clipped text, unreadable colours or a picture that does not read. If art or styles changed, also run `scripts/style_shots.py` and look at the sheets in `docs/styles/`.

## 7. Log, update the curriculum, publish

1. Add an entry at the top of `docs/LESSON_LOG.md`: date, lesson, the data used (sessions, meaning and spelling accuracy, weak words, confusions, story and real-life signals, feedback quotes, questions asked), and each decision with its reason, including review changes.
2. Update `learner/curriculum.json`: mark the unit `active` with its lesson id, mark the previous one `done`, add notes, reorder upcoming units if the data suggests it, and set `updated`.
3. Commit and push:

```sh
git add -A web docs learner scripts .claude/skills
git commit -m "Add lesson NN: <title>"
git push
python3 scripts/ingest.py --close
```

`--close` closes the saved result issues with a comment. Wait for the deploy (`gh run list -R eman2XR/vietwars --limit 1`) and confirm it succeeded. Then notify the learner's devices: `node scripts/push.mjs send --title "Issue NN is ready" --body "<the issue title>: <a few words of the dek>" --url "#/lesson/lesson-NN" --tag issue`.

4. Tell the user in a few lines: the issue is live, its story, the words it covers, and why (the data behind the choices).

## Adjusting an issue the learner could not finish

When `scripts/status.py --decide` says `adjust-lesson`, the learner has closed the newest issue midway at least twice. Read the unfinished results in `learner/results/` (marked `partial`, with `progress.step` and the answers so far) to see where they stopped and what they missed. Then make the issue easier rather than adding a new one: move the hardest or least useful words to a later unit in `learner/curriculum.json`, shorten the combos, simplify hooks that did not work, or move likely-known words to the warm-up. Keep the article. Run the same checks and the Vietnamese accuracy review, log the change in `docs/LESSON_LOG.md` with the data, and publish. The learner's saved place still works: steps for words that no longer exist are skipped.
