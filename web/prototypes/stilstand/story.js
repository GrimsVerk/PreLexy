// What people say in the frozen second, what each thing is, and which word belongs where.
// acts: the frozen moments (0-4) in which the line is true. on: what the word may be pinned to
// (the first is the best answer). *stars* mark the word inside the line.

export const WORDS = [
  // nouns you can point at
  { id: 'vis', acts: [0, 1], by: 'sam', on: ['vis'], key: 2, nl: 'Kijk daar! Een *vis*! Zonder water!', en: 'Look there! A fish! Without water!' },
  { id: 'dak', acts: [0, 1], by: 'wil', on: ['dak'], key: 1, nl: 'Hij ligt op het *dak*. Boven ons, op het huis!', en: "It's lying on the roof. Above us, on the house!" },
  { id: 'gat', acts: [0, 1, 2], by: 'henk', on: ['gat'], key: 1, nl: 'Daar zat eerst geen *gat*. Nu wel, en het heeft een staart.', en: 'There was no hole there before. Now there is, and it has a tail.' },
  { id: 'jongen', acts: [0, 1], by: 'wil', on: ['sam'], nl: 'Die *jongen* is acht jaar. Hij vindt dit geweldig.', en: 'That boy is eight. He thinks this is wonderful.' },
  { id: 'vrouw', acts: [0], by: 'joost', on: ['wil'], nl: 'Kijk uit voor die *vrouw* met de hete koffie!', en: 'Watch out for that woman with the hot coffee!' },
  { id: 'tafel', acts: [0, 1, 2], by: 'oma', on: ['tafel'], nl: 'De taart staat op de *tafel*. Daar blijft hij ook.', en: "The cake is on the table. And that's where it stays." },
  { id: 'kast', acts: [0, 1, 2, 3], by: 'sam', on: ['kast'], nl: 'De kat zit boven op de *kast*. Zij ziet alles.', en: 'The cat is sitting on top of the cupboard. She sees everything.' },
  { id: 'raam', acts: [0, 1, 2], by: 'wil', on: ['raam'], nl: 'Het *raam* was open! Waarom gaat hij niet gewoon daar naar buiten?', en: "The window was open! Why doesn't he simply go outside there?" },
  { id: 'dichter', acts: [0, 1], by: 'oma', on: ['joost'], key: 1, nl: 'Mijn zoon is *dichter*. Daar kan ik niets aan doen.', en: "My son is a poet. There's nothing I can do about it." },
  { id: 'stof', acts: [0, 1], by: 'sam', on: ['stof'], nl: 'Hatsjoe! Al dat *stof* in mijn neus!', en: 'Achoo! All that dust in my nose!' },
  { id: 'glasvezel', acts: [0, 1, 2], by: 'henk', on: ['kabel'], key: 1, nl: 'Mijn *glasvezel*! Zo dun, en het hele internet gaat erdoor!', en: 'My optical fibre! So thin, and the whole internet goes through it!' },
  { id: 'dooddoener', acts: [0, 1, 2], by: 'joost', on: ['tegel'], nl: '“Het leven is een feest”, staat daar op de muur. Wat een *dooddoener*.', en: '“Life is a party”, it says there on the wall. What a conversation killer.' },
  { id: 'accu', acts: [1, 2], by: 'henk', on: ['accu'], key: 1, nl: 'De *accu* is vol. Vijf blokjes! Veel te vol, eigenlijk.', en: 'The battery is full. Five bars! Far too full, actually.' },
  { id: 'stroom', acts: [1, 2], by: 'sam', on: ['bliksem'], key: 1, nl: 'Mooi vuurwerk! O nee, dat is *stroom*!', en: "Lovely fireworks! Oh no, that's electricity!" },
  { id: 'scherm', acts: [0, 1, 2], by: 'sam', on: ['scherm'], nl: 'Kijk naar het *scherm*! Ik was aan het winnen!', en: 'Look at the screen! I was winning!' },
  { id: 'zekering', acts: [3], by: 'henk', on: ['zekering'], key: 2, nl: 'Geen licht, geen tv. Het is de *zekering*, daar aan de muur.', en: "No light, no TV. It's the fuse, over there on the wall." },
  { id: 'gang', acts: [0, 1, 2, 3], by: 'oma', on: ['gang'], nl: 'Zijn jas hangt in de *gang*. Hij mag nu naar huis.', en: 'His coat is hanging in the hallway. He may go home now.' },
  { id: 'brievenbus', acts: [4], by: 'sam', on: ['brievenbus'], key: 2, nl: 'Hij zit in de *brievenbus*! Alleen zijn staart past niet.', en: "He's in the mailbox! Only his tail doesn't fit." },
  { id: 'post', acts: [4], by: 'wil', on: ['post'], key: 1, nl: 'Er is *post* voor oma: drie brieven en een vis.', en: "There's mail for Grandma: three letters and a fish." },
  { id: 'hoofd', acts: [4], by: 'sam', on: ['kom', 'joost'], key: 2, nl: 'Nu heeft hij een aquarium op zijn *hoofd*!', en: 'Now he has an aquarium on his head!' },
  { id: 'oog', acts: [3], by: 'henk', on: ['kat'], key: 1, nl: 'Ik zie een *oog* in het donker. Nee, twee. Ze zijn wit.', en: 'I see an eye in the dark. No, two. They are white.' },
  { id: 'verwarming', acts: [0, 1, 2, 3], by: 'wil', on: ['verwarming'], nl: 'Het wordt koud hier, met die open lucht. Zet de *verwarming* aan!', en: "It's getting cold in here, with the open sky. Turn on the heating!" },
  { id: 'woordenboek', acts: [0, 1, 2, 3, 4], by: 'oma', on: ['boek'], nl: 'Eén poot is te kort. Daarom ligt daar het *woordenboek*.', en: "One leg is too short. That's why the dictionary is lying there." },
  { id: 'aansluiting', acts: [0, 1, 2], by: 'henk', on: ['doosje'], nl: 'Het begin zit nog goed in de *aansluiting*, links aan de muur.', en: 'The beginning is still firmly in the connection, on the wall to the left.' },
  // what somebody does
  { id: 'springen', acts: [0], by: 'oma', on: ['sam'], key: 1, nl: 'Niet *springen* in huis! Voeten op de vloer!', en: 'No jumping in the house! Feet on the floor!' },
  { id: 'dragen', acts: [0], by: 'oma', on: ['wil'], nl: 'Wie *draagt* er nou drie kopjes koffie tegelijk?', en: 'Who carries three cups of coffee at once?' },
  { id: 'snijden', acts: [0, 1, 2], by: 'wil', on: ['oma'], key: 2, nl: 'Wie is hier aan het *snijden*? De taart is nog heel.', en: 'Who is doing the cutting here? The cake is still whole.' },
  { id: 'doorsnijden', acts: [1, 2], by: 'henk', on: ['oma'], key: 2, nl: 'Iemand heeft de kabel *doorgesneden*! Met een mes!', en: 'Somebody has cut through the cable! With a knife!' },
  { id: 'verzinnen', acts: [0, 1], by: 'joost', on: ['joost'], nl: 'Ik *verzin* elke zin zelf. Twaalf meter lang!', en: 'I make up every sentence myself. Twelve metres of them!' },
  { id: 'sleuren', acts: [0, 1], by: 'joost', on: ['henk', 'kabel'], nl: 'De kabel *sleurt* die arme man door de hele kamer!', en: 'The cable is dragging that poor man across the whole room!' },
  { id: 'oplopen', acts: [1, 2], by: 'henk', on: ['accu'], nl: 'Het *loopt* maar *op*! Eén blokje, twee, drie, vier, vijf!', en: 'It just keeps rising! One bar, two, three, four, five!' },
  { id: 'uitstaan', acts: [3], by: 'sam', on: ['scherm', 'lamp'], key: 1, nl: 'Alles *staat uit*! Mijn spel ook!', en: 'Everything is off! My game too!' },
  { id: 'schijnen', acts: [3], by: 'joost', on: ['maan', 'gat'], key: 1, nl: 'De maan *schijnt* door het gat. Wat een beeld!', en: 'The moon is shining through the hole. What an image!' },
  { id: 'liggen', acts: [3, 4], by: 'wil', on: ['henk'], nl: 'Hij *ligt* op de grond. Zijn voeten zijn nog warm.', en: 'He is lying on the floor. His feet are still warm.' },
  { id: 'aankijken', acts: [3], by: 'sam', on: ['kat'], key: 1, nl: 'Iemand *kijkt* mij *aan*, daar boven op de kast.', en: 'Somebody is looking at me, up there on the cupboard.' },
  { id: 'grinniken', acts: [2, 3], by: 'sam', on: ['oma'], key: 2, nl: 'Hoor je dat? Achter de taart zit iemand te *grinniken*.', en: 'Do you hear that? Behind the cake somebody is chuckling.' },
  { id: 'terechtkomen', acts: [4], by: 'wil', on: ['vis', 'brievenbus', 'post'], key: 1, nl: 'Door het dak, door de goot, en dan hier *terechtkomen*. Arm dier.', en: 'Through the roof, through the gutter, and then to end up here. Poor animal.' },
  { id: 'happen', acts: [4], by: 'sam', on: ['oma', 'taart'], key: 2, nl: 'Zij *hapt* er gewoon in! Zonder vork!', en: "She's simply taking a bite! Without a fork!" },
  // how somebody or something is
  { id: 'lang', acts: [0, 1, 2], by: 'sam', on: ['papier'], key: 1, nl: 'Dat gedicht is veel te *lang*! Twaalf meter!', en: 'That poem is much too long! Twelve metres!' },
  { id: 'nep', acts: [0, 1, 2], by: 'sam', on: ['snor', 'henk'], key: 2, nl: 'Zijn snor vliegt weg! Die is *nep*!', en: "His moustache is flying off! It's fake!" },
  { id: 'trots', acts: [0, 1], by: 'wil', on: ['joost'], nl: 'Kijk hoe hij daar staat. Zo *trots* op zijn eigen gedicht.', en: 'Look at him standing there. So proud of his own poem.' },
  { id: 'stuk', acts: [0, 1, 2], by: 'henk', on: ['kabel'], nl: 'Hij is *stuk*! Ik heb één eind, maar waar is het andere?', en: "It's broken! I've got one end, but where is the other?" },
  { id: 'gevaarlijk', acts: [1, 2], by: 'wil', on: ['accu', 'bliksem'], key: 1, nl: 'Blijf daar weg! Dat grote ding is *gevaarlijk*!', en: 'Stay away from there! That big thing is dangerous!' },
  { id: 'krachtig', acts: [1, 2], by: 'henk', on: ['accu', 'bliksem'], nl: 'Heel *krachtig*, zeiden ze in de winkel. Genoeg voor de hele straat.', en: 'Very powerful, they said in the shop. Enough for the whole street.' },
  { id: 'blij', acts: [2, 3], by: 'wil', on: ['oma'], key: 1, nl: 'Wij zijn allemaal bang. Maar zij daar is *blij*. Kijk naar haar gezicht.', en: 'We are all scared. But she over there is happy. Look at her face.' },
  { id: 'voorzichtig', acts: [3], by: 'oma', on: ['wil'], key: 1, nl: 'Loop *voorzichtig*! Eerst voelen, dan pas een stap.', en: 'Walk carefully! Feel first, and only then a step.' },
  { id: 'wakker', acts: [4], by: 'sam', on: ['opa'], key: 2, nl: 'Zoveel lawaai, en nu pas wordt er iemand *wakker*.', en: 'So much noise, and only now somebody wakes up.' },
  { id: 'muisstil', acts: [4], by: 'wil', on: ['joost', 'kom'], key: 2, nl: 'Hoor je dat? Niets. Hij is eindelijk *muisstil*.', en: 'Do you hear that? Nothing. He is completely silent at last.' },
];

