# Doe! ("do it!")

Microgames of a few seconds. Meneer Doe, a photocopied head with a pedal-bin mouth, shouts one Dutch word.
You do it to whatever is lying on the paper table: throw the fish, cut it, hand it to granny, or keep your hands off.

**What a player does.** One gesture per word, by thumb, mouse or number key. Words that can't be acted become
"feed me the ...", "slap it", "catch it", or the word itself is flung at its English meaning. Every sixth game is a
boss: three orders in one sentence. A run has a fixed length and ends with real podcast lines and the words understood.

**Why knowing the word is the move.** Every table allows three to five deeds and shows them all. Only the word says
which. The deed you chose is what happens, so a wrong one plays its own joke and is named: "Je gooide de laars.
Ik zei: snijden." Then a paper hand does the right thing on a fresh victim while the word is said again.

**First meetings** have no clock: watch the hand, copy the gesture, hear the sentence, copy it once more.
The word is always shouted alone before the table opens, so the player recalls first.

**Files.** `main.js` run and teaching, `acts.js` words you do (gesture, sentence, gag), `games.js` pictures, meanings,
missing tooth (gap) and letter soup (production), `host.js` the shouting man, fuse and notes, `stage.js` actors, clock at
12 frames a second and input, `drawings.js` and `paper.js` all cut-outs, `noise.js` kazoo and mouth noises.

**Choice of words.** The engine has no way to prefer words an interface can stage, so `cast()` in `main.js` reorders
only the free choices (new words, guesses about prior knowledge). Real memories keep the engine's order.

**Next.** Let the player command the man ("produce" by gesture), two-word orders that change the deed ("niet gooien"),
more victims, and gestures for more verbs so fewer words fall back to English labels.
