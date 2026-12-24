// The rig: a round tower eight rooms about and eleven decks deep. Each room is thirteen by seven, drawn from under the ceiling to the floor.
// . air  # solid  - ledge  ^ spikes  * gives way  o ring  w grip  m plate overhead  ~ water  c pad  | pipe to climb  r rust  b stone  x cracked  v duct  g fan
// 1-4 whatever lives there  F flask  C coil  N note  T locker  A tool  B bench  P somebody  M the thing on the meter
export const DECKS = [
  { n: 'The Weather Deck', rows: [0], c: ['#7c8a94', '#a8b4b8', '#5c6a78'], p: 'panel', bg: '#4a5a68', glow: '#ffe0a0', fog: '#8a9cac', song: ['dorian', 'walk', 92] },
  { n: 'The Quarters', rows: [1, 2], c: ['#a87a58', '#c89a70', '#6a4a40'], p: 'plank', bg: '#58403a', glow: '#ffc070', fog: '#5a4038', song: ['mixo', 'swing', 96] },
  { n: 'The Works', rows: [3, 4], c: ['#6a7a8a', '#d09a40', '#3a4450'], p: 'panel', bg: '#2e3844', glow: '#ff9a40', fog: '#33404e', song: ['minor', 'march', 108] },
  { n: 'The Green', rows: [5, 6], c: ['#5a8a5a', '#8ac070', '#34543c'], p: 'soil', bg: '#284434', glow: '#b8ff80', fog: '#2c5040', song: ['lydian', 'calm', 84] },
  { n: 'The Wet', rows: [7, 8], c: ['#3a7a8a', '#60b8c0', '#1e4454'], p: 'tile', bg: '#16384a', glow: '#70e8ff', fog: '#16485a', song: ['minor', 'calm', 76] },
  { n: 'The Boilers', rows: [9], c: ['#8a4434', '#e07a3a', '#4a2420'], p: 'brick', bg: '#381a18', glow: '#ff6a30', fog: '#4a201a', song: ['phryg', 'heavy', 104] },
  { n: 'The Hole', rows: [10], c: ['#5a4a7a', '#a080e0', '#2a2040'], p: 'rock', bg: '#2c2050', glow: '#d090ff', fog: '#1c1430', song: ['phryg', 'race', 116] }];
export const TOOLS = [
  { id: 'hook', n: 'The Hook', s: '{y} by a ring. Or by somebody' }, { id: 'crawl', n: 'The Kneepads', s: 'Down. Ducts are only ducts' }, { id: 'cut', n: 'The Cutter', s: 'It goes through rust' }, { id: 'slam', n: 'The Weight', s: 'Down and {x}, off the ground' },
  { id: 'dash', n: 'The Runner', s: '{b}. Fans too' }, { id: 'jump2', n: 'The Bellows', s: '{a}, and {a}' }, { id: 'grip', n: 'The Gloves', s: 'Some walls have a grip on them' }, { id: 'breath', n: 'The Breather', s: 'The water will have you now' },
  { id: 'heavy', n: 'The Mallet', s: 'Hold {x}' }, { id: 'magnet', n: 'The Boots', s: 'Some ceilings are floors' }, { id: 'coat', n: 'The Coat', s: 'It is only warm' }, { id: 'throw', n: 'The Ticket', s: '{up} on a pad' }];
