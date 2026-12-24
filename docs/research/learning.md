# How to make the game teach

Design guidance for any interface on the shared engine. Researched 2026-12-24. Case: an adult English speaker learning Dutch from podcast subtitles.

Evidence labels:

- **Strong**: meta-analysis, or several consistent experiments.
- **Moderate**: a few good experiments, or a meta-analysis with a gap for our case.
- **Contested**: good studies disagree.
- **Inference**: our own reasoning or measurement, not a tested claim.

Sources marked (abs) were read as abstracts only; the full text was closed.

## 1. Design rules

1. **Every word meeting asks for an answer from memory; re-reading is not practice.** Test: apart from the first introduction and feedback, no screen shows word and meaning together before the player has tried. *Strong* [1][2][3]
2. **Recall first, then options.** Show or play the Dutch word alone for about 4 s before the choices appear; let the player skip ahead. Test: options are never on screen at the same moment as a new prompt. *Moderate* (better in 3 of 4 experiments) [4]
3. **Multiple choice is the workhorse, not the ceiling.** It is good enough for understanding speech. Each word must also pass recall without options (typed, spoken, or built) before it counts as "strong". Test: no word is strong on multiple choice alone. *Contested* on format, *inference* on the gate [1][5][6]
4. **Distractors are plausible but clearly wrong, and always followed by the right answer.** Keep the similarity band and synonym guard. For a word's first two retrievals use easier options. Test: no option is a defensible answer. *Moderate* [4][7][8]
5. **Feedback on every answer, at once, showing the right answer.** After an error, show the word, meaning and sentence, and bring the word back later in the session. Test: zero answers without feedback. *Strong* that feedback matters (g 0.73 with, 0.39 without); *moderate* that its timing hardly matters [1][8][9]
6. **Space it: within the session, then across days.** Never ask the same word twice in a row; put at least 3 other items between the first tries, 8 or more later. *Strong* [10][11]
7. **One correct recall per word per day is enough; two on the first day.** Then stop and let tomorrow do the work. Test: no word is drilled past its goal. *Moderate* [12][13][14]
8. **Reviews set the pace, not a fixed 7 new + 3 seen.** Due reviews go first and new words fill the time left (formula in section 2). Test: the due queue is empty on most days. *Strong* that reviews matter, *inference* on the formula (simulation in section 3.2)
9. **Use FSRS with target retention 0.90**, adjustable 0.85-0.95, behind the existing scheduler seam. *Moderate* [15][16][17]
10. **Do not introduce look-alikes or same-category words together** (left/right, colours, months). Group new words by scene or episode instead. Test: no two new words in a session exceed the similarity ceiling or share a direct category. *Contested*, cheap to follow [18][19][20]
11. **Choose words by payoff: how much of the episode they unlock**, not rarest first. Common words first, then words frequent in this episode. *Strong* that coverage drives understanding, *inference* on the ranking [21][22]
12. **Sound is part of every word.** Play audio at every first meeting and in at least half of all reviews; include sound-only prompts. Test: a word is not strong until recognised by ear. *Moderate* (correlational) [23]
13. **Show the meaning before testing it. Guess first only when there are clues** (cognate, compound, revealing sentence). *Contested*; blind guessing hurt recall of foreign words [24][25]
14. **A noun is always "de/het + noun"**, in text, audio and answers, from the first meeting. *Moderate* [26][27][28]
15. **Game elements must run on the act of remembering.** No unrelated trivia, animation or story during a question, no countdown on new words, no reward for speed on wrong answers. Test: remove the learning and the game stops working. *Strong* on distraction, *contested* on time pressure [29][30][31]

## 2. Recommended session loop

Default session: **about 10 minutes**, one a day. Numbers are starting values from the evidence and the simulation below, not proven optima. Put them in config.

| Step | What | Amount |
|---|---|---|
| 0. Start | One tap to the first question; the first two are words very likely known | under 5 s |
| 1. Reviews | All due words, most at risk first, mixed formats, half by ear | about 15-30 words, 8 s each |
| 2. New words | Introduced one by one *between* reviews, not as a block | 0-7, default 5 |
| 3. Second lap | New and missed words return after 3+ items, then 8+ items | until one unaided recall each, plus one more for new words; max 4 tries |
| 4. Payoff | A real clip from the episode containing today's words | 3-60 s, see below |
| 5. Stop | Clear end, one-line progress, next due time; "more" is optional | under 10 s |

