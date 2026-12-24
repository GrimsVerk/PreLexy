# Veiling

A Dutch flower auction runs backwards: the hand races down from 100 and the first to stop it buys. Every lot is a Dutch word in a bud that opens while clues appear. A flat white auction clock cuts through a 17th-century still life, painted by code.

**What you do.** One button (space, or tap anywhere): stop the clock the moment you know the word, then prove it calmly. New words are shown first in the viewing hall, without a clock. What you win joins a bouquet that is framed at the end and hangs in your gallery.

**Why knowing is the move.** Reflexes only get you to a question with four close answers or a blank line; wrong drops the petals on the table. Waiting buys clues, but below 30 (*weggeefprijs*, the giveaway price) they name the answer: you win a wilted flower and the word returns, recorded as a hint, not as known. Stop at 85 or higher and the flower flames.

**The hall.** Mevrouw Zuurbier, Baron van Bluf and Joost bid early on words you missed and late on words you know (`chance(word)`). They lean in before they bid, and sometimes they are wrong: then it is yours, without a clock. Also: blind lots (sound only), one mixed lot, and tulip mania at the end (English to Dutch, no options, your best flower at stake).

**Files.** `main.js` the auction; `stage.js` layout, clock, crowd; `flowers.js` petals as lit surfaces painted in strokes, seeded by the word; `scene.js` still life and frame; `rivals.js` portraits and remarks; `paint.js` pigments and light; `audio.js` synthesised hall; `end.js` ending and gallery.

**Next.** Tune clock speed and rival timing from real logs, let rivals comment on specific words, add a print-size export of a painting.