/** name: what we call it in English. big: how hard it should be to hit by accident. look: what you see, per moment. */
export const THING = {
  oma: { name: 'Grandma', big: 5, look: ['Grandma, eighty today. A knife in one hand, a smile on her face.', , , 'Grandma. The knife is down. Both hands are on the cake.', 'Grandma. One whole cake, one whole mouth.'] },
  opa: { name: 'Grandpa', big: 7, look: ['Grandpa. Asleep since the soup.', 'Grandpa. A coffee cup is about to join him. Still asleep.', 'Grandpa, now with a cup on his head. Still asleep.', , 'Grandpa. Eyes open, for the first time since the soup.'] },
  joost: { name: 'Uncle Joost', big: 5, look: ['Uncle Joost: beret, black sweater, chest out, reciting.', , , , 'Uncle Joost, inside a fishbowl. Not one more line.'] },
  wil: { name: 'Aunt Wil', big: 5, look: ['Aunt Wil. She was bringing the coffee.', 'Aunt Wil, both hands to her cheeks.', , 'Aunt Wil, on tiptoe, feeling her way through the dark.', 'Aunt Wil. Counting heads.'] },
  sam: { name: 'Sam', big: 5, look: ['Sam, eight years old, both feet off the floor.', 'Sam, eight years old. Best day of his life.'] },
  henk: { name: 'Henk', big: 5, look: ['Henk, the technician. He was pulling. Then nothing pulled back.', 'Henk, sliding into his own installation.', 'Henk, briefly part of the power grid.', 'Henk, flat on the floor, smoking slightly.', 'Henk, still flat. One arm has come back.'] },
  kat: { name: 'the cat', big: 2, look: ['The cat. She saw everything and will say nothing.', , , 'The cat. Two white eyes, and one paw against the fishbowl.'] },
  vis: { name: 'the fish', big: 2, look: ['A fish. It ought to be lower, and wetter.', , 'A fish, going down the gutter like a bobsleigh.', 'A fish, airborne again.', 'A tail. The rest went in first.'] },
  dak: { name: 'the roof', big: 14, look: ['The roof. There is not usually a fish on it.', , 'The roof. Now with skylight.'] },
  gat: { name: 'the hole', big: 0, look: ['A hole in the shape of a fish.'] },
  tafel: { name: 'the table', big: 6, look: ['The table. One leg is shorter than the others.'] },
  taart: { name: 'the cake', big: 3, look: ['The birthday cake. Not one slice is missing.', , , 'The cake, on the move.', 'The cake. Somebody is not going to share.'] },
  kabel: { name: 'the cable', big: 0, look: ['A thin black cable, in two parts. A very clean cut.'] },
  kast: { name: 'the cupboard', big: 8, look: ['A tall cupboard. Plates inside, cat on top.', 'A tall cupboard. Cat and fishbowl on top.'] },
  raam: { name: 'the window', big: 5, look: ['The window. Wide open, and nobody used it.'] },
  scherm: { name: 'the TV', big: 5, look: ['The TV. Sam was two points ahead.', , , 'The TV. Black.'] },
  accu: { name: 'the big battery', big: 7, look: ['A home battery as big as a fridge, with a warning triangle.', 'The home battery. All five bars are lit.', , 'The home battery. No bars.'] },
  zekering: { name: 'the fuse box', big: 2, look: ['The fuse box. All in order.', , , 'The fuse box, blown open. One little switch gave its life.'] },
  lamp: { name: 'the lamp', big: 3, look: ['The lamp above the table, halfway through a swing.', , , 'The lamp. Dark.'] },
  papier: { name: 'the poem', big: 1, look: ['A poem on twelve metres of paper. All one sentence.'] },
  koffie: { name: 'the coffee', big: 1, look: ['Coffee for three, on its way down.', 'Coffee, everywhere it should not be.'] },
  snor: { name: 'the moustache', big: 0, look: ['A moustache. Nobody is wearing it.'] },
  kom: { name: 'the fishbowl', big: 2, look: ['A fishbowl. No fish.', 'The fishbowl, wobbling next to the cat.', , 'The fishbowl. A paw is resting on it.', 'The fishbowl, upside down, occupied.'] },
  stof: { name: 'the dust cloud', big: 2, look: ['A cloud of dust from the attic.'] },
  brievenbus: { name: 'the mailbox', big: 4, look: ['The mailbox, out by the street.'] },
  post: { name: 'the letters', big: 0, look: ['Letters, pushed up by something bigger.'] },
  maan: { name: 'the moonlight', big: 6, look: [, , , 'Moonlight, straight into the living room.'] },
  tegel: { name: 'the wall tile', big: 0, look: ['A wall tile with a wise saying on it.'] },
  gang: { name: 'the hall', big: 5, look: ['The doorway to the hall. Coats on hooks.'] },
  plank: { name: 'the plank', big: 3, look: ['A plank on a toolbox. A seesaw, by accident.'] },
  bliksem: { name: 'the spark', big: 0, look: [, 'A spark as thick as an arm.'] },
  boek: { name: 'the fat book', big: 2, look: ['A fat book, A to Z, under the short table leg.'] },
  verwarming: { name: 'the radiator', big: 4, look: ['The radiator. Cold.'] },
  doosje: { name: 'the wall socket', big: 0, look: ['A little box on the wall. The cable goes in here.'] },
  fiets: { name: 'the bicycle', big: 3, look: ['A bicycle. It has nothing to do with this.'] },
  stoel: { name: 'the armchair', big: 9, look: ["Grandpa's armchair."] },
};