**How many new words:**

```
time_left = session_seconds - 90 (payoff) - 8 * due_reviews
new_words = clamp(floor(time_left / 45), 0, 7)
if due_reviews > 45: new_words = 0
```

With a 10-minute session this gives 7 new at 20 due, 6 at 30 due, 3 at 45 due. It slows down by itself after missed days. After a long break, cap the queue at 45, most at risk first, and do not show the size of the backlog.

**First meeting of a word (about 15 s):** hear it in its podcast sentence, see the sentence with the word marked, see the English meaning, hear it again alone, then one hook: a cognate link, the compound parts, or a picture. If there are honest clues, let the player guess first.

**Ladder of question types, easiest first.** Any interface may dress these differently, but logs and scheduling must know which one was used.

1. Dutch word (text + audio) -> English, delayed options, easy distractors
2. Same, hard distractors
3. Audio only -> English
4. Gap in the podcast sentence -> pick or type the Dutch word
5. English -> Dutch, typed or spoken, with de/het
6. Unseen clip or new sentence: what did it mean?

Move up one step after a success on a later day; step down after a miss. A word is **strong** after passing step 3 and one of 4 or 5 on separate days.

**Payoff clips:** pick only clips where about 90% or more of the running words are known. Play without text first, then with Dutch captions, English last and only on request.

**Micro session (2 minutes):** 10 due words, no new words, one short clip. It counts as a full day.

**Grading for the scheduler** (*inference*): wrong or "don't know" = Again; correct = Good. Do not ask players to rate their own memory. A correct 4-option answer can be a 25% lucky guess, so give an honest "don't know" button and do not let multiple choice alone push an interval past 21 days.

### What changes from the current loop

| Now | Change | Why |
|---|---|---|
| 7 new + 3 seen, fixed | Due reviews first, new words fill the rest | 7 new a day creates about 25 reviews a day after a month; 3 slots cannot carry that |
| Options shown with the word | Options after about 4 s | Turns recognition into recall |
| Always the 10 hardest distractors | Easy first, harder as the word grows | Early errors without support teach little |
| SM-2, 1 day then 6 days | FSRS at 0.90 | Adapts to the player and gives a predicted recall per word |
| Rarest words first | Most useful words first | Rarest first suits a fluent reader, not a beginner |
| Exact surface forms | Schedule the lemma, show the form heard | About 27% fewer items for 90% coverage; see 3.3 |
| One question type | The ladder above | A word known by eye may not be known by ear |
| Session ends after the quiz | Ends with a real clip | Shows the purpose: understanding the podcast |

Keep: gloss-to-gloss similarity, the synonym guard, showing context, the append-only review log (add question type, sound on/off, time to answer).

## 3. Evidence

### 3.1 Retrieval, question format, feedback

- **Testing beats restudy.** Rowland's meta-analysis [1]: larger after a day or more (g 0.69) than within a day (0.41). 222 classroom studies: g 0.50 [2]. In Swahili word learning, continued testing after the first success gave a large gain and continued study none [3].
- **Recall versus recognition is contested.** Rowland: first test by cued recall g 0.61, by recognition 0.29 (only 19 effects). Another large meta-analysis found the reverse, with multiple choice stronger than short answer (reported in [32]). For foreign words directly, Nakata [5] found recall better for *producing the spelling* and recognition preferable when spelling is not needed. An experiment on new word meanings also found a larger boost from multiple choice [6]. Reading: for understanding a podcast, good multiple choice is enough; for speaking and writing, it is not.
- **Low success without feedback is wasted.** At 50% or lower first-test success and no feedback the testing effect was g 0.03; with feedback, 0.73 [1].
- **Delayed options** improved retention days later in 3 of 4 experiments. Hard-to-guess options generally helped too [4].
- **Plausible wrong options** also strengthen memory for the content of those options, and were not chosen more often later as wrong answers [7]. That was with texts the learners had already studied, so it argues for using *already met* words as some distractors (*inference*).
- **Learning the wrong option is a real risk without feedback**; both immediate and delayed feedback cut it [8]. For L2 words, immediate and delayed feedback did about equally well [9]. Immediate is simpler and more satisfying, so use it.
- **Typing is not magic.** Silent versus spoken or typed recall differs little [33]. Its value is proof that recall happened, and spelling practice.
- **Self-rating can backfire.** In one set of experiments the retrieval benefit vanished when learners had to rate their memory on every trial [34]. One paper; a cheap reason to avoid it.

