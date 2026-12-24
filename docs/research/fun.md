# Fun: design guidance for the playable prototypes

Researched 2026-12-24. Companion to `learning.md`; where the two disagree on what is tested or when it returns,
`learning.md` wins. This file decides how it feels.

Labels: **[E]** controlled study or meta-analysis. **[P]** practitioner wisdom: a designer's account, no controlled
test. **[J]** judgment made for this project, untested. "(abstract)" means only the abstract was opened, not the full
paper.

## 1. Design rules

1. **Knowing the word is the move.** Test every prototype with two imaginary players: someone with great reflexes and
   no Dutch should score at chance; a Dutch speaker with clumsy hands should do well. If either fails, it is a quiz
   bolted on, or a reflex game with word stickers. [E for the principle: Habgood & Ainsworth; J for the test]
2. **One verb, understood in ten seconds.** One input, one sentence of instruction. Borrow a form people already know
   (radio dial, stamp, playing cards) so no rules need explaining. [P: Threes, Balatro, WarioWare]
3. **Easy to operate, interesting to decide.** All difficulty sits in the Dutch, none in the controls. Start by aiming
   for roughly 80-85% correct and tune from logs. [E that easier keeps people playing and that this can slow learning;
   J for the number]
4. **Let the player choose the harder path.** Assigned difficulty puts people off; chosen difficulty attracts. Offer
   "safe" and "risky" versions of the same turn with the odds shown first. [E: Lomas]
5. **Leave the outcome open until the last moment, then resolve it fast.** Close finishes, one more card to turn, a
   voice coming through the static. Curiosity was the strongest predictor of enjoyment and the only one of playtime in
   the best juice experiment. [E: Kao 2024]
6. **Failure is the player's own, readable, cheap and informative.** Show what the wrong word would have meant,
   ideally as a visible consequence, and restart in under a second. Never replay finished content. [E, small study:
   Juul; J for the numbers]
7. **Feedback depends on being right.** Correct, nearly correct and wrong must look and sound different. Never fire
   the big effects just for pressing. [E: Kao 2024]
8. **Juice to "high", never "extreme".** No effect may cover the word, delay the next input or play over the Dutch
   audio. [E: Kao 2020 for the limit; J for the specifics]
9. **Time gives a bonus, it does not execute.** Very short time limits were the most off-putting factor tested. Speed
   may add points; slowness must not end a run, except in a mode the player picked. [E: Lomas 2013]
10. **Separate acting from encoding.** In busy games, freeze or calm the world for 1-2 seconds after each answer and
    show word, sound and source sentence. Players of a music game remembered fewer words than people who just watched.
    [E: deHaan 2010; J for the pause]
11. **Forgive the hands, never the word.** Buffer inputs, widen hit areas, accept a slightly late tap. Do not accept a
    wrong meaning. [P: Celeste]
12. **Vary the situation, not the rules.** New sentences, combinations and modifiers each run; the verb stays.
    Moderate novelty beat both little and much. [E: Lomas 2017; J for the application]
13. **Sessions end well.** A run lasts 2-5 minutes and stops at a natural end with something to look at. No endless
    feed. [P: Wordle; J for the length]
14. **Progress is evidence of Dutch, not currency.** Show words now understood and podcast sentences now readable. No
    coins, daily chests, leaderboards or streak that can be lost. [E on tangible rewards and leaderboards; J for the
    replacement]
15. **Don't judge fun on day one.** Two weeks is the minimum; expect a dip after about four. Log voluntary minutes and
    returns per prototype, next to delayed recall. [E: Rodrigues 2022; J for the metric]

**The conflict to manage:** the most engaging settings can teach slowest (Lomas 2013, a large randomised experiment).
Playtime alone must never pick the winning prototype. Compare *words remembered a week later per minute played*, and
voluntary minutes. [J]

## 2. Game feel: numbers to build with