// what lies between a room and the next one round: . open  r rust  b stone  v duct  g fan  # nothing  > a shutter worked from the left  < from the right  W wide open  6 six readings
export const ROUND = ['......>.', '.r....v.', '.r..v.>b', '..g..r.<', '...rg..#', '.......b', '...r...g', '...g.b..', 'b...>.b.', '...r.b.g', '..6>#...'];
// what lies between a room and the one under it: [deck, room, column, kind]  H ladder  o ring  x cracked, with a ring  w grip  ~ water
export const UNDER = [[0, 6, 10, 'H'], [0, 2, 4, 'x'], [0, 7, 7, 'w'], [1, 4, 11, 'H'], [1, 7, 4, 'w'], [2, 0, 3, 'H'], [2, 5, 4, 'x'], [3, 2, 11, 'H'], [3, 7, 6, 'x'], [3, 5, 11, 'H'], [3, 0, 11, 'w'], [4, 5, 6, 'x'], [4, 2, 3, 'w'], [5, 7, 10, 'H'], [5, 3, 6, 'w'], [5, 0, 4, 'o'], [6, 1, 7, '~'], [6, 6, 10, '~'], [7, 2, 11, '~'], [7, 7, 4, 'H'], [8, 0, 6, 'H']];
// pads throw you to the far side: [from deck, from room, to deck, to room]
export const PADS = [[0, 3, 0, 7], [9, 1, 10, 5], [4, 0, 4, 4], [6, 4, 6, 0], [2, 7, 2, 3], [8, 5, 8, 1]];
export const GEAR = { '0,3': 'hook', '1,2': 'crawl', '1,1': 'cut', '4,4': 'slam', '4,7': 'dash', '5,2': 'jump2', '6,5': 'grip', '6,0': 'breath', '7,4': 'heavy', '8,6': 'magnet', '9,2': 'coat', '9,7': 'throw' };
export const LOCKERS = { '1,5': 'cook', '2,3': 'welder', '4,6': 'rigger', '5,1': 'gardener', '7,0': 'diver', '7,7': 'sparks' };
export const BOSSES = { '0,5': 0, '2,6': 1, '3,4': 2, '6,2': 3, '8,4': 4, '9,5': 5, '10,3': 6 };
export const HOT = ['9,3', '9,4', '9,5', '9,6'];
const R = (n, ...l) => ({ n, l });
export const ROOMS = [[
  R('The Landing', '', '', '', '...--........', '', '.P..B........', ''),
  R('Crates', '', '..........N..', '.........##..', '....##...##..', '....##.1.....', '..1.##.......', ''),
  R('The Crane', '......F......', '.....---.....', '', '..--.....--..', '', '....2.....1..', ''),
  R('The Boom', '', '', '....A....c...', '...###..---..', '.........1...', '.1...........', ''),
  R('The Long Gap', '....o....o...', '', '', '', '', '##.........##', '##^^^^^^^^^##'),
  R('The Aerial', '', '', '', '', '', '.......M.....', ''),
  R('Watch Hut', '', '..C.....----.', '.----........', '......--.....', '.....B.......', '....---......', ''),
  R('Nets', '..N..........', '..--.........', '.......c.....', '.....---.....', '..3..........', '.........2...', '')], [
  R('Lost Property', '.N...........', '.--....C.....', '......---....', '...--........', '..........1..', '....2........', ''),
  R('The Laundry', '', '.............', '......A......', '.....###.....', '...--...--...', '..1.......1..', ''),
  R('The Linen Store', '', '........###..', '..........#..', '.........A#..', '...--...###..', '..1......1...', ''),
  R('Bunks', '..N..........', '.---..---..--', '', '.---..---..--', '......3......', '..1.......1..', ''),
  R('The Stairwell', '', '......--.....', '..--......F..', '.........--..', '....--.......', '..2...1......', ''),
  R('The Canteen', '', '', '..T..........', '.----..--....', '.............', '...P....B....', ''),
  R('The Long Hall', '', '....--..--...', '', '..--..--.....', '.............', '...1.....2...', ''),
  R('The Boot Room', '.C...........', '.--...F......', '.....---.....', '..........--.', '......--.....', '..3.......1..', '')], [
  R('The Cold Tap', '', '.........F...', '........---..', '....--.......', '........4....', '......1......', ''),
  R('Showers', '..o......o...', '', '...........N.', '..--.......--', '.....--......', '.......1..3..', '#####^^^^####'),
  R('The Reading Room', '..N..........', '.---.........', '......--..--.', '.............', '..--.........', '.....4....1..', ''),
  R('The Lost Bunk', '', '..T..........', '..###........', '......--..c..', '.........---.', '..3..........', ''),
  R('Under Stairs', '', '', '.....--......', '..--.....--..', '.C...........', '.##...3......', ''),
  R('The Pantry', '..........F..', '.........---.', '....--.......', '.......--....', '.B...........', '.........2...', ''),
  R('The Card Table', '', '', '', '', '', '.......M.....', ''),
  R('The Locked Office', '', '..F.......N..', '.---....----.', '', '.....--......', '....c........', '')], [
  R('Goods In', '', '.....--......', '.........--..', '...--........', '.............', '......1..2...', ''),
  R('The Tool Crib', '', '..N..........', '..--..--.....', '.............', '........--...', '...B...P.....', ''),
  R('The Belt', '.F...........', '.--...o......', '', '......--.....', '', '..1..........', '####^^^^^##..'),
  R('The Fan Room', '......C......', '.....---.....', '..--.....--..', '.............', '..--.....--..', '.4.........4.', '###^^^^^^^###'),
  R('The Stamping Floor', '', '', '', '', '', '.......M.....', ''),
  R('The Counting House', '..N..........', '.---....--...', '.............', '......--.....', '.B...........', '.....1..2....', ''),
  R('Hot Rivets', '', '........--...', '...2.....F...', '..---...###..', '.........1...', '....3........', ''),
  R('The Weigh House', '', '.C.......N...', '.--.....---..', '....--.......', '.............', '..1.......3..', '')], [
  R('The Sump', '', '...........F.', '.c........---', '.--..o.......', '', '......2......', '####^^^^^^###'),
  R('Press Pits', '', '......N......', '.....---.....', '..--.....--..', '......1......', '', '##^^##.##^^##'),
  R('The Lower Belt', '', '........--...', '......1......', '.....--......', '...........2.', '......3......', ''),
  R('Cogs', '', '.....o.......', '.C...........', '.--.......--.', '......4......', '..1..........', '###^^^^^^^###'),
  R('The Weight Room', '', '......A......', '.....###.....', '..c.......--.', '.---.........', '....2.....1..', ''),
  R('The Rivet Line', '', '', '..--.....--..', '......N......', '.....---.....', '..3.......3..', ''),
  R('The Hoist', '..T..........', '.---....--...', '.............', '......--.....', '.............', '....1...2....', ''),
  R('The Runner Shop', '', '.F...........', '.--..........', '..........A..', '....--...###.', '..1..........', '')], [
  R('Seed Store', '.....F.......', '....---......', '.............', '.........--..', '...--........', '..1......2...', ''),
  R('The Potting Shed', '', '', '..T.......N..', '.---.....---.', '......--.....', '...B...P.....', ''),
  R('The Overgrown Lift', '', '.A...........', '.##..........', '.##.....--...', '.##..........', '.##.1.....3..', ''),
  R('Leaf Litter', '', '..C..........', '..--......--.', '.....--......', '.............', '...1......1..', '####^^..^####'),
  R('The Potato Beds', '', '..--.........', '........N....', '....--.---...', '.............', '..B.....1....', ''),
  R('The Way Down', '', '', '.--.......--.', '....--..--...', '......2......', '..1.......1..', ''),
  R('The Trellis', '', '.....###.....', '.....###.....', '.....###.....', '.....###.....', '..3..###..1..', ''),
  R('Mushrooms', '', '..F..........', '.---...--....', '.............', '....--.......', '..2.....4....', '')], [
  R('The Bee Room', '', '........A....', '.......###...', '..c..........', '.---....--...', '.....1...3...', ''),
  R('The Pond', '', '..N..........', '.---.........', '.........--..', '.............', '..1.......1..', '####~~~~~####'),
  R('The Hedge', '', '', '', '', '', '.......M.....', ''),
  R('The Climb', '......F......', '.....---.....', '.....w.......', '.....w###....', '.....w###....', '..1..w###.3..', ''),
  R('The Compost', '', '.C...........', '.--.....--...', '......c......', '.....---.....', '..4.......2..', ''),
  R('The Glove Tree', '', '......A......', '.....###.....', '..--.....--..', '.............', '.B..1...1....', ''),
  R('Roots', '..N..........', '.---.........', '.......--....', '....--.......', '.............', '...3.........', ''),
  R('The Tall Ferns', '', '.....F.......', '....---......', '.........--..', '.............', '..4....1.....', '')], [
  R('The Dry Room', '', '..T..........', '.---.....--..', '.............', '.............', '...B...P.....', ''),
  R('The Lock', '', '', '..--.....--..', '~~~~~~~~~~~~~', '~~~~~1~~~~~~~', '~~~~~~~~~~~~~', ''),
  R('The Baths', '', '.C...........', '.--..........', '~~~~~~~~~~~~~', '~~~~~2~~~~~~~', '~~1~~~~~~~~~~', ''),
  R('The Pump Hall', '', '..--.....N...', '........---..', '~~~~~~~~~~~~~', '~~~~~~~~2~~~~', '~~~~1~~~~~~~~', ''),
  R('The Mallet Shop', '', '', '......A......', '.....###.....', '..--.....--..', '....3...1....', ''),
  R('The Stone Door', '..F..........', '.---.........', '......--..--.', '.............', '..--.........', '......4......', ''),
  R('Barrels', '..N..........', '.---....--...', '~~~~~~~~~~~~~', '~~~~~~~~~~~~~', '~~~~1~~~~2~~~', '~~~~~~~~~~~~~', ''),
  R('The Battery', '', '........T....', '.......---...', '...--........', '.............', '......3...4..', '')], [
  R('The Upside Down', '..mmmmmmmmm..', '', '', '', '', '.............', '#^^^^#.#^^^^#'),
  R('The Cistern', '.F...........', '.--....c.....', '......---....', '~~~~~~~~~~~~~', '~~~~~~~~~~~~~', '~~~1~~~~~2~~~', ''),
  R('Deep Tiles', '~~~~~~~~~~~~~', '~~~~~~~~~~~~~', '~~--~~~~~~~~~', '~~~~~~~--~~~~', '~~~~~~~~~~~~~', '~~~4~~~~~1~~~', ''),
  R('The Filter', '~~~~~~~~~~~~~', '~N~~~~~~~~~~~', '~--~~~~~~~~~~', '~~~~~2~~~~~~~', '~~~~~~~~~~~~~', '~B~~~~~~~~3~~', ''),
  R('The Drain', '', '', '', '', '', '.......M.....', ''),
  R('Silt', '', '.......c.....', '..--..---....', '.............', '....--.......', '..3.......1..', ''),
  R('The Boot Locker', '', '......A......', '.....###.....', '..--.....--..', '.............', '...4.....2...', ''),
  R('The Old Meter', '..F..........', '.---...N.....', '......---....', '.............', '..........--.', '..1.....3....', '')], [
  R('The Warm Stair', '..C..........', '.---.........', '.........--..', '....--.......', '.............', '.........1...', ''),
  R('The Boiler Crew', '', '..........--.', '.....--......', '.............', '.........c...', '..B...P......', ''),
  R('The Coat Hook', '...mmmmmmm...', '', '', '', '.##.......##.', '.##.......A#.', '###^^^^^^^###'),
  R('The Flue', '', '..--.....--..', '.............', '....--.--....', '......2......', '..1.......1..', ''),
  R('The Firebox', '', '......F......', '.....---.....', '..--.....--..', '.............', '....3...4....', '##^^#####^^##'),
  R('The Burner', '', '', '', '', '', '.......M.....', ''),
  R('Ash', '', '..N..........', '.---.....--..', '......--.....', '.............', '....1....3...', ''),
  R('The Ticket Office', '', '......A......', '.....###.....', '..--.....--..', '.............', '..B......2...', '')], [
  R('The Third Quarter', '...mmmmmmm...', '', '', '.............', '.............', '.............', '#^^^^^^^^^^^#'),
  R('Half Way About', '', '..C..........', '.---..o......', '.........--..', '.............', '..1..........', '####^^^^^^###'),
  R('The Last Bench', '', '......N......', '.....---.....', '.............', '.............', '..B...P......', ''),
  R('The Reading', '', '', '', '', '', '.......M.....', ''),
  R('The Bottom', '', '', '', '', '', '......N......', ''),
  R('The Echo', '', '..F..........', '.---.........', '.......--....', '.............', '..B..c..2....', ''),
  R('The First Quarter', '', '.....o....o..', '', '..3..........', '.---.........', '.............', '###^^^^^^^^##'),
  R('The Hum', '', '..N...##.....', '.---..##.....', '......##..--.', '......##.....', '..4...##..1..', '')]];