### 3.2 Scheduling and load

- **Spacing** has a medium-to-large effect in L2 learning (48 experiments). Longer gaps win on delayed tests; expanding and equal gaps are statistically equal [10]. A separate meta-analysis agrees: spaced versus massed retrieval g 0.74, expanding versus uniform g 0.03 [11]. So the exact interval curve matters less than doing the reviews.
- **Relearning across days beats overlearning today.** The advantage of a higher first-day goal disappeared after later relearning sessions [12]. Within one session, 5-7 retrievals beat 1-3 in total, but one retrieval gave the most per minute [13]. In a course study, relearned concepts were recalled above 60% after 24 days versus under 20% with the students' own study [14].
- **FSRS versus SM-2.** The public benchmark (about 350 million reviews, 9,999 users) ranks recent FSRS versions well above older ones on log loss: 0.346 for FSRS-6, 0.362 for FSRS-7 with default settings [15]. Two warnings. The current table no longer lists SM-2, so the widely quoted "FSRS beats SM-2 for 97-99% of users" could not be confirmed there. And a simple moving average scores 0.337. It measures *prediction*, not learning: no controlled trial was found showing that FSRS users remember more. The practical gain is a retention dial and a predicted recall per word, which games can use.
- **Target retention.** Anki's manual defaults to 0.90 and warns that load climbs fast above it [16]. A study of Japanese-English pairs that counted time cost found high success rates best: simulated optimum 0.94, and 0.86 and 0.94 both beat conventional scheduling in the experiment [17]. That contradicts the folk idea that practice should feel very hard.
- **Load simulation** (*inference*; FSRS default settings, 90 days, 70% first-day success, average of 3 runs, no missed days):

| New per day | Reviews/day, day 30 | Reviews/day, day 90 | Remembered at day 90 |
|---|---|---|---|
| 5 | 19 | 29 | 427 of 450 |
| 7 | 25 | 41 | 598 of 630 |
| 10 | 35 | 55 | 854 of 900 |
| 15 | 53 | 84 | 1281 of 1350 |
| 20 | 72 | 111 | 1708 of 1800 |

  At 7 new a day, target 0.95 costs 62 reviews a day at day 90 instead of 41, and 0.80 costs 23. The tested limit on new words per day is the review load, not a memory ceiling; no study was found that fixes a best number.
- **Interleaving** is not a free win here: across studies it helps for similar visual categories but blocking won for word material (g -0.39, 13 effects) [35]. Mix reviews for spacing's sake, not because mixing itself teaches.
- **Related words together.** Early work found interference from semantic sets and help from thematic ones (frog, pond, croak) [18]. A better controlled study found no difference in scores but more mix-up errors for related words [19]. A video study found unrelated words better recalled [20]. Practical answer: separate them at introduction, contrast them once both are known.

### 3.3 Which words

- **Coverage target.** L2 listeners managed simple stories at 90% known words, more reliably at 95%, which in English means about 2,000-3,000 word families [21]. These were short, informal stories; a fast multi-speaker podcast is harder, so treat 90% as a floor.
- **Dutch frequency list** (measured with `wordfreq`, exact forms, written and spoken mixed):

| Most common forms known | 100 | 500 | 1,000 | 2,000 | 3,000 | 5,000 | 10,000 |
|---|---|---|---|---|---|---|---|
| Share of general Dutch text | 53% | 69% | 75% | 81% | 84% | 88% | 92% |

  Forms, not families: *loop, loopt, liep* count separately, so these look lower than published figures for word families.
- **Four real episodes** (measured from automatic subtitles, 71-77 minutes, 15,600-17,400 words, 211-228 words a minute, 2,300-2,500 different forms; caption errors and names included):
  - The general top 1,000 forms cover 78-80%, the top 2,000 82-84%, the top 3,000 84-86%.
  - Knowing the general top 2,000, another **84-125 forms** chosen from the episode reach 90%. Reaching 95% takes 516-707 in total. The first hundred episode words are a bargain, the rest is not.
  - Starting from zero with the episode's own most frequent words, 90% takes 838-921 forms or 592-670 lemmas.
  - About 55-60% of forms occur once in an episode. Teach these last or just gloss them.
  - The top 1,000 forms of one episode cover 83-84% of the others, so nothing is wasted.
  - About 3-4.5% of the words are English-looking terms beyond the top 2,000 (pc, games, console). Mark them known from the start.
