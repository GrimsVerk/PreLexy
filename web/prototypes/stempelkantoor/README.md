# Stempelkantoor (stamp office)

You are the new clerk at the Ministerie van Betekenis, which certifies what words mean. Applicants push forms over the
desk. More than half of them contain exactly one lie.

**A turn.** A blue window envelope lands with only the Dutch word showing (and spoken): recall first, then tear it open.
True? Hold and drop GOEDGEKEURD. A lie? Circle it in red pencil, paste the right answer over it, drop AFGEKEURD.
Mistakes come back through the window: a citizen holding what the word really means.

**Forms.** B meaning, L article (loudspeaker silent), Z wrong word inside a sentence, O opposite, T by telephone (sound
only), P passport photo. A memo brings each new rule, two per sitting. New words arrive as a sealed dossier.

**Knowing the word is the move.** Nothing is timed. The lie rate follows the player's habits (42-82%), so in simulation
always approving scores 17%, random play 31%, knowing the words 100%.

**Told to the engine.** Meaning, article, opposite and photo forms count as `choose`/`choose-hard`, T as `listen`, Z as
`gap`. A missed article or opposite is a desk mistake, not a forgotten word; the noun returns a few forms later.

**Files.** `main.js` desk and flow, `cases.js` lies and verdicts (no screen), `copy.js` all humour, `ink.js` stamps,
pencil, paper, `people.js` applicants, `sfx.js` sound. Keys: Space open/next, 2-3 circle, 1-3 paste, A approve, R reject.

**Next.** Separate memory for articles in the engine; applicants who return across days with a history; two-lie forms.
