# Zender

3 a.m., and an old receiver picks up Dutch. A slip gives you a meaning; somewhere on the band a voice is saying that word. Turn the dial through the static, find it by ear, press the eye.

**What you do**
- First night: tune to the last voice you can still follow. That sets your level.
- *Search*: meaning on the slip, four to six voices on the band. Neighbours are near in meaning or sound alike.
- *New voice*: one strange station, taught in full, then it hops away and you find it again by ear.
- *Bearing*: one voice, four meanings on the horizon; turn towards the right one.
- *Intercept*: a real podcast line with one word lost in static; the right voice fills the hole.
- Later: drifting stations, rush hour, a jammer. The night ends with real podcast lines rising out of noise, a melody built from your catches, and dawn.

Drag the knob or the sky, scroll, or hold an arrow key. Space presses the eye, R repeats, T prints the word, ? gives up, L opens the log, M mutes.

**Why knowing the word is the move**: the dial snaps gently to any voice, so hands decide nothing. Without Dutch every lock is a guess. A word caught without reading it is reported as `listen`; locking while it is still faint is noted as your farthest catch.

**Files**: `main.js` rounds and flow, `radio.js` stations and receiver sound, `ether.js` the spectrogram sky (WebGL, plain 2D fallback), `cabinet.js` dial and eye, `tuner.js` input, `spectrum.js` voice analysis, `geo.js` shared geometry.

**Next**: exact word times from the pack, so the lost word in a line is cut precisely instead of estimated; a "transmit" round for recall without options; different speakers per station; a longer final broadcast.
