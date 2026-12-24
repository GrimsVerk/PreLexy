// Everything the ministry says. Dutch being learned never lives here: it is filled in from the pack.
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const last = new Map();
/** A random line that is not the one used just before. */
function fresh(key, list) {
  let i = Math.floor(Math.random() * list.length);
  if (i === last.get(key)) i = (i + 1) % list.length;
  last.set(key, i);
  return list[i];
}

const PEOPLE = [
  ['Mevr. Zuurdeeg', 'she'], ['Dhr. Van Kaft', 'he'], ['Mevr. Ordner', 'she'], ['Dhr. Nietmachine', 'he'],
  ['Mevr. Bezwaar', 'she'], ['Dhr. Doorslag', 'he'], ['Mevr. Vloeiblad', 'she'], ['Dhr. Stilzwijgen', 'he'],
  ['Mevr. Punaise', 'she'], ['Dhr. Wachtkamer', 'he'], ['Mevr. Komma', 'she'], ['Dhr. Tochtstrip', 'he'],
  ['Mevr. Karbonade', 'she'], ['Dhr. Bijlage', 'he'],
];
export const applicant = () => { const [name, she] = fresh('who', PEOPLE); return { name, she: she === 'she' }; };

export const TITLES = {
  meaning: ['B', 'Aanvraag betekenis', 'Application for a meaning'],
  article: ['L', 'Verklaring lidwoord', 'Declaration of article: de or het'],
  sentence: ['Z', 'Gebruik in een zin', 'Word at work in a sentence'],
  listen: ['T', 'Telefonische aanvraag', 'Application by telephone'],
  opposite: ['O', 'Opgave tegendeel', 'Statement of opposite'],
  photo: ['P', 'Aanvraag met pasfoto', 'Application with passport photo'],
};

export const COACH = {
  recall: 'What does it mean? Then tear it open',
  recallListen: 'Listen. What was that? Then tear it open',
  recallSentence: 'How would you say it in Dutch? Then tear it open',
  recallArticle: 'What does it mean? And is it de or het?',
  judge: 'True? Approve. A lie? Circle it first',
  judgeSentence: 'Fits? Approve. Wrong word inside? Circle it',
  judgeMany: 'All true? Approve. One lie? Circle it first',
  slips: 'Paste the truth over the lie',
  slipsSentence: 'Paste in the right word',
  reject: 'Now reject it',
  noCircle: 'First circle the lie in red',
  noSlip: 'First paste the truth over it',
  tick: 'Tick one box, then stamp your contract',
  tickFirst: 'Tick a box first. Rules',
  hire: 'Now stamp it. Hold, let go',
  clockIn: 'Stamp your card to start',
  overtime: 'Done for today. Or stamp in again',
  meet: 'New word. Listen, take a guess, break the seal',
  meetOpen: 'Got it? Stamp it into the register',
  next: 'Tap to continue',
};

export const MEMOS = {
  article: {
    title: 'They lie about de and het now',
    text: 'From this moment applicants may also cheat with the article. On yellow forms the loudspeaker stays silent, so it cannot give the answer away.',
    sub: 'About three in four Dutch nouns take de. That is a statistic, not a method.',
  },
  sentence: {
    title: 'Wrong words found inside sentences',
    text: 'Words have been slipping into sentences where they do not belong. Read the English, then find the impostor in the Dutch.',
    sub: 'Circle only the impostor. The other words have families.',
  },
  opposite: {
    title: 'Everyone must now declare an opposite',
    text: 'Lilac forms name a meaning and a tegendeel, the opposite. One of the two may be false.',
    sub: 'Opposites are not permitted to share a waiting room.',
  },
  listen: {
    title: 'The telephone has been connected',
    text: 'Some applications now come in by phone. Nobody wrote the word down. You will have to listen.',
    sub: 'Colleagues who miss the paper may hold a sheet.',
  },
  photo: {
    title: 'Passport photos accepted',
    text: 'Applicants may send a photo in place of a written meaning. Check that it is really them.',
    sub: 'Neutral expression, no hats, no word that belongs to someone else.',
  },
  tray2: {
    title: 'Another tray has arrived',
    text: 'Nobody ordered it. It has been signed for in your name, in very good handwriting.',
    sub: 'It is Tuesday until further notice.',
  },
  tray: {
    title: 'You may choose your own tray',
    text: 'All rules are now in force. There is nothing left to forbid, so the department is resting.',
    sub: 'The canteen has soup. The soup has been approved.',
  },
};
export const RUBBER = {
  title: 'A stamp is not a personality',
  text: 'You have approved nearly everything. So did the last clerk. He now certifies parking spaces, one at a time.',
  sub: 'More than half of what crosses this desk is a lie.',
};

export const THANKS = ['Dank u wel.', 'Finally. I came in on Tuesday.', 'I shall frame it.', 'My mother will be so pleased.', 'It means something. At last.', 'Quicker than loket 6.', 'Do I get a copy? Three copies?', 'I will tell the others about you.', 'Very thorough. Bit frightening.'];
export const CAUGHT = ['Betrapt. (Caught.)', 'It was worth a try.', 'My cousin filled it in.', 'I will try loket 8.', 'They told me you were new.', 'May I have my pencil back?', 'It was nearly true.', 'The last one never read them.', 'I blame the typewriter.', 'In my dialect it is correct.'];
export const BACK = ['I would like a word.', 'We have met.', 'About your stamp.', 'Is the manager in?', 'I was here earlier.'];