| Item | Value | Basis |
|---|---|---|
| Input to first visible/audible response | under 100 ms, aim for the next frame or two | [P] Nielsen's 0.1 s limit for "instant"; [E] in a shooter, 100 ms less local latency from a 125 ms total gave +6% accuracy and +1.6 of 5 in experienced quality |
| Small confirmation (button, tile) | about 100 ms | [P] NN/g |
| Larger movement (card flies, panel opens) | 200-300 ms; leaving faster than entering | [P] NN/g |
| Longest animation that blocks input | 400 ms; 500 ms already drags | [P] NN/g. Better: never block, let a tap skip it [J] |
| Hit stop on a correct "big" hit | 40-80 ms | [J] The technique is documented in the game feel survey; this figure is a starting guess |
| Screen shake | 2-6 px, decays in 150-250 ms, only on rare events | [J] |
| Input buffer / late grace | 80-150 ms either side of a beat or gate | [J]; the idea is [P] (Celeste) |
| Chained scoring (cards count up) | 80-150 ms per step, pitch rising, speeding up, skippable | [J] from Balatro-type scoring |
| Reveal after answering | word + audio at once, sentence within 300 ms, stays until tapped | [J] |
| Flashing | never more than 3 flashes in any second | WCAG 2.2, 2.3.1 |

**Juice in priority order [J]:** (1) sound on every action, (2) squash and overshoot on the thing touched, (3)
distinct right / near / wrong signatures, (4) particles coming from the word itself, (5) hit stop, (6) camera
movement. Stop as soon as the next item makes the Dutch harder to read.

**Sound**
- The Dutch voice is the most important sound. Lower everything else by about 10 dB while it speaks. [J]
- Schedule musical events on the Web Audio clock, not with `setTimeout`. [P: web.dev]
- Build the music from the player's actions: in *Tetris Effect* the team cut up the sounds and synced them to each
  action (Mizuguchi interview). [P]
- Browser speech (`speechSynthesis`) has uneven Dutch voices and, as far as we know, cannot be routed through Web
  Audio for filtering, panning or exact timing. Any idea that bends or times the voice needs **pre-generated audio
  files**. Check this first. [J, not verified here]
- Phones need a tap before sound can start: make that tap part of the opening. [J]

**When juice stops helping.** Kao 2020 (N = 3,018) compared none, medium, high and extreme versions of one action RPG:
both none *and* extreme reduced playtime, experience, motivation and performance (abstract). Kao 2024 (n = 1,699,
preregistered) found that amplified feedback which did *not* depend on success lowered the sense of competence, while
success-dependent feedback raised competence and curiosity. Working reading: juice helps when it makes the result of a
choice clearer. [E + J]

**Accessibility:** a reduced-motion setting removes shake and hit stop, not information; never code right/wrong by
colour alone; everything works with one thumb, and with a keyboard on desktop. [J]

## 3. One mechanism to take from each game

What to take is our reading [J] unless marked; linked accounts are [P].