/** The last look that still holds at this moment. */
export function lookAt(name, act) {
  const list = THING[name].look;
  for (let i = act; i >= 0; i--) if (list[i]) return list[i];
  return list.find(Boolean);
}

/** First visit: who did it. Every alibi is Dutch, and only one of them is weak. */
export const SUSPECTS = [
  { who: 'opa', nl: 'Opa sliep. Hij heeft niets gezien.', en: 'Grandpa was asleep. He saw nothing.' },
  { who: 'joost', nl: 'Joost had zijn handen vol papier.', en: 'Joost had his hands full of paper.' },
  { who: 'wil', nl: 'Wil bracht net de koffie.', en: 'Wil was just bringing the coffee.' },
  { who: 'oma', nl: 'Oma had een mes. “Voor de taart”, zegt ze.', en: 'Grandma had a knife. “For the cake”, she says.', guilty: true },
  { who: 'sam', nl: 'Sam zat op de vloer en speelde een spel.', en: 'Sam was sitting on the floor, playing a game.' },
  { who: 'henk', nl: 'Henk trok aan de kabel. Hij had geen mes.', en: 'Henk was pulling the cable. He had no knife.' },
];

/** Later visits already know who. They get a deeper question. */
export const QUESTIONS = [
  {
    ask: 'We know who. But why did Grandma do it?', done: 'Twelve metres of poem, and he was only at metre three.',
    options: [
      { nl: 'Zij vond het gedicht veel te lang.', en: 'She thought the poem was much too long.', right: true },
      { nl: 'Zij wilde een nieuw dak.', en: 'She wanted a new roof.' },
      { nl: 'Zij was bang voor de kat.', en: 'She was afraid of the cat.' },
    ],
  },
  {
    ask: 'One thing is still odd. Who is Henk really?', done: 'A fake moustache, and a cable that leads to the house next door.',
    options: [
      { nl: 'Hij is de buurman. Hij wil gratis internet.', en: 'He is the neighbour. He wants free internet.', right: true },
      { nl: 'Hij is een vis.', en: 'He is a fish.' },
      { nl: 'Hij is de broer van de kat.', en: "He is the cat's brother." },
    ],
  },
  {
    ask: 'And who pushed the fishbowl off the cupboard?', done: 'One paw. Watch her in the dark.',
    options: [
      { nl: 'De kat. Zij doet dat altijd.', en: 'The cat. She always does that.', right: true },
      { nl: 'Niemand. Het was de wind.', en: 'Nobody. It was the wind.' },
      { nl: 'Opa, in zijn slaap.', en: 'Grandpa, in his sleep.' },
    ],
  },
];