- **Do not wait for a whole episode.** In two of these episodes, treating English terms and fillers as known (*inference*, approximate lemmas):

| Lemmas learned | 3 s lines fully known | 12 s clips at 90% | 60 s clips at 90% |
|---|---|---|---|
| 50 | 11-13 | 0 | 0 |
| 100 | 51-63 | 5-9 | 0 |
| 200 | 173-188 | 54-60 | 3 |
| 300 | 272-302 | 121-135 | 20-22 |
| 450 | 416-455 | 224-228 | 51 |

  Let clips grow with the player: single lines in week 1, 12-second clips from about 200 words, full minutes from about 300. "Clips you can now follow" is an honest progress measure.
- **Teaching words before watching works.** Classes pre-taught target words learned more from 24 TV episodes [22].
- **Cognates** are learned faster and forgotten less [36]. Introduce them early for quick wins, but test by ear: spelling looks alike more often than sound does (*inference*).
- **False friends** (*slim* = smart, *eventueel* = possibly): in young learners, mixing them with cognates slowed recognition of both [37]. No trial of the best teaching method was found. *Inference*: use the English look-alike as an offered wrong option, then explain it once.
- **De/het.** About 75% de, 25% het, with few visible rules [28]. English speakers could assign gender to nouns (above 80% on average across groups) yet were at chance when it had to steer another word [27]. Adults in an artificial language learned gender better when they first met nouns with their article [26]. Producing beat only understanding for L2 German gender [38]. So: article in every audio and every typed answer, and a phrase such as *het mooie huis, een mooi huis*. Colour-coding is common advice; no good test was found. Accept a right noun with a wrong article as "meaning known, article missed" and log the two apart.
- **Separable verbs** (*opbellen: ik bel je op*): no solid learning study was found. *Inference*: one item under the infinitive, join the split parts at extraction (the parser marks verb particles), show one split and one unsplit sentence. Otherwise *bel* and *op* are taught with wrong meanings.
- **Compounds** (*thuisbatterij*): *inference*: if the parts are known, do not teach the compound; let the player work it out. This is the best place for guessing first.
- **Surface form or lemma.** The current decision (002) schedules every form. For 90% of an episode that means 921 items instead of 670 (episode 2). Suggested: schedule the lemma, rotate the forms heard, and keep irregular forms (*was, liep*) as own items.

### 3.4 Context, sound and making things

- **Sentences help understanding, retrieval helps keeping.** Words practised in a sentence that did *not* give the meaning away were retained better than in a revealing one [39]. In real story reading that advantage vanished or reversed [40]. So hide the giveaway when testing, show the rich sentence when introducing and in feedback.
- **Hearing words.** Knowledge of spoken vocabulary related more strongly to L2 listening (r 0.71, 51% of variance) than written vocabulary did [23]. Correlation, not proof.
- **Several voices** beat one voice for new Spanish words in 2 of 3 experiments [41]. Podcast clips with different speakers give this for free; one synthetic voice does not.
- **Captions.** Same-language captions gave the largest vocabulary effect of all caption types [42]. Dutch viewers of accented English adapted to the accent with English subtitles and got worse with Dutch ones [43]. So for our case: Dutch captions, not English.
- **Listening alone is slow.** Learners pick up about 15% of target words from listening and 7% from viewing [44]; deliberate activities give about 60% at once and 39% later for meaning, 25% for form [45]. Clips are for motivation, speed and consolidation; the game does the teaching.
- **Pictures** beat translations only when overconfidence was prevented, for example by testing [46]. Use for concrete words, never as the only cue.
- **Keyword mnemonics** plus retrieval beat keyword alone at one week in two experiments [47]. Offer as an optional hook, best for words the player keeps missing.
- **Guessing before learning is contested.** Potts and Shanks: a wrong typed guess plus feedback beat reading and beat wrong *choosing* [25]; a review is positive in general [48]. For foreign words, Seabrooke and colleagues found guessing helped recognition but *lowered* recall of the meaning from the foreign word, in three experiments [24]. Hence rule 13.

