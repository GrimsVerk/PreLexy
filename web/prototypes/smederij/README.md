# Smederij (the forge)

Dutch makes words by welding words: hand + schoen = handschoen, a shoe for your hand, a glove. Here the pieces are lumps of liquid metal and the player is the smith.

**What you do.** An order comes in, in English or as a silly literal riddle. Drag two lumps together and they fuse with a ring as deep as the word is long, or crack and say what the nonsense would have meant. A wrong weld that happens to be another real word goes in the book as a find. Between welds you pour a Dutch word into the mould with its meaning, fill the hole in a sentence (two holes when a separable verb comes apart), break open ore to meet a new word, and quench nouns in *de* or *het*. A shift ends with a monster word that grows to some 40 letters, then real podcast lines.

**Knowing the word is the move.** Dragging is trivial and never timed; order and aim don't matter. English under a piece disappears once you have met the piece twice. All metal in play is equally hot, so nothing gives the answer away. Heat means memory: cold, red, orange, yellow, white.

**Jobs and engine formats.** pour = `choose`, `choose-hard`, `listen`; sentence = `gap`; weld = `produce` (`gap` after asking for help, `choose` while every piece still shows its English). Non-compounds reach `produce` by being welded from two chunks. A miss on work harder than the word had earned is sent as `busy`. Players of level 2 and 3 get that harder work from the start.

**Files.** `main.js` the shift and its jobs · `metal.js` physics, shader, flat fallback (`?render=2d` or `?render=gl` to force) · `book.js` compounds, nonsense, decoys · `map.js` the map of all welds · `sound.js` struck metal · `compounds.json` own word list: 309 compounds and verbs, 450 accidental finds, 6 monsters. Extra words are tracked in `setting('forged')` and `setting('pieces')`.

**Next.** Recordings for the extra compounds (now silent unless the device has a Dutch voice); let extra words come back on a schedule; more monsters; family-themed shifts (all of *op-*, all of *-tuig*).
