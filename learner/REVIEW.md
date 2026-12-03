# Progress review, 2026-12-02

## Where things stand

- 36 sessions in 14 days: 21 issues, 13 reviews and 2 unfinished attempts. The learner plays every day.
- 121 words met plus 10 on the known list. Against the learner's own lists: 104 of the core 300, 69 of the top 300, and 63 of the 300 beginner sentences can now be said (31 at the last review). The 64 most frequent syllables now taught or known cover 41% of their uses in spoken Vietnamese.
- Issues 17 to 21, first try: 85%, 81%, 75%, 83%, 65%. Fun was Good, OK, OK, Good, Good; the story was Interesting, OK, OK, Interesting, Interesting. Reading time was up in issue 20 (35 s) and back to 15 s in 21.
- Real life 21 of 24 and say questions 13 of 14 over these five issues, and the dialogue check 5 of 5. Rush hour slipped in issue 21 (6 of 8).
- Reviews, first try: 87%, 83%, 79%, 83%, 78%. The last one had 45 words and took 14 minutes; it used to be about 23 words in 6 minutes.

## What is working / what is not

- Working:
  - Functional first.
  - A new format in each issue: Two endings, Picture rush and Question fire were all rated Good or Interesting.
  - The clinic (issue 20: 83%, Good, Interesting).
  - Stories from all of Vietnam, which the learner asked for.
  - Word tiles for say questions.
- Not working:
  - **Too much at once:** issue 21 taught four question words (sao, ai, nào, ở). They were mixed up with each other and with đang, đâu and nói (Cái nào? taken for Where?, Ai đấy? for Where?, Không sao for Why?). Accuracy fell to 65% and the issue took 9.9 active minutes. The ladder was also skipped: issue 20 had two words and issue 21 jumped to four abstract ones.
  - **Long reviews:** a 45-word review is too long (the learner's note).
  - **Hesitation was ignored:** scheduling did not use answer time, replays or hints. They were recorded, but only whether the answer was right counted.
  - **Typing:** 60% of typed answers have no tone marks at all, and the on-screen tone keys were used in 22 of 370. Most typing misses are keyboard misses: sắc left out 63 times, huyền 45, ô typed as o 40, đ as d 26, ơ as o 24. The real spelling errors are few and have a pattern: g typed as c (gà as ca), -n typed as -nh (cần as canh), uôi typed as oi, iêu as iu, ao as au. Seven words have never had their letters right: biết, cần, nóng, rưỡi, thích, trăm and điện thoại.
  - **Sound-alike pairs:** sao is heard as sáu (six), and ai and ở were picked as their contrast words in Spell it (ái, ợ).

## Changes made

- **Review rounds of 15**, weakest and most overdue first (`reviewRound` in web/js/srs.js). The home page says how many words are due and that they go in rounds, so finishing a round with more left reads as expected, not as a bug. This answers "Too many words to go through in one go".
- **Hesitation slows a word down:** a right answer with a hint, a revealed answer, two or more replays, or a median answer over 8 s no longer moves the word as far (`hesitant`, applied in web/js/deck.js on every device and in scripts/reviews.mjs). This answers "are you tracking ... how long I spend on a word, how many times I press to hear it again, hints".
- **Tone pick after typing:** when the letters are right and only the marks are missing, the learner taps the written form among three, so tone knowledge is tested without the keyboard. It is recorded as a `marks` event and shown in SUMMARY.md.
- **scripts/typing_patterns.py**, also added to learner/SUMMARY.md: tones and vowel marks left out, sounds spelled as other sounds, wrong forms picked in Spell it, and words whose letters were never right. Planning reads it, which answers "look more deeply at how I'm typing ... cater the lessons to those".
- **New `remember` cues** for 15 struggling words, aimed at the patterns above: gà (never c), cần (n, not nh), nào (ao), ở (ơ with the hook; ợ is a burp), sao against sáu, nghìn, nữa, ba, quả, chuối, cháu, được, điện thoại, giờ and thích. The Vietnamese reviewer checked them and fixed two.
- **New rule in docs/PEDAGOGY.md:** no more than two abstract words of the same job in one issue, and a clinic does not reset the ladder. The next issue teaches three words, at most two of them abstract, and brings ai, nào and ở back in context.

## Suggestions for the learner

- Do one review round of 15 when the home page shows words due, and another later in the day if there are more. A round takes about five minutes.
- When you type and can't add the marks, just type the letters: you'll get to tap the written form next, and that counts as knowing the tones.
- If your phone has a Vietnamese keyboard (Telex), try it for a few answers: typing *aw* gives ă, *oo* gives ô, and *s*, *f*, *r*, *x*, *j* give the tones.
