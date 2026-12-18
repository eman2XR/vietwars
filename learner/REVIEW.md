# Progress review, 2026-12-18

Current assessment and next-lesson plan: [Review of all 51 sessions](REVIEW-2026-12-18.md). This supersedes the older assessment below; the next lesson remains review-only, with nghe/người, muộn in context and đến–muộn order as priorities.

## Previous review, 2026-12-09 (historical)

## Where things stand

- 46 sessions in 19 days: 30 issues, 14 separate reviews (none since 2026-12-03) and 2 unfinished attempts. One issue a day since the last review: issues 26 to 30 in four days.
- 151 words met, 10 of them on the known list; 113 of the other 141 hold up by meaning (0.8 or more; 102 of 133 on 2026-12-05). Average meaning strength 0.89. Against the learner's lists: 126 of the core 300 (113), 89 of the top 300. The learner can say 94 of the 300 beginner sentences (88).
- Issues 26 to 30, first try: 84%, 71%, 71%, 83%, 83%. Fun: Boring, not rated, Boring, Fun, not rated. Story: Interesting, not rated, OK, Loved it, Interesting, but read for only 3 to 14 s (11 to 31 s before). Active time 11.2, 5.8, 6.0, 7.8 and 8.2 minutes.
- Real life since issue 26: questions 15 of 20, lines to say 9 of 13, the dialogue check 4 of 5, rush hour 38 of 51.
- **Retention is the gap.** 88 of 141 words are due for review. Issues bring up to 12 due words, but fitting an issue to six and a half minutes kept only three of them (issue 30 asked cân, dậy and giá and dropped nine). This matches the learner's note after issue 29: "I feel like I am starting to forget."

## What is working / what is not

- Working:
  - Games: fun went from Boring (issues 26 and 28) to Fun (issue 29, Map walk), and the learner asked for more. Pairs (issue 30) got 10 of 12 on first try.
  - Short, single-clause lines: say went from 0 of 2 (issue 28) to 2 of 2 (issue 29).
  - Story words tied to the beats: rated Interesting or Loved it.
- Not working:
  - **Due words pile up** (above).
  - **muộn and nấu** were taken for each other in Pairs; meaning is 0.33 and 0.50. dừng and nào were right in Pairs this time but are still weak (0.50).
  - **Spelling still trails meaning:** only 40 of 141 words reach spelling strength 0.6. Of 466 typed first tries, 67 were perfect and 158 had no vowel marks. The tone keys were used for 23 of 454 answers. Repeat slips: cam typed as canh, bạn as bat, bao nhiêu as bao nhiu, nhăm as ngham, ông as om, hơn as han.
  - **Word order in short phrases:** Chỉ xem thôi. came out as "xem chỉ", and the dialogue check picked it at the wrong moment.
  - **A scoring bug in resumed issues:** issue 30 was paused for 80 minutes and resumed. On resume the app rebuilt the due words from the deck, which had moved on, so ngồi, to and xe were scored as misses without being asked, and they were preselected as hardest words. cân, dậy and giá, which were asked, were left out of the result.

## Changes made

- **Due words beyond three now come back in Pairs** (web/js/lesson.js `fitToTime`, docs/PEDAGOGY.md). Due words are still trimmed first, but instead of being dropped they go into Pairs rounds of four. The first round, with the weakest words, always stays (about 30 s more). Each issue now carries seven due words instead of three, inside the game the learner asked for. The Words coming back screen says how many are heard and how many are matched. Unit test added.
- **Resumed issues keep their due words** (web/js/main.js, lesson.js): the saved place now stores the issue's word list. Scoring and the hardest-word chips read the steps actually played, and only words that were answered are preselected. ingest.py, like the deck, skips words with no answers, so ngồi, to and xe lost their false misses.
- **New `remember` cues for 17 words missed in two or more sessions**, each aimed at the learner's own slip: cam, nhăm, bao nhiêu, bạn, phải, lấy, ông, hơn, canh, đũa, tư, to, sáu, năm, mươi, lạnh, hết. The cues for muộn and nấu now also tell them apart from each other. A Vietnamese reviewer checked them and fixed one (phải).
- Curriculum: clinic 4 marked done. Next is the weather unit, as planned. The load ladder, Functional first and a clinic every fifth issue are unchanged.

## Suggestions for the learner

- In Pairs, tap each word to hear it before you match it. muộn drops heavily (late); nấu jumps up like a pot lid (to cook).
- Try the tone keys under the answer box for a few answers per issue. Most typed answers lose their marks, and the marks are what tell năm from nằm, or sáu from sau.
- If you stop mid-issue, Continue now picks up exactly where you were.
