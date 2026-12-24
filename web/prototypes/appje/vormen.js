// Funny ways to ask about any word that has no scene of its own in verhaal.json.
// {nl} the word, {en} its meaning, {fout} the meaning that was picked, {foutnl} the word that really means that.
const z = (van, nl, en, toon) => ({ van, nl, en, ...(toon && { toon }) });

/** Dutch word -> what does it mean? */
export const BETEKENIS = [
  { id: 'tattoo', draad: 'groep', kamer: 'bram', intro: [z('bram', 'IK ZIT BIJ DE TATTOO-MAN! WAT BETEKENT DIT?', "I'M AT THE TATTOO GUY'S! WHAT DOES THIS MEAN?", 'roep')],
    goed: { antwoord: [z('bram', 'PERFECT! OP MIJN VOORHOOFD!', 'PERFECT! ON MY FOREHEAD!', 'roep')], plaatje: 'bram:trots "{en}"' },
    fout: { antwoord: [z('bram', 'STAAT EROP! VOOR ALTIJD!', "IT'S ON! FOREVER!", 'roep'), z('fenna', "Er staat '{fout}'. Dat is '{foutnl}'.", "It says '{fout}'. That's '{foutnl}'.")], plaatje: 'bram:trots "{fout}"' } },
  { id: 'shirt', draad: 'groep', kamer: 'bram', intro: [z('bram', 'IK DRUK 500 T-SHIRTS! IN HET ENGELS! WAT IS DIT?', "I'M PRINTING 500 T-SHIRTS! IN ENGLISH! WHAT IS THIS?", 'roep')],
    goed: { antwoord: [z('bram', 'UITVERKOCHT!!!', 'SOLD OUT!!!', 'roep')], plaatje: 'trui "{en}" bram:blij' },
    fout: { antwoord: [z('bram', 'NIEMAND KOOPT ZE. BEHALVE WOUT.', 'NOBODY BUYS THEM. EXCEPT WOUT.', 'roep'), z('wout', "'{fout}'. het past bij me", "'{fout}'. it suits me")], plaatje: 'wout:blij "{fout}"' } },
  { id: 'puzzel', draad: 'oma', kamer: 'oma', intro: [z('oma', 'Kruiswoordpuzzel! Wat is dit in het Engels? Ik schrijf met pen.', "Crossword! What's this in English? I'm writing in pen.")],
    goed: { antwoord: [z('oma', 'Het past! Jij bent mijn lievelingsdoos. Groetjes, Oma', "It fits! You're my favourite box. Love, Grandma", 'blij')], plaatje: 'oma:blij potlood' },
    fout: { antwoord: [z('oma', "'{fout}'. Nu wordt 14 horizontaal 'walvizz'. Groetjes, Oma", "'{fout}'. Now 14 across becomes 'whalzz'. Love, Grandma")], plaatje: '"{fout}" oma:boos' } },
  { id: 'gedicht', draad: 'wout', kamer: 'wout', intro: [z('wout', 'dit is de titel van mijn gedicht. een engelsman wil weten wat het betekent', 'this is the title of my poem. an englishman wants to know what it means')],
    goed: { antwoord: [z('wout', 'hij huilt. goed', 'he is crying. good', 'blij')], plaatje: 'wout:trots hart' },
    fout: { antwoord: [z('wout', "hij denkt nu dat het over '{fout}' gaat", "now he thinks it's about '{fout}'", 'sip'), z('wout', 'het is beter zo', "it's better this way")], plaatje: '"{fout}" wout:droevig' } },
  { id: 'contract', draad: 'baas', kamer: 'jij', intro: [z('baas', 'Geachte bewoner. Dit staat in uw contract. Weet u wat u tekent?', 'Dear resident. This is in your contract. Do you know what you are signing?')],
    goed: { antwoord: [z('baas', 'Correct. Jammer.', 'Correct. A pity.')], plaatje: 'baas:boos potlood' },
    fout: { antwoord: [z('baas', "Dan tekent u nu voor '{fout}'. Fijne dag.", "Then you are now signing for '{fout}'. Good day.")], plaatje: 'baas:blij "{fout}"' } },
  { id: 'bordje', draad: 'groep', kamer: 'keuken', intro: [z('fenna', 'Ik maak een bordje voor de Engelse buren. Wat schrijf ik?', "I'm making a sign for the English neighbours. What do I write?")],
    goed: { antwoord: [z('fenna', 'Het hangt. Recht. Voor het eerst in dit huis.', "It's up. Straight. A first in this house.")], plaatje: '"{en}" fenna:trots' },
    fout: { antwoord: [z('fenna', 'De buren zijn verhuisd.', 'The neighbours have moved away.')], plaatje: '"{fout}" fenna:schrik' } },
  { id: 'dirk', draad: 'dirk', kamer: 'straat', intro: [z('dirk', 'Linda! Ik leer Engels voor onze reis! Wat is dit?', "Linda! I'm learning English for our trip! What's this?", 'blij')],
    goed: { antwoord: [z('dirk', 'Je bent zo slim, Linda.', "You're so clever, Linda.", 'blij')], plaatje: 'dirk:blij hart' },
    fout: { antwoord: [z('dirk', "Ik riep '{fout}' in de haven. Nu ben ik de kapitein.", "I shouted '{fout}' in the harbour. Now I'm the captain.")], plaatje: '"{fout}" dirk:trots' } },
  { id: 'film', draad: 'groep', kamer: 'bram', intro: [z('bram', 'IK MAAK ONDERTITELS! DE HELD ZEGT DIT! WAT IS HET IN HET ENGELS?', "I'M MAKING SUBTITLES! THE HERO SAYS THIS! WHAT IS IT IN ENGLISH?", 'roep')],
    goed: { antwoord: [z('oma', 'Ik huilde bij die zin. Groetjes, Oma', 'I cried at that line. Love, Grandma')], plaatje: 'tv "{en}"' },
    fout: { antwoord: [z('fenna', "De held redt haar en zegt: '{fout}'.", "The hero saves her and says: '{fout}'.")], plaatje: 'tv "{fout}"' } },
  { id: 'poll', draad: 'groep', kamer: 'fenna', intro: [z('fenna', 'Stemming. Wat betekent dit? Iedereen doet mee. Ook Kees.', 'A vote. What does this mean? Everyone takes part. Kees too.')],
    goed: { antwoord: [z('fenna', 'Uitslag: 5 stemmen goed. Bram stemde op zichzelf.', 'Result: 5 votes correct. Bram voted for himself.')], plaatje: 'fenna:trots kroon jij:blij' },
    fout: { antwoord: [z('fenna', "Uitslag: '{fout}' kreeg twee stemmen. Jij en een spin.", "Result: '{fout}' got two votes. You and a spider.")], plaatje: 'jij "{fout}" spin' } },
];

