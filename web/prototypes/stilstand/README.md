# Stilstand

Time stopped one second after a birthday party went wrong. You walk past the frozen room, a 1-bit engraving in 3D, and work out what the Dutch words mean from what you see.

**What you do.** Three tags, three pins. People's shouts hang in the air; each holds one of the words. Pin every word to the person or thing it fits. Only when all three are right does time move, by one second, with all the noise it had been holding in. Five such seconds, then a wet logbook to repair, a culprit to name, and the whole ten seconds at full speed.

**Why knowing the word is the move.** About 30 things can be pinned and the check covers three at once, so guessing gets you nowhere. Unknown words are worked out from the line, a second sentence, the place and the other tags. Known words come by ear only. A second miss says what your pins would have meant ("You just called Grandpa a roof").

**What the engine decides.** 48 words are written into the scene, 9 to 29 per moment. Each round picks by level and by what is due, so the same seconds return with other words, and later rounds ask another question (why, who is Henk, who pushed the bowl).

| File | |
|---|---|
| `main.js` | dealing, pins, checking, the end |
| `story.js` | words, lines, things, suspects, colours per second |
| `scene.js`, `people.js` | the room and everybody in it, as functions of time |
| `stage.js`, `bake.js` | dither and outline shaders, camera rail, picking, fewer draw calls |
| `sound.js` | the held note and every crash, synthesized |

Adding a word is one line in `story.js`: when it is true, who says it, what it belongs to.

**Next.** A second scene (the street, one hour earlier), recorded voices for the shouts, and tags for relations between two things.