### 3.5 What popular apps get wrong, and whether games hurt

- **Duolingo research is thin**: mostly about design, few strong outcome studies [49]. An independent study of nine learners of Turkish found gains that rose with time spent, plus frustration with the material [50]. "Tapping does not teach" is too strong: no controlled trial of its word-bank tapping was found. The fair criticism (*inference*) is: visible options let players match instead of recall, easy items reward activity over memory, and sentences are detached from anything the learner wants to understand.
- **Gamification helps a little on average**: learning g 0.49, motivation 0.36, behaviour 0.25, the last two less stable. Story and competition combined with cooperation helped behaviour [51]. Its effect dropped after about 4 weeks and partly recovered later in a 14-week study [52]. Plan for fresh content, not just points.
- **Seductive details hurt**: interesting but irrelevant additions lower learning across 58 studies [29]. Decoration between questions is fine; during a question it must carry meaning.
- **Time pressure**: in arithmetic practice it raised stress, and its effect depended on spacing; forgetting was similar with and without a timer [30]. Allow speed play only for words already strong, as an optional mode; there it may train the speed that listening needs (*inference*).
- **Streaks** raised use and maths scores in a trial with 60,000 pupils [31]. Children, not adults, and a broken streak may discourage. Use forgiving ones: "5 of the last 7 days", never reset to zero.

### 3.6 Players with ADHD

General guidance for a group of players; the evidence is thinner than for the rest.

- **Retrieval practice works equally well** with and without ADHD for word pairs [53]. Unmedicated participants learned less at first encoding and used fewer deep strategies. So the *introduction* should supply the hook instead of leaving it to the player.
- **Now beats later.** People with ADHD prefer small immediate rewards more than others do (small-to-medium effect) [54]. Give feedback and visible progress on every answer, not only at the end or next week.
- **Starting**: if-then plans ("after coffee, one round") help children reach goals (g 0.31, in some analyses more with ADHD) [55]. Adult ADHD trials were not found. Offer one optional line at setup.
- *Inference*: one tap to play, no menu or choice before the first question; one thing on screen; visible, short end point; stop and resume anywhere without loss; vary format every 3-5 minutes; no guilt messages, no visible backlog; 2-minute session always available; sound and motion can be turned down.

## 4. Check it on real play

The review log can answer what the literature cannot. Compare next-day recall *without options*: delayed versus instant options; easy versus hard first distractors; sound-first versus text-first. Watch four numbers: unaided recall on due words (target 85-92%), due words left at the end of the day (target 0), days played in the last 7, clips followed at 90%.

## 5. Sources