/** Kees only records. Heard, never written -> what did he say? */
export const KEES = [
  { id: 'kast', plek: 'kast', intro: [z('fenna', 'Kees weer. Uit de kast. Wat zegt hij?', 'Kees again. From the cupboard. What is he saying?')], goed: [z('fenna', 'O! Dat verandert alles.', 'Oh! That changes everything.')], fout: [z('fenna', "'{fout}'? Dat heb ik nu besteld.", "'{fout}'? I've ordered that now.")] },
  { id: 'bad', plek: 'bad', intro: [z('bram', 'KEES ZIT IN HET BAD! WAT ROEPT HIJ??', "KEES IS IN THE BATH! WHAT'S HE SHOUTING??", 'roep')], goed: [z('bram', 'IK BRENG HEM EEN HANDDOEK!', "I'LL BRING HIM A TOWEL!", 'roep')], fout: [z('bram', "'{fout}'?? IK BEL DE BRANDWEER!!", "'{fout}'?? I'M CALLING THE FIRE BRIGADE!!", 'roep')] },
  { id: 'hal', plek: 'hal', intro: [z('oma', 'Er roept iemand in de gang. Ik versta hem niet. Groetjes, Oma', "Someone's calling in the hallway. I can't make it out. Love, Grandma")], goed: [z('oma', 'Dat zei mijn man ook altijd.', 'My husband always said that too.')], fout: [z('oma', "'{fout}'? Zo praat je niet tegen een dame.", "'{fout}'? That's no way to talk to a lady.")] },
  { id: 'nacht', plek: 'kast', intro: [z('wout', 'kees fluistert door de muur. hoor jij het ook', 'kees is whispering through the wall. do you hear it too')], goed: [z('wout', 'mooi. ik schrijf het op', "beautiful. i'm writing it down")], fout: [z('wout', "'{fout}'... ik slaap vannacht niet", "'{fout}'... i won't sleep tonight", 'sip')] },
];
export const KEESGOED = [z('kees', 'Hm-hm!', 'Uh-huh!', 'blij')];
export const KEESFOUT = [z('kees', 'HM!!', 'MH!!', 'roep')];

/** A sentence with a hole in it -> which Dutch word was there? */
export const BRIEFJE = [
  { id: 'hap', vanaf: 2, kamer: 'bad', draad: 'groep', intro: [z('fenna', 'Gerrit heeft een hap uit mijn briefje genomen. Wat stond daar?', 'Gerrit took a bite out of my note. What did it say there?')], goed: [z('gerrit', 'Mèèh.', 'Maah.')], fout: [z('gerrit', 'MÈÈÈH!', 'MAAAH!', 'roep')], plaatje: 'gerrit:blij brief', mis: 'gerrit:boos brief' },
  { id: 'vlek', kamer: 'keuken', draad: 'groep', intro: [z('bram', 'ER ZIT KOFFIE OP FENNA\'S BRIEFJE! SNEL! WAT STOND ER??', "THERE'S COFFEE ON FENNA'S NOTE! QUICK! WHAT DID IT SAY??", 'roep')], goed: [z('fenna', 'Ik heb niets gemerkt. ...Bijna niets.', "I didn't notice a thing. ...Almost nothing.")], fout: [z('fenna', 'Dit is niet mijn handschrift.', 'This is not my handwriting.')], plaatje: 'koffie brief fenna:trots', mis: 'brief fenna:boos bram:schrik' },
  { id: 'regen', kamer: 'wout', draad: 'wout', intro: [z('wout', 'een traan viel op mijn mooiste zin', 'a tear fell on my finest line', 'sip')], goed: [z('wout', 'ja. dat was het. au', 'yes. that was it. ouch')], fout: [z('wout', 'zo is het een ander gedicht. een slechter gedicht', "now it's a different poem. a worse poem", 'sip')], plaatje: 'wout:trots brief', mis: 'wout:droevig brief' },
];