// everybody aboard, and what they say as the readings come in
export const PEOPLE = {
  '0,0': { n: 'Bram', look: { cloth: '#c8883a', trim: '#e8dcc0', leg: '#3a4450', skin: '#a8704a', head: 'cap' }, l: [['You will be the meter reader. There are seven.', 'Nobody has read them in nine years, so the estimate is quite high.'], ['One down. I have a flask on the go if you are ever up here.'], ['The boat goes back when you do. No rush. I brought a crossword.'], ['Eleven letters, "of or like a duct".'], ['It was not "ductiferous".'], ['Six! They will have to print a longer form.'], ['That is all of them. Shall we?']] },
  '1,5': { n: 'Odile', look: { cloth: '#f0ece0', trim: '#c84a4a', leg: '#4a4a58', skin: '#8a5a3c', head: 'bun' }, l: [['Everyone left on a Thursday. Thursday was pie.', 'I still make it. It is a lot of pie.'], ['The kitchen things are in the locker, up there. I do not need all of them.'], ['Is it still raining up top? It used to do that.'], ['If you see a big ladle in the Works, it is mine.'], ['The lights came up a bit just then. Was that you?'], ['I put a plate by for you.'], ['It went quiet down there. I liked the hum. I will get used to it.']] },
  '3,1': { n: 'Anders', look: { cloth: '#4a6a9a', trim: '#e8c04a', leg: '#2a3240', skin: '#e0b08a', head: 'cap' }, l: [['Sign for anything you take. The book is there.', 'There is no pen.'], ['You need to go down hard on some of these floors. I keep saying.'], ['The fans never stop. I have stopped hearing them. I have stopped hearing most things.'], ['The press is off? Now I can hear the clock.'], ['Which is slow.'], ['I have found the pen.'], ['Sign here.']] },
  '5,1': { n: 'Marguerite', look: { cloth: '#6a9a4a', trim: '#f0d890', leg: '#5a4a34', skin: '#c08860', head: 'hat' }, l: [['It was three tomato plants.'], ['Then I went on holiday.'], ['It does not mean anything by it. It is just growing.'], ['There are gloves on the tree. I do not know how. They were in my pocket.'], ['You cut the hedge back. It needed it.'], ['Take some tomatoes.'], ['Really, take some.']] },
  '7,0': { n: 'Sol', look: { cloth: '#2a5a6a', trim: '#e87a3a', leg: '#1e2e38', skin: '#d8a078', head: 'hood' }, l: [['It leaks.'], ['It has always leaked. That is why there are eleven decks.', 'There were nine.'], ['The water is very clean. Nobody goes in it.'], ['I count the drips. It is a job.'], ['You pulled the plug on the Drain? I had only got to six million.'], ['One.'], ['One. No. It has stopped.']] },
  '9,1': { n: 'Ines', look: { cloth: '#8a3a2a', trim: '#f0c060', leg: '#2a2020', skin: '#7a4a30', head: 'cap' }, l: [['You found the way down, then. Hang your coat up. No, the other one.'], ['It is forty degrees through there without a coat, and fifty with.'], ['We bank the fires at ten. We have been banking them for nine years.'], ['The pad goes over to the other side. You need a ticket.'], ['The office is through the Burner. I would not go today.'], ['You put it out. It is almost pleasant.'], ['There is one under us. We do not send a bill for that one.']] },
  '10,2': { n: 'The Last Reader', look: { cloth: '#5a5a6a', trim: '#d0b0ff', leg: '#2a2a34', skin: '#c8c0d0', head: 'cap' }, l: [['Oh, good. Is it five yet?', 'I came to read the meter. It started reading me.'], ['Six for the door. I have three. I lent somebody the rest.'], ['Six for the door.'], ['Six for the door.'], ['Six for the door.'], ['After you. I will hold the clipboard.'], ['Is it five yet?']] }
};
// the notes left about, in the order the rooms come
export const NOTES = ['Whoever keeps moving the crates, stop. If it is the crates, also stop.', 'Net mending: Tuesdays. Net tearing: apparently all week.', 'FOUND: one glove, left. FOUND: one glove, left. FOUND: one glove, left.', 'To the top bunk. You snore in a different voice from the one you talk in.', 'Shower rota. A: 6.00. B: 6.10. The Thing in Cubicle Three: whenever it likes.', 'Overdue: "The Joy of Bolts". Fine now exceeds the value of the rig.', 'Memo. The hole is not to be referred to as "the hole". It is an "aperture of interest".', 'Tools signed out: spanner (Pete), spanner (Pete), spanner (Pete), Pete (unknown).', 'Total weight out does not equal total weight in. It is heavier going out. Ask nobody.', 'Payroll. Day shift 44. Night shift 45. There is no night shift.', 'Do not feed the press. It has been fed.', 'Rivets left: 1. If found, please do not use. Sentimental.', 'Tomatoes: 3. Tomatoes: 9. Tomatoes: they have asked me to stop counting.', 'The potatoes have turned to face the door again.', 'I put my ear to the pond and I could hear the canteen. Pie, by the sound of it.', 'The roots go down six decks. We are on seven.', 'Pump log. On. On. On. On. Off? On.', 'If the barrels are knocking, knock back. Twice is polite.', 'Filter changed. Found in filter: a hat, a clock, last Wednesday.', 'This meter was retired after it guessed right.', 'Ash collected today: 2 tonnes. Coal delivered since March: none.', 'We lowered a microphone. It lowered one back.', 'It is not a loud sound. It is just that it is the right size.', 'FINAL READING. Units used: all. Units owed: none. Signed for: you.'];