const bare = (en) => en.replace(/^to /, '');
const cap = (s) => s[0].toUpperCase() + s.slice(1);

/** What happened in the country because of this stamp. `{ title, text }` */
export function consequence(kind, { word, dutch, shown, who }) {
  const X = bare(word.en), Y = shown?.en ? bare(shown.en) : '', W = dutch;
  const he = who.she ? 'she' : 'he', his = who.she ? 'her' : 'his', him = who.she ? 'her' : 'him', N = who.name;
  if (kind === 'missed') {
    const by = {
      NOUN: [
        `${N} wanted one (1) ${Y}. As certified, ${he} asked for “${W}”. ${cap(he)} is now the owner of one (1) ${X}.`,
        `The museum has hung “${W}” under its finest ${Y}. Visitors keep asking where the ${X} is.`,
        `${N} insured one (1) ${Y} under the name “${W}”. The company has only agreed to pay for: ${X}.`,
        `Four hundred × ${X} delivered to the back door. The order said “${W}”. The driver expected ${Y} too.`,
      ],
      VERB: [
        `${N} wanted to ${Y}. As certified, ${he} announced: “${W}”. The whole waiting room sat back to watch ${him} ${X}.`,
        `The new sign on the bridge says “${W}”. Half the town stops to ${Y}. It was asking them to ${X}. Traffic is not moving.`,
        `The doctor’s note said “${W}”. ${N} went home to ${Y}. The doctor had meant: ${X}.`,
        `“${W}”, said the driving examiner. ${N} began to ${Y}. ${cap(he)} was supposed to ${X}. ${cap(he)} may try again in March.`,
      ],
      ADJ: [
        `${N} rented a flat advertised as “${W}”. ${cap(he)} was hoping for: ${Y}. It is: ${X}. The contract runs five years.`,
        `The menu said “${W}” next to the soup. ${N} expected “${Y}”. The soup was, in fact, “${X}”. ${cap(he)} has kept the bowl as evidence.`,
        `${N} described ${his} own boss as “${W}”, thinking it meant “${Y}”. It means “${X}”. There has been a meeting.`,
      ],
      ADV: [
        `The 8:14 was announced with the word “${W}”. Platform 2 took that to mean “${Y}”. It means “${X}”. Platform 2 is still there.`,
        `${N} answered a marriage proposal with “${W}”, in the belief that it meant “${Y}”. It means “${X}”. The hall had been booked.`,
        `The mayor closed his speech with “${W}”. You had certified that as “${Y}”. It means “${X}”. He has gone to live by the sea.`,
      ],
    };
    return { title: 'Incident report', text: fresh('missed' + word.pos, by[word.pos] ?? by.ADV) };
  }
  if (kind === 'falseAlarm') return { title: 'Letter of complaint', text: fresh('false', [
    `“${W}” does mean “${X}”. You refused it. It is now sitting in the corridor with nothing to do.`,
    `“${W}” really does mean “${X}”. ${N} took a morning off work for this, and has written to you in triplicate.`,
    `You took the meaning “${X}” away from “${W}”. It was theirs. The word cried a little, in capitals.`,
  ]) };
  if (kind === 'badfix') return { title: 'Internal reprimand', text: fresh('bad', [
    `You caught the lie, and pasted a new one over it: “${Y}”. This is efficient, and forbidden.`,
    `The lie was found. Good. It was then replaced with “${Y}”, also a lie. The department counts two.`,
  ]) };
  if (kind === 'wrongSpot') return { title: 'Wrongful arrest', text: fresh('spot', [
    'There was a lie on this form, but you circled an innocent bystander. The lie walked out holding the door for you.',
    'You smelled something. Correct. You pointed at the wrong line. The right one waved.',
  ]) };
  return { title: 'Incident report', text: '' };
}

export const articleSlip = (wrong, word) => fresh('art', [
  `“${wrong} ${word.word}” is now on three thousand printed signs. A man with a small brush is on his way.`,
  `A choir has rehearsed “${wrong} ${word.word}” for six weeks. The concert is tonight.`,
  `You did know the word. The article got past you, whistling. The word keeps its place in your memory.`,
]);
export const oppositeSlip = (shown) => fresh('opp', [
  `“${shown}” has been seated across from it at the annual dinner of opposites. They have nothing to disagree about.`,
  `A debate was organised with “${shown}”. Both sides said the same things. It lasted four hours.`,
]);
export const sentenceSlip = (impostor) => fresh('sen', [
  `“${impostor}” had no business in that sentence. It has already eaten something and is asking for a chair.`,
  `The sentence went to print with “${impostor}” in it. The newspaper apologises, on page one, for you.`,
]);
export const sentenceFalse = () => fresh('senf', [
  'Nothing was wrong with this sentence. It had been working there for years.',
  'You arrested a perfectly good sentence. The full stop is still shaking.',
]);
export const line = (list) => pick(list);