/** Meaning -> type the Dutch word. */
export const KRUIS = {
  draad: 'oma', kamer: 'oma',
  intro: [z('oma', 'Laatste woord van mijn puzzel. Jij weet dit. Groetjes, Oma', 'Last word of my puzzle. You know this one. Love, Grandma')],
  goed: { antwoord: [z('oma', 'KLAAR! Ik win een broodrooster!', 'DONE! I win a toaster!', 'blij')], plaatje: 'oma:blij brood kroon' },
  fout: { antwoord: [z('oma', 'Dat past niet. Ik heb het geprobeerd. Met een hamer.', "That doesn't fit. I tried. With a hammer.")], plaatje: 'hamer oma:boos' },
};

/** Someone explains a new word. */
export const LES = [
  { van: 'fenna', nl: 'Nieuw woord. Let op.', en: 'New word. Pay attention.', na: ['Goed. Volgende.', 'Good. Next.'] },
  { van: 'oma', nl: 'Kom even zitten, schat. Dit woord heb je nodig.', en: "Come sit down, dear. You'll need this word.", na: ['Zo slim. Neem een koekje.', 'So clever. Have a cookie.'] },
  { van: 'wout', nl: 'een woord voor jou. het is niet veel', en: "a word for you. it isn't much", na: ['bewaar het goed', 'keep it safe'] },
  { van: 'bram', nl: 'DIT WOORD HEB JE NODIG IN DIT HUIS!', en: 'YOU NEED THIS WORD IN THIS HOUSE!', toon: 'roep', na: ['JIJ LEERT SNEL!!', 'YOU LEARN FAST!!'] },
  { van: 'baas', nl: 'Volgens het contract moet u dit woord kennen.', en: 'According to the contract you must know this word.', na: ['Genoteerd.', 'Noted.'] },
];

/** Half a minute of nothing in particular. */
export const TUSSENDOOR = [
  [z('bram', 'WIE HEEFT ER EEN TUBA', 'WHO HAS A TUBA', 'roep'), z('bram', 'LAAT MAAR', 'NEVER MIND', 'roep'), z('bram', 'GEVONDEN', 'FOUND ONE', 'roep')],
  [{ ...z('fenna', 'soms zing ik in de auto', 'sometimes i sing in the car'), gewist: true }],
  [z('wout', 'ik heb een plant gekocht', 'i bought a plant'), z('wout', 'hij is al dood', "it's dead already", 'sip'), z('wout', 'we lijken op elkaar', 'we are alike', 'sip')],
  [z('oma', 'Hoe maak ik een foto? Groetjes, Oma', 'How do I take a photo? Love, Grandma'), { van: 'oma', plaatje: 'oma:schrik' }],
  [z('kees', 'Hm.', 'Hm.'), z('fenna', 'Precies, Kees.', 'Exactly, Kees.')],
  [z('fenna', 'Regel 31: geen vuurwerk in de oven.', 'Rule 31: no fireworks in the oven.'), z('bram', 'EN IN DE KOELKAST?', 'AND IN THE FRIDGE?', 'roep')],
  [z('oma', 'Wie is er wakker? Groetjes, Oma', "Who's awake? Love, Grandma"), z('oma', 'Nu iedereen.', 'Now everyone is.', 'blij')],
  [z('dirk', 'Linda, hou je van touw?', 'Linda, do you like rope?', 'blij'), z('dirk', 'Voor de boot.', 'For the boat.')],
  [z('bram', 'IK HEB EEN SPLINTER', 'I HAVE A SPLINTER', 'sip'), z('bram', 'VERTEL MIJN PARAPLU\'S DAT IK VAN ZE HIELD', 'TELL MY UMBRELLAS I LOVED THEM', 'sip')],
  [{ ...z('wout', 'ik ben eigenlijk best gelukkig', "i'm actually quite happy"), gewist: true }],
  [z('baas', 'Geachte bewoners. Wie heeft mijn deurbel verkocht?', 'Dear residents. Who sold my doorbell?'), { van: 'bram', plaatje: 'bram:schrik geld' }],
  [z('fenna', 'Wie heeft de trap ingesmeerd met boter?', 'Who buttered the stairs?'), z('oma', 'Het gaat nu sneller. Groetjes, Oma', "It's quicker now. Love, Grandma")],
];
