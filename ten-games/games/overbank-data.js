// Overbank: thirty machines, twenty-four circuits.
// name, pilot, body, boost, grip (1 poor to 5 best), weight, colours, shape: hull length, width, nose, wings, fins, pods
export const MACHINES = [
  ['Plain Dealing', 'Ada Voss', 3, 3, 3, 1200, '#c8472b', '#f2e6cf', [4.4, 1.9, 1, 1, 1, 1]], ['Second Wind', 'Oke Mbata', 2, 5, 3, 1050, '#2a8f9e', '#ffd36a', [4.7, 1.7, 2, 1, 2, 2]], ['Old Heavy', 'Marta Kell', 5, 2, 2, 1980, '#5b6472', '#e0a03c', [4.2, 2.6, 0, 0, 1, 2]], ['Needle', 'Ilya Renn', 1, 3, 5, 820, '#e8e4da', '#3a4a8a', [5.2, 1.3, 3, 2, 1, 0]], ['Good Neighbour', 'Pell Aster', 4, 3, 2, 1500, '#4f8a4a', '#f0ead0', [4.3, 2.2, 1, 1, 0, 1]], ['Late Bus', 'Tomas Ibe', 4, 1, 4, 1720, '#e0b030', '#33302c', [4.6, 2.3, 0, 0, 2, 0]],
  ['Glass Jaw', 'Noor Sahl', 1, 5, 4, 780, '#9fdcec', '#d23f58', [4.8, 1.4, 2, 2, 2, 1]], ['Kettle', 'Bram Oduya', 3, 4, 2, 1340, '#b8683a', '#e9ddc8', [3.9, 2.2, 0, 1, 0, 2]], ['Two of Swords', 'Sef Ilunga', 2, 2, 5, 1010, '#3b3f58', '#c9d2e4', [4.9, 1.6, 3, 2, 0, 0]], ['Brass Tax', 'Hedy Marsh', 5, 3, 1, 1850, '#c79a3a', '#40302a', [4.1, 2.5, 1, 0, 2, 2]], ['Small Hours', 'Juno Park', 2, 4, 4, 930, '#2c2a4a', '#ff8a5a', [4.5, 1.6, 2, 1, 1, 1]], ['Overdue', 'Cass Lind', 3, 5, 1, 1290, '#d8d0c0', '#c8472b', [4.6, 2.0, 1, 1, 2, 2]],
  ['Long Division', 'Rae Quill', 4, 2, 3, 1430, '#486a9a', '#f2f2ea', [5.4, 1.9, 2, 0, 1, 1]], ['Paper Tiger', 'Wen Dao', 1, 4, 5, 760, '#f0923a', '#2b2b2b', [4.4, 1.5, 3, 2, 2, 0]], ['Ballast', 'Greta Holm', 5, 1, 3, 2150, '#3a4238', '#9fb08a', [4.0, 2.8, 0, 0, 0, 2]], ['High Tea', 'Percy Amadi', 3, 3, 4, 1120, '#e6b8c0', '#5a3a4a', [4.3, 1.8, 1, 1, 2, 1]], ['Cold Call', 'Ines Brandt', 2, 3, 5, 990, '#7fb8d8', '#1f3448', [4.8, 1.6, 2, 2, 1, 0]], ['Loose Change', 'Dov Harker', 4, 4, 1, 1560, '#8a8f98', '#d8c060', [4.2, 2.1, 1, 1, 1, 2]],
  ['Third Rail', 'Mina Osei', 2, 5, 2, 1080, '#f4f06a', '#26344a', [5.0, 1.5, 3, 1, 0, 2]], ['Hand Me Down', 'Lew Tarr', 4, 3, 3, 1390, '#7a5a48', '#cfc4a8', [4.3, 2.1, 0, 1, 1, 1]], ['Quiet Car', 'Yuki Arden', 3, 2, 5, 1060, '#30343a', '#8fe0c0', [5.1, 1.7, 2, 0, 0, 0]], ['Red Letter', 'Sol Vance', 2, 4, 4, 1000, '#d02c3c', '#ffffff', [4.7, 1.7, 3, 2, 2, 1]], ['Undertow', 'Kai Brennan', 4, 2, 4, 1480, '#1f5a68', '#bfe8dc', [4.9, 2.0, 1, 2, 0, 1]], ['Coin Toss', 'Etta Roe', 5, 5, 1, 1660, '#a8a090', '#e0483a', [4.0, 2.3, 0, 1, 2, 2]],
  ['Nine to Five', 'Olin Stead', 3, 3, 3, 1200, '#5a7a8a', '#e8d8b0', [4.4, 1.9, 1, 1, 1, 1]], ['Feather Bed', 'Isa Molina', 1, 5, 5, 700, '#f6f0ff', '#b48ae0', [4.2, 1.3, 2, 2, 0, 1]], ['Slow Burn', 'Abel Kwon', 5, 4, 2, 1790, '#5a2018', '#ff9a3c', [4.5, 2.4, 1, 0, 1, 2]], ['Free Lunch', 'Dara Finch', 4, 5, 3, 1310, '#58a868', '#fff2a0', [4.6, 1.9, 2, 1, 2, 2]], ['Last Word', 'Tove Eklund', 3, 5, 5, 1040, '#16181c', '#e8c25a', [5.3, 1.7, 3, 2, 1, 1]], ['Overbank', 'The champion', 5, 5, 4, 1400, '#f2efe6', '#ff4a2a', [5.2, 2.0, 3, 2, 2, 2]],
].map((m, i) => ({ i, name: m[0], pilot: m[1], body: m[2], boost: m[3], grip: m[4], w: m[5], c: m[6], t: m[7], shape: m[8] }));
export const THEMES = {
  port: { sky: ['#3d6f8e', '#f4c79a', '#3a5a68'], fog: [220, 1500], road: ['#7d8890', '#8a959c'], rail: '#e8573a', edge: '#f4e8d0', land: '#2f6474', sun: [-.6, .35, -.5], sunC: '#ffd0a0', kit: 'towers', cols: ['#8a6a5c', '#5a7480', '#c0836a', '#3f5866'], song: { mode: 'dorian', feel: 'race', bpm: 152, fast: 1, arp: .05 } },
  sand: { sky: ['#4a86b0', '#f2dcb4', '#c89a60'], fog: [260, 1700], road: ['#8a7460', '#94806a'], rail: '#2f8f9a', edge: '#fff0cc', land: '#d8ab6c', sun: [.5, .7, .3], sunC: '#fff0d0', kit: 'mesas', cols: ['#c8824a', '#a8643c', '#d89c60', '#8f5436'], song: { mode: 'phryg', feel: 'drive', bpm: 146, fast: 1 } },
  ice: { sky: ['#5a8cc0', '#e8f4fa', '#c0d8e4'], fog: [180, 1300], road: ['#7d92a4', '#8aa0b2'], rail: '#d8324a', edge: '#ffffff', land: '#e4f0f4', sun: [.3, .5, -.7], sunC: '#fff', kit: 'shards', cols: ['#b8d8e8', '#90bcd4', '#dcecf2', '#7aa4c0'], song: { mode: 'lydian', feel: 'race', bpm: 150, fast: 1, arp: .07 } },
  night: { sky: ['#070a1c', '#3a2a5c', '#0a0c18'], fog: [200, 1400], road: ['#5a6284', '#6a7296'], rail: '#4ff0d8', edge: '#ff5a9a', land: '#0d1020', sun: [.2, .8, .4], sunC: '#a8b8ff', kit: 'city', cols: ['#1c2038', '#262a48', '#30284a', '#161a30'], song: { mode: 'minor', feel: 'race', bpm: 158, fast: 1, lead: 'sawtooth' } },
  sky: { sky: ['#3a7ad0', '#d8ecff', '#f4f8ff'], fog: [400, 2400], road: ['#8c98a8', '#98a4b4'], rail: '#ffb02a', edge: '#ffffff', land: null, sun: [.4, .8, .2], sunC: '#fff8e8', kit: 'isles', cols: ['#7aa060', '#c8b890', '#e8e4d8', '#a89878'], song: { mode: 'major', feel: 'funk', bpm: 144, fast: 1 } },
  forge: { sky: ['#1c0e10', '#a83a1c', '#ff6a24'], fog: [160, 1200], road: ['#7a6a66', '#8a7872'], rail: '#ffc04a', edge: '#ff8a3a', land: '#c23c14', sun: [-.3, .6, .4], sunC: '#ffb080', kit: 'works', cols: ['#3a2c2a', '#4c3a34', '#2a2224', '#6a4434'], song: { mode: 'phryg', feel: 'heavy', bpm: 140, fast: 1, lead: 'sawtooth' } },
  green: { sky: ['#5a94b8', '#e4f0d4', '#6a8a5a'], fog: [240, 1500], road: ['#707868', '#7c8474'], rail: '#f0f0e4', edge: '#e8c24a', land: '#6a9450', sun: [.6, .6, .2], sunC: '#fff4d8', kit: 'trees', cols: ['#3f6b3c', '#54824a', '#2f5434', '#8a7a58'], song: { mode: 'mixo', feel: 'drive', bpm: 142, fast: 1 } },
  deep: { sky: ['#04060e', '#142a4a', '#04060e'], fog: [500, 2600], road: ['#7a80a4', '#8a90b4'], rail: '#ff6a5a', edge: '#b8c8ff', land: null, sun: [.7, .4, .5], sunC: '#dfe8ff', kit: 'rocks', cols: ['#4a4a5c', '#6a6478', '#38384a', '#8a8494'], song: { mode: 'minor', feel: 'race', bpm: 162, fast: 1, arp: .08, echo: .4 } },
};
// Corners on a grid: x,z[,height][:marks]. Marks cover the stretch after that corner.
// T tube, C outside of a pipe, H half-pipe, K corkscrew, L loop, J jump, O no rails, W wide, N narrow, D gravel, I ice, P boost pads, B recharge, M mines
export const CUPS = [
  { name: 'Harbour', tracks: [
    ['First Light', 'port', '0,0:B 3,0:P 6,0 8,1 8,4:W 6,6 6,8 3,9 0,8:P 0,4'],
    ['Salt Flats', 'sand', '0,0:B 4,0:P 8,0 10,2 9,5:D 6,5 5,7:P 7,9 5,11 1,10 -1,6:W'],
    ['Crane Yard', 'port', '0,0:B 3,0 5,2,1 5,5,2:H 8,6,2 9,9,1:P 6,11 2,10 3,7,1 0,5,1:P'],
    ['White Mile', 'ice', '0,0:B 5,0:P 9,0 10,3:I 7,4 7,7 10,8:P 9,11 4,11 1,9 2,5:I 0,3'],
    ['The Bow', 'green', '0,0:B 4,-1 7,1,2 7,4,4:J 7,8,2 4,10 1,9:P 2,6 0,4:W'],
    ['Night Market', 'night', '0,0:BP 4,0 6,2 5,4,1 8,5,2:T 11,7,2 9,10,1 5,9:P 3,11 0,9 1,5'] ] },
  { name: 'Quarry', tracks: [
    ['Switchback', 'sand', '0,0:B 5,0:P 8,1,1 4,3,2 8,5,3 4,7,4 8,9,3:P 5,12,1 0,11 -1,5'],
    ['Pipeworks', 'forge', '0,0:B 4,0,1:T 7,2,2 7,5,3:T 4,7,2 6,10,1:P 2,11 -1,8:C -1,4'],
    ['Thin Ice', 'ice', '0,0:B 3,0:N 7,1:I 9,4 6,5:P 8,8:I 5,10 2,8:O -1,9 -2,5:I -1,2'],
    ['Drop Zone', 'sky', '0,0,6:B 4,0,6:P 8,0,5:J 11,2,2 9,5,1 5,4,1:O 4,7,2 7,9,4 4,11,6:P 0,9,7 -1,4,7'],
    ['Gravel Pit', 'sand', '0,0:BP 5,-1 8,1:D 6,3 9,5 7,8:D 3,7 4,4,1:J 1,6 -2,8:P -2,3'],
    ['The Loop', 'night', '0,0:B 4,0:L 9,0 11,3:P 8,5,1 9,8,2 5,9,2:T 1,8,1 2,5 -1,4:P'] ] },
  { name: 'Summit', tracks: [
    ['Cloud Road', 'sky', '0,0,2:B 5,0,3:PO 9,1,5 9,5,7:O 6,6,8 6,9,7:P 3,11,5 0,9,4:J 1,5,3 -1,3,2'],
    ['Corkscrew', 'deep', '0,0:B 5,0:K 10,1 11,5,1 7,6,2:K 2,6,3 1,9,2:P 5,11,1 -1,12 -3,6'],
    ['Slag Run', 'forge', '0,0:B 3,0:M 7,-1 9,2:P 6,4 9,6:DW 7,9 3,8,1:J 0,10 -3,8 -1,5 -3,3:P'],
    ['Long Pipe', 'deep', '0,0:B 4,0,1:C 9,0,2:C 11,4,3 8,7,3:C 3,7,2 2,10,1:P -1,8 -2,3'],
    ['Pine Ridge', 'green', '0,0,1:B 3,0,2 5,3,4:N 3,5,5 6,8,6:J 10,8,3 11,4,2:P 8,2,1 9,-2 4,-3:W'],
    ['Glasshouse Row', 'night', '0,0:BP 3,2,1:H 7,1,2:H 9,4,2 6,6,1 9,8:P 6,11 2,9,1:H 0,11 -2,7 0,4'] ] },
  { name: 'Overbank', tracks: [
    ['Tidebreaker', 'port', '0,0:B 4,0:P 6,3,1:O 4,5,2:O 7,7,3:L 11,8,2 11,3,1:P 14,1 11,-3 4,-3:J'],
    ['Black Ice', 'ice', '0,0:BP 4,-1:I 6,2:IN 3,4,1 6,6,2:I 9,4,3:J 12,7,1 8,10:P 2,10:I -1,7 -2,3'],
    ['Furnace Door', 'forge', '0,0:B 3,0:K 8,0,1 9,4,2:T 5,5,3 6,9,4:J 2,11,1:M -2,9 0,6:P -3,3'],
    ['Weightless', 'deep', '0,0:B 5,0:LP 10,0 12,4,2:K 8,7,4 3,6,5:C 2,10,3 -2,10,1:J -4,5 -3,1'],
    ['High Wire', 'sky', '0,0,4:B 4,0,5:NO 8,2,7 7,5,8:NO 3,5,9 4,8,8:JO 8,9,5:P 7,12,3 1,12,3:O -1,7,3:N -1,3,3'],
    ['Overbank', 'night', '0,0:BP 4,0:K 9,-1,1 11,2,2:T 8,4,3 10,7,4:J 7,10,2:OP 3,9,1 4,6:L 0,7 -3,9:H -4,4 -3,1:M'] ] },
];
export const TRACKS = CUPS.flatMap((c, i) => c.tracks.map((t, j) => ({ id: i * 6 + j, cup: i, name: t[0], theme: t[1], pts: t[2] })));
