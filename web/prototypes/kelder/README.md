# Kelder

You are in the cellar under a Dutch house, and it is far bigger than it should be. It is dark. Everything down there is made of letters, and the only lamp is a Dutch word, typed.

**What a player does.** Something stands in the dark, its shape drawn in its English name. Type the Dutch word: light bursts out of it, crosses the room, and the thing turns into its Dutch letters. Each word is a step further in; every fourth stands on a door, as a hole in a sentence whose voice you hear mumbling behind it. After four to seven rooms you climb to the living room, where the podcast is on, and see the map of your descent.

**Knowing the word is the move.** There are no options, no clock and nothing to dodge. A right word needs no Enter; a wrong one lights the wrong thing for a moment and says what it was; a near one flickers and marks the letter. A noun without its article hangs loose until you say de or het.

**The ladder.** New words are inscriptions read by candlelight and copied once; then half their letters are left, then the first, then none. Known words are sometimes only heard, and answered in English. Letters you ask for do not count as remembered.

**HET** ("it") collects missed words; its body is made of them. It creeps closer only on words you have met, and all it does at your ear is whisper the next letter. Win a word back and the letters fly home. "Less scary" makes it small, with big eyes.

| File | |
|---|---|
| `game.js` | the sitting: rooms, questions, answers |
| `world.js`, `rooms.js` | rooms as distance functions, traced into a grid of cells; per-cell lamps, shadows, water |
| `things.js`, `glyphs.js` | pictures carved into letters, how each word moves; the typeface and the light ramp |
| `stage.js`, `input.js` | the text you read and type; keyboard and letter stones |
| `audio.js`, `ending.js` | synthesised cellar; living room and map |

**Next:** things that combine (light *de deur* and *open*), a room built around one podcast fragment, more words with their own behaviour, tuning how fast HET comes.

Testing: `window.kelder` holds the running parts.