| Game | The mechanism | What it does for a word question |
|---|---|---|
| Balatro | Chips x Mult: the same hand scores differently as your modifiers change. Poker was an "onboarding tool" ([creator](https://www.gamedeveloper.com/business/localthunk-knew-balatro-needed-to-draw-players-in-with-poker)) | A word you know becomes an ingredient in a plan, so repeating it feels like using a tool |
| Wordle | One shared puzzle a day, "three minutes of your time", a shareable shape of your attempt ([talk](https://www.gamedeveloper.com/marketing/josh-wardle-reflects-on-the-the-unconventional-road-to-wordle-s-success)) | A daily word with partial feedback; stops while you still want more |
| Tetris | Mess you made yourself stays on screen; modern versions deal all seven pieces per bag | Unanswered words pile up visibly; bag dealing keeps repetition fair and unpredictable |
| Vampire Survivors | You only move, everything else is automatic | One thumb of control leaves attention for reading |
| Slay the Spire | Pick one of three rewards, knowing what comes next. The team tracked how often each card was picked and won ([article](https://www.gamedeveloper.com/design/how-i-slay-the-spire-i-s-devs-use-data-to-balance-their-roguelike-deck-builder)) | Let players pick the next word family; log pick rate and recall to find dead content |
| Threes | One rule ("only twins can merge") took the design from 10% to 90% complete, after walls, monsters and power-ups were stripped out ([making of](https://www.pocketgamer.biz/fighting-the-monsters-the-making-of-threes)) | Word + meaning merge. If it is dull, change the rule; don't add features |
| WarioWare | One command, about 4-8 seconds ([Iwata Asks](https://iwataasks.nintendo.com/interviews/ds/diy/0/2)) | The command *is* the Dutch word |
| Papers, Please | Rules pile up on a desk of physical objects; a stamp makes judgment tactile ([interview](https://www.gamedeveloper.com/design/designing-the-bleak-genius-of-i-papers-please-i-)) | Judging whether a sentence is right becomes a job with consequences |
| Obra Dinn | Fates are confirmed only in sets of three, to deter guessing | Kills multiple-choice guessing: commit to three words before you learn anything |
| Rhythm games | The beat supplies tempo and flow; being on time feels physical | Fast retrieval of *known* words. Poor for new ones (see rule 10) |

## 4. Idea space

Fun and Learning are 1-5, all **[J]**. **S** marks the 14 selected: no two share a core verb or a visual approach.
Tests: M meaning, L listening, F form/spelling, C use in context.

| # | S | Idea | Core verb | Player feels | How the word is tested | Main risk | Fun | Learn |
|---|---|---|---|---|---|---|---|---|
| 1 | **S** | **Zender**: turn a radio dial through static and overlapping voices; stop where the word that fits the meaning is being said | tune | Eavesdropping, secrecy | L + M | Needs audio files; muddy sound frustrates | 4 | 5 |
| 2 | **S** | **Stempelkantoor**: Dutch claims slide over your desk; approve or reject under rules that pile up | stamp | Petty power, suspicion | C + M | Yes/no gives 50% guessing: make them circle the fault | 4 | 5 |
| 3 | **S** | **Woordpoker**: play hands of word cards that share a relation (field, opposite, article); jokers multiply | combine | Greedy cleverness | M + F | Engine building outshines the words | 5 | 4 |
| 4 | **S** | **Slagwerk**: a Dutch word sounds; hit the pad with its meaning on the beat | strike | Flow, swagger | L + M, speed | Attention goes to rhythm: known words only | 5 | 3 |
| 5 | **S** | **Doe!**: 4-8 second microgames whose only instruction is a Dutch command (*duw, draai, tel*) | obey | Panic, laughter | M, by doing it | Only suits words you can act out | 5 | 4 |
| 6 | **S** | **Stilstand**: explore a frozen scene; work out unknown Dutch labels from clues; confirmed in threes | deduce | Detective's "aha" | M + C, by inference | Handmade content; few words per minute | 5 | 4 |
| 7 | **S** | **Smederij**: melt two Dutch words into a real compound (*hand + schoen*); wrong alloys crack | fuse | Wonder, mad science | F + M | Needs a checked compound list | 4 | 5 |
| 8 | **S** | **Kelder**: total darkness, a world made of letters; typing the Dutch word is your only light | type | Dread, relief | F, full recall | Phone keyboards; spelling strictness | 4 | 5 |
| 9 | **S** | **Schuif**: Threes with words: slide the board; a word merges with its meaning, then its sentence | slide | Calm compulsion | M, then C | Merging by position, not by knowing | 4 | 4 |
| 10 | **S** | **Peiling**: a hidden word lies in dark terrain; drop Dutch words as soundings, height shows closeness | probe | Closing in | M, relations between words | Embedding quirks feel unfair: opposites score close | 4 | 3 |
| 11 | **S** | **Veiling**: a Dutch clock auction: the price falls while clues appear; stop it once you know the word | bid | Nerve, greed | M + confidence | Luck feeling if clues are uneven | 5 | 4 |
| 12 | **S** | **Montagetafel**: a spoken sentence has been cut to pieces; splice the tape so it makes sense | splice | Craft, repair | L + C, word order | Slow; needs good sentence splitting | 3 | 5 |
| 13 | **S** | **Appje**: a chat with characters who take your word choice literally | reply | Embarrassment, warmth | C + tone | Writing the consequences by hand | 5 | 4 |
| 14 | **S** | **Zwerm**: you are a hungry swarm; only move; eat the words that fit your current hunger | graze | Power, chaos | M, fast sorting | Reading in a crowd; dodging replaces knowing | 5 | 3 |
| 15 | | Polderrit: steer a bike through gates with the right meaning | steer | Speed, wind | M | A quiz with a road, already common | 3 | 3 |
| 16 | | Blokkentoren: pull the word that doesn't belong from a wobbling tower | pull | Held breath | M, odd one out | Physics decides, not Dutch | 4 | 3 |
| 17 | | Slinger: sling a word past others in space; meaning is gravity | launch | Elegance | M, loosely | Aim matters more than knowledge | 4 | 2 |
| 18 | | Blind: no picture at all; turn toward the voice that says it right | turn | Intimacy, vulnerability | L | Headphones and 3D audio needed | 4 | 4 |
| 19 | | Roep: say the word to call animals out of the fog | call | Delight | Pronunciation | Speech recognition patchy across browsers | 4 | 4 |
| 20 | | De/Het-fabriek: flick nouns to the right conveyor | sort | Tidy speed | F, article | Repetitive after ten minutes | 3 | 4 |
| 21 | | Bluf: three puppets define a word; bet on the liar | doubt | Mischief | M + confidence | Needs convincing false definitions | 4 | 4 |
| 22 | | Slotenmaker: feel letters click into place in a lock | pick | Focus | F + L | Spelling without meaning | 3 | 3 |
| 23 | | Hengel: shapes under the water whisper words; hook the right one | hook | Patience, a jolt | L | Close to Zender, but slower | 4 | 4 |
| 24 | | Snoeien: cut wrong word partners from a growing tree | prune | Calm care | C, collocation | Neglected gardens turn into guilt | 3 | 4 |
| 25 | | Zoekplaat: find and photograph what a Dutch sentence describes in a crowd | snap | Curiosity | C + M | Large drawing workload | 4 | 4 |
| 26 | | Schaduwspel: turn an object until its shadow is the word's meaning | rotate | Slow surprise | M, concrete nouns | Abstract words impossible | 4 | 2 |
| 27 | | Brug: lay a chain of related words to cross a canal | connect | Invention | M, relations | Disputes over what counts as related | 4 | 3 |
| 28 | | Verhoor: press a suspect whose story contains one wrongly used word | accuse | Righteousness | C + L | Same skill as Stempelkantoor | 4 | 4 |
| 29 | | Restaurateur: repaint a faded picture by following Dutch directions | paint | Tenderness | C, prepositions, colours | Slow, few words | 3 | 4 |
| 30 | | Echo: repeat growing chains of spoken words as gestures | mimic | Strain, pride | L + memory | Tests memory span, not vocabulary | 3 | 2 |

### Build notes for the 14 (all [J])

Each line: look; tempo and input; and the detail that makes or breaks it.

1. **Zender**: black room, one glowing dial, live waveform. Slow; drag or arrow keys. Voices at other frequencies say
   *near* words, so the wrong stops are lessons too.
2. **Stempelkantoor**: worn paper, ink, desk lamp. Medium; drag and slam. The stamp needs weight: short hold, thump,
   paper bounce. One new rule per round.
3. **Woordpoker**: felt table, foil cards. Turn-based; tap to select. A hand scores only if *every* word fits, and
   scoring speaks each word aloud while the numbers climb.
4. **Slagwerk**: flat geometric shapes that *are* the music. Fast; 3-4 pads. Only serves words already answered
   correctly elsewhere. New words get a slow, silent bar.
5. **Doe!**: torn paper and marker scribbles. Frantic; a different gesture each time. A wrong action gets its own joke
   (you *turned* the thing you should have *pushed*). First meeting is untimed.
6. **Stilstand**: 1-bit dithered 3D scene. No clock; walk or look, pin names. One scene, about 12 words, every word
   inferable from two independent clues.
7. **Smederij**: glowing liquid metal (WebGL). Playful; drag together, pull apart. Show the literal reading next to
   the real one: *hand-shoe* = glove. The most Dutch idea in the list.
8. **Kelder**: nothing but text characters. Tense; typing. Near spelling gives a flicker, exact spelling gives light.
   On phones offer large letter tiles instead of the system keyboard.
9. **Schuif**: small pastel tiles with faces. Meditative; swipe. A tile only merges after the player picks the
   direction, and wrong neighbours visibly refuse, so shuffling at random jams the board.
10. **Peiling**: contour lines and 3D relief at night. Thoughtful; choose from a hand of Dutch words. Meaning is the
    map. Precompute neighbours and remove odd ones by hand.
11. **Veiling**: painted flower still life, one huge clock hand. Bursts of 8-12 seconds; one button. Stopping early
    pays more, but then you must name the meaning without options.
12. **Montagetafel**: close-up tape machine, brown tape, blade and splicing block. Slow; scrub, cut, drop. Hearing the
    wrong order spoken back is the feedback.
13. **Appje**: phone chat in comic style. Reader's pace; tap a word into the gap. Consequences first, explanation
    second. About 40 authored turns is enough for a prototype.
14. **Zwerm**: thick pixel-art crowd. Relentless; one thumb. Slow the world when near a word, and cap it at 6-8
    readable words on screen.

**Spread check:** turn-based (3, 9, 10), untimed (6, 12, 13), bursts (5, 11), continuous (4, 14), sound-led (1, 4,
12), typing (8), comedy (5, 13), fear (8), calm (9, 12).

**If only ten are built [J]:** drop 9 (closest to existing games), 10 (weakest word precision), 12 (slowest) and 14
(weakest learning). Keep 1, 2, 3, 4, 5, 6, 7, 8, 11, 13.

## 5. Evidence

### What makes games fun

**Supported by studies**
- **Autonomy and competence** in play go with enjoyment, preference and improved well-being, and relate to intuitive
  controls; relatedness adds to it in multiplayer. Four studies, mostly self-report. [Ryan, Rigby & Przybylski
  2006](https://www.rochester.edu/warner/lida/wp-content/uploads/2022/11/02bfe513dd59366750000000.pdf)
- **Choice** raises intrinsic motivation: d = 0.61 with two to four choices in a row, against 0.21 for one choice and
  0.32 for five or more (fixed effects; the gap between 2-4 and 5+ was not significant under random effects). [Patall
  et al.
  2008](https://selfdeterminationtheory.org/wp-content/uploads/2019/10/2008_PatallCooperRobinson_PsychBulletin.pdf)
- **Curiosity** predicted recall of surprising trivia answers 1-2 weeks later. [Kang et al.
  2009](https://doi.org/10.1111/j.1467-9280.2009.02402.x) (abstract)
- **Flow has mixed support.** An experiment found that matching skill and demand produced flow ([Keller & Bless
  2007](https://doi.org/10.1177/0146167207310026), abstract). But in a maths game with groups of 10K and 70K players,
  easier versions were played longer in almost all cases, very short time limits put players off most, and the most
  engaging designs taught slowest ([Lomas et al.
  2013](https://www.stat.cmu.edu/~brian/463-663/project-part-one/Optimizing%20Challenge.pdf)). A follow-up with over
  20,000 sessions found moderate difficulty best only when self-chosen, moderate novelty best, and close games
  beneficial ([Lomas et al. 2017](https://repository.tudelft.nl/record/uuid:c8957097-737e-4587-9ec8-c42984c48957),
  abstract).
- **Failure:** players rated a game higher when they felt responsible for failing (p < .016), and those who failed
  some and then won were the most positive (p = .06, a near miss statistically). Small study, one custom game. [Juul
  2009](https://www.jesperjuul.net/text/fearoffailing/)

**Theory, plausible but not settled**
- Fun as *reducing uncertainty faster than expected*; explains balanced, idle and punishing games alike. A theoretical
  paper. [Deterding et al.
  2022](https://www.frontiersin.org/journals/psychology/articles/10.3389/fpsyg.2022.924953/full)

**Practitioner wisdom**
- **Koster:** fun is the emotional response to learning; "with games, learning is the drug". A promising match for
  this project, but a designer's argument. [Ten years
  later](https://www.raphkoster.com/wp-content/uploads/2026/07/Theory-of-Fun-10-Years-Later.pdf)
- **Lazzaro's four keys** (hard fun, easy fun, altered states, people fun): based on watching 30 players plus 15
  non-players; the author says it cannot give statistically significant results. Useful as a checklist: the 14 ideas
  should not all be hard fun. [Report](http://www.xeodesign.com/xeodesign_whyweplaygames.pdf)
- **MDA:** designers build mechanics, players meet the feeling first. A thinking tool: write down the intended
  feeling, then check it with a player. [Hunicke et al.](https://users.cs.northwestern.edu/~hunicke/MDA.pdf)

### Game feel
- Juice dose: [Kao 2020](https://doi.org/10.1016/j.entcom.2020.100359) (abstract); mechanism: [Kao et al.
  2024](https://publikationen.bibliothek.kit.edu/1000171104/152952099).
- Survey of techniques (tuning, juicing, streamlining): [Pichlmair & Johansen](https://arxiv.org/pdf/2011.09201)
- Latency, 68 experienced shooter players: [Liu et al.
  2021](https://web.cs.wpi.edu/~claypool/papers/csgo-net-local-21/paper.pdf). A word game is far less sensitive,
  except Slagwerk.
- Timings: [NN/g animation](https://www.nngroup.com/articles/animation-duration/), [NN/g response
  limits](https://www.nngroup.com/articles/response-times-3-important-limits/). These come from ordinary interfaces,
  not games.
- [Celeste and forgiveness](https://maddymakesgames.com/articles/celeste_and_forgiveness/index.html), [Web Audio
  scheduling](https://web.dev/articles/audio-scheduling), [Mizuguchi
  interview](https://wccftech.com/interview-tetsuya-mizuguchi-synesthesia-tetris-effect-rez-lumines/), [WCAG
  flashing](https://www.w3.org/WAI/WCAG22/Understanding/three-flashes-or-below-threshold.html).

### Fun and learning together
- **Intrinsic integration:** 58 children (7-11) played a maths game for two hours. Delayed test: 58% when the maths
  was the combat, 41% when the same maths came as a quiz between levels, 38% control. Given free choice, 16 children
  played the integrated version over seven times longer (76 against 10 minutes). Strong direction, but small samples,
  children, and arithmetic. [Habgood & Ainsworth 2011](https://shura.shu.ac.uk/3556/1/Habgood_Ainsworth_final.pdf)
- **Same study, a warning:** *during* play the integrated group answered less accurately (57% against 67%). In-game
  accuracy understates knowledge when hands are busy, so the scheduler should not treat a miss in a hectic game like a
  miss in a calm one. [J on the consequence]
- **Games against ordinary teaching:** learning d = 0.29, retention d = 0.36, motivation *not* significantly higher (d
  = 0.26, p > .05); better over several sessions and combined with other instruction. [Wouters et al.
  2013](https://doi.org/10.1037/a0031311) (abstract)
- **Digital games, K-16:** g = 0.33 against no game. Several sessions 0.44, one session 0.08. Single-player without
  competition 0.45, with competition -0.06. Plain schematic visuals 0.48, realistic -0.01. Comparisons across studies,
  not tests of each feature. [Clark et al. 2016](https://pmc.ncbi.nlm.nih.gov/articles/PMC4748544)
- **Gamification:** cognitive g = 0.49, motivation 0.36, behaviour 0.25; the last two were less stable in stricter
  studies. Game fiction helped behaviour. [Sailer & Homner 2020](https://epub.ub.uni-muenchen.de/88490) (abstract)
- **Digital games for vocabulary:** results vary with game design, not with age or first language; the authors rank
  adventure-type games higher. [Chen et al. 2018](https://doi.org/10.1111/bjet.12526) (abstract)
- **Interaction can hurt words:** of 80 students in pairs, those playing a music game recalled *significantly fewer*
  words than those watching, probably from mental load ([deHaan et al. 2010](https://doi.org/10.64152/10125/44215),
  abstract). In that game the words were not the move, so it is a warning about overload, not a verdict on games.
- **Novelty wears off, then partly returns:** 756 students, 14 weeks. The effect fell after four weeks, for two to six
  weeks, then recovered between weeks 6 and 10. [Rodrigues et al. 2022](https://doi.org/10.1186/s41239-021-00314-6)
  (abstract)

**Word and language games: what worked, what didn't**
- *Typing of the Dead*: typing is the gun, and the absurd words are the joke. One critic still played it a decade
  later. [Den of Geek](https://www.denofgeek.com/games/typing-of-the-dead-the-world-s-best-typing-tutor/) [P]
- *Chants of Sennaar*: not understanding is normal; you note guesses, meet the word again, then confirm with an Obra
  Dinn-style check. Full sentences translate once their words are known.
  [Interview](https://www.gamedeveloper.com/design/immersing-players-in-the-culture-of-a-people-with-language-puzzler-chants-of-sennaar)
  [P]
- *Cryptmaster*: words for everything, and an answer for nearly anything typed, so wrong input is fun.
  [Interview](https://www.gamedeveloper.com/design/how-cryptmaster-turned-a-dictionary-s-worth-of-words-into-a-fun-dungeon-crawler)
  [P]
- *Semantle*: embeddings as hot/cold ([FAQ](https://semantle.com/faq)). Opposites score as close
  ([explanation](https://blog.donders.ru.nl/what-you-can-learn-from-the-game-semantle-about-how-computers-understand-language/?lang=en)).
- *Duolingo*: nine learners improved over a semester, more with more time, and liked the flexibility and game
  elements, but motivation varied and the material frustrated them. [Loewen et al.
  2019](https://doi.org/10.1017/s0958344019000065) (abstract)
- Common thread [J]: the successes make language the *instrument*; the weak ones make it the *toll* paid for points.

### Healthy motivation, not manipulation
- **Tangible rewards** given for doing, finishing or doing well lowered free-choice motivation (d = -0.40, -0.36,
  -0.28; 128 studies), while positive feedback raised it (d = 0.33). [Deci, Koestner & Ryan
  1999](https://depts.washington.edu/techdocs/papers/deciExtrinsicRewardsAndIntrinsicMotivation99.pdf). Whether
  virtual points behave like tangible rewards is debated. [J]
- **Leaderboard plus mandatory badges** lowered satisfaction, motivation and final grades over a semester. Two
  sections of one course, and there is a later correction whose content was not found. Hanus & Fox 2015, read through
  [this UCLA summary](https://www.smhp.psych.ucla.edu/pdfdocs/gamil.pdf).
- **Streaks work, and that is the problem.** Keeping the log intact becomes a goal in itself; a broken one lowers
  engagement, more so when people blame themselves, less when it can be repaired. Seven studies. [Silverman & Barasch
  2023](https://doi.org/10.1093/jcr/ucac029) (abstract). Duolingo openly describes using [loss
  aversion](https://blog.duolingo.com/how-duolingo-streak-builds-habit), and reports that allowing two streak freezes
  raised daily active learners by 0.38%.

| Use | Avoid |
|---|---|
| "214 words you can now follow in this episode" | Coins, gems, daily chests |
| Specific praise ("that one fooled you last week") | Praise for just opening the app |
| A calendar that fills up and can never be broken | A streak counter that drops to zero |
| "3 words are ready to come back", shown inside the app | Guilt notifications, sad mascots |
| Random *content* (which cards, which sentence) | Random *rewards* for showing up |
| Real close calls | Faked near misses |
| A clear end and "good place to stop" | Endless autoplay, artificial energy limits |
| Your own earlier results | Rankings against strangers |

Test for any feature [J]: would the player still thank us if we explained why it is there?

## 6. Gaps

- *Papers, Please*, *Balatro*, *Wordle* and the rest are explained by their makers or by us. No controlled study was
  found that isolates why any of them is irresistible.
- Several key papers were read only as abstracts (marked). The Obra Dinn, Tetris bag and Balatro scoring facts come
  from Wikipedia.
- Hit stop, shake and grace-window numbers are starting guesses. The best known talk on them (*The Art of
  Screenshake*, 2013) could not be opened.
- No usable independent evidence was found on small commercial vocabulary games (Influent, Noun Town, Drops and
  similar).
- Almost all studies used children or students, not adults learning Dutch by choice.
- Dutch voices in browsers, speech recognition and audio routing are untested.