1. [Rowland 2014, testing vs restudy](https://doi.org/10.1037/a0037559)
2. [Yang 2021, classroom quizzing](https://doi.org/10.1037/bul0000309) (abs)
3. [Karpicke & Roediger 2008](https://doi.org/10.1126/science.1152408) (abs)
4. [Delayed display of options, 2023](https://doi.org/10.1037/edu0000810) (abs)
5. [Nakata 2016, retrieval formats](https://doi.org/10.1515/iral-2015-0022) (abs)
6. [Word meanings from stories, 2021](https://doi.org/10.7717/peerj.11693) (abs)
7. [Little & Bjork 2015](https://doi.org/10.3758/s13421-014-0452-8)
8. [Butler & Roediger 2008](https://doi.org/10.3758/mc.36.3.604) (abs)
9. [Nakata 2015, feedback timing](https://doi.org/10.1177/1362168814541721) (abs)
10. [Kim & Webb 2022, spacing in L2](https://doi.org/10.1111/lang.12479) (abs)
11. [Latimier 2021](https://doi.org/10.1007/s10648-020-09572-8) (abs, via search)
12. [Relearning override, 2016](https://doi.org/10.3758/s13421-016-0606-y) (abs)
13. [Nakata 2017, repeated retrieval](https://doi.org/10.1017/s0272263116000280) (abs)
14. [Dunlosky et al., successive relearning chapter](https://www.unh.edu/teaching-learning-resource-hub/sites/default/files/media/2023-06/itow-successive-relearning-dunlosky-greve-badali-wissman-rawson.pdf)
15. [SRS benchmark](https://github.com/open-spaced-repetition/srs-benchmark)
16. [Anki manual, deck options](https://docs.ankiweb.net/deck-options.html)
17. [Eglington & Pavlik 2020](https://doi.org/10.1038/s41539-020-00074-4)
18. [Tinkham 1997](https://doi.org/10.1191/026765897672376469) (abs)
19. [Nakata & Suzuki 2019](https://doi.org/10.1017/s0272263118000219) (abs)
20. [Clustering in video, 2022](https://doi.org/10.3389/fpsyg.2022.997951) (abs)
21. [van Zeeland & Schmitt 2013](https://doi.org/10.1093/applin/ams074) (abs)
22. [Extensive viewing with pre-teaching, 2019](https://doi.org/10.1080/09571736.2019.1616806) (abs)
23. [Cheng & Matthews 2018](https://doi.org/10.1177/0265532216676851) (abs)
24. [Seabrooke et al. 2021, "You won't guess that"](https://doi.org/10.3758/s13421-021-01254-2) (abs)
25. [Potts & Shanks 2014](https://doi.org/10.1037/a0033194)
26. [Arnon & Ramscar 2012](https://doi.org/10.1016/j.cognition.2011.10.009) (abs)
27. [Dutch gender in L2, 2006](https://doi.org/10.1191/0267658306sr259oa) (abs)
28. [Loerts, Groningen thesis summary](https://www.rug.nl/news/2012/12/41_loerts)
29. [Seductive details, 2020](https://doi.org/10.1007/s10648-020-09522-4) (read via the [press release](https://news.wsu.edu/press-release/2020/03/19/seductive-details-inhibit-learning/))
30. [Time pressure and spacing, 2023](https://doi.org/10.5964/jnc.7721) (abs)
31. [Streaks trial, 2024](https://doi.org/10.18235/0012912) (abs)
32. [Lecture testing study summarising Adesope 2017](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC6288371/)
33. [Covert vs overt retrieval, 2017](https://doi.org/10.3389/fpsyg.2017.01018) (abs)
34. [Can restudying trump retrieval? 2023](https://doi.org/10.1007/s10648-023-09809-2) (abs)
35. [Brunmair & Richter 2019](https://pubmed.ncbi.nlm.nih.gov/31556629/)
36. [de Groot & Keijzer 2000](https://doi.org/10.1111/0023-8333.00110) (abs)
37. [Cognates and false friends, 2011](https://doi.org/10.1016/j.jecp.2011.03.012) (abs)
38. [Production training for German gender, 2021](https://doi.org/10.1017/s014271642100014x) (abs)
39. [van den Broek 2018](https://doi.org/10.1111/lang.12285) (abs)
40. [van den Broek 2022](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC9285746/)
41. [Barcroft & Sommers 2005](https://doi.org/10.1017/s0272263105050175) (abs)
42. [Captioned video meta-analysis, 2022](https://doi.org/10.3390/systems10050133) (abs)
43. [Mitterer & McQueen 2009](https://doi.org/10.1371/journal.pone.0007785) (abs)
44. [Webb et al. 2023, incidental learning](https://doi.org/10.1017/s0261444822000507) (abs)
45. [Webb et al. 2020, intentional learning](https://doi.org/10.1111/modl.12671) (abs)
46. [Carpenter & Olson 2012](https://doi.org/10.1037/a0024828) (abs)
47. [Keyword plus retrieval, 2019](https://doi.org/10.3758/s13421-019-00936-2) (abs)
48. [Pretesting review, 2023](https://doi.org/10.1007/s10648-023-09814-5) (abs)
49. [Duolingo review, 2021](https://doi.org/10.1080/09588221.2021.1933540) (abs)
50. [Loewen 2019](https://doi.org/10.1017/s0958344019000065) (abs)
51. [Sailer & Homner 2020](https://doi.org/10.1007/s10648-019-09498-w) (abs)
52. [Gamification novelty effect, 2022](https://doi.org/10.1186/s41239-021-00314-6) (abs)
53. [Minear 2023](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC10397724/)
54. [ADHD and delayed rewards, 2021](https://doi.org/10.1177/1087054718772138) (abs)
55. [If-then plans in children](https://doi.org/10.1111/bjop.70065) (abs)