/** Where to stand at each frozen moment: [u, v, distance] on a wide and on a tall screen. */
export const VIEWS = {
  wide: [[-0.02, 0.36, 11.2], [0.12, 0.3, 10.6], [0.16, 0.24, 9.8], [0.06, 0.3, 11.2], [0.12, 0.22, 12.6], [0, 0.2, 10]],
  tall: [[0.08, 0.42, 13], [0.3, 0.32, 12], [0.4, 0.26, 11.5], [0.1, 0.34, 13], [0.1, 0.2, 13], [-0.1, 0.2, 12]],
};

/** Two colours per stretch of time: [from t, ink, paper, night?]. */
export const INKS = [
  [-9, '#23352c', '#e3ead9'],
  [-0.84, '#1b2140', '#e6ebdf'],
  [0.95, '#3a1640', '#ffe14a'],
  [2.25, '#101a3a', '#b7d6ff', true],
  [3.62, '#2c0d14', '#ffb68a', true],
  [4.55, '#4a1230', '#f3e9ee'],
];

/** In the full replay: where each word is spoken, if not at its own frozen moment. */
export const MOMENT = {
  snijden: -2.0, doorsnijden: -2.0, lang: -3.3, dichter: -3.7, verzinnen: -3.0, trots: -3.4, jongen: -3.2, tafel: -2.8, woordenboek: -2.9, gang: -2.7, raam: -2.6, kast: -2.5, scherm: -3.5, tegel: -2.6, dooddoener: -2.6,
  aansluiting: -2.4, glasvezel: -1.9, stuk: -1.8, sleuren: -1.4, nep: -0.9, dragen: -1.1, vrouw: -0.6, gat: -0.5, vis: -0.3, stof: -0.35, springen: -0.05, dak: 0.05, stroom: 1.1, accu: 1.3, gevaarlijk: 1.5, krachtig: 1.6, oplopen: 1.2,
  verwarming: 1.8, blij: 2.6, uitstaan: 2.35, zekering: 2.3, liggen: 2.9, grinniken: 2.7, voorzichtig: 2.95, schijnen: 2.8, aankijken: 3.0, oog: 3.0, terechtkomen: 3.4, brievenbus: 3.45, post: 3.5, hoofd: 3.65, muisstil: 3.8, wakker: 3.9, happen: 4.15,
};
