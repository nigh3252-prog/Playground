// Long Night: fifteen stretches of country between dusk and first light, and the ways between them.
// Each `run` is what you meet, in order. Lower case: things that fly at you. Upper case: the place itself.
//  d dart  r ring  l lance  k string  c carrier  b bloom  w shield  z seekers  t turret  p pod  n mines   then a count, then how they come (v s x o c h t)
//  A arch to pass under  S posts to weave  G gold hoops  P a gift  M a mate in trouble  B beacon  W wall with a hole  F fan  D doors  E end of the easy part  _ a breath
export const CRAFT = [
  { id: 'lark', n: 'Lamplighter', c: '#e8c050', t: '#3a4a6a', sp: 21, hp: 8, m: 'paint', d: 'Hold {x} and look at things. Let go.', need: 0 },
  { id: 'dart', n: 'Longstep', c: '#e0584a', t: '#e8e0d0', sp: 25, hp: 6, m: 'dash', d: '{x} goes through whatever is nearest. Keep pressing.', need: 0 },
  { id: 'drum', n: 'Kettle', c: '#6a8a5a', t: '#d8c89a', sp: 17, hp: 12, m: 'shell', d: '{x} sends one very large thing.', need: 0 },
  { id: 'bell', n: 'Forkline', c: '#5aa8d8', t: '#f0f4ff', sp: 20, hp: 7, m: 'arc', d: '{x} jumps from one to the next to the next.', need: 3 },
  { id: 'tide', n: 'Undertow', c: '#8a6ad0', t: '#ffd0f0', sp: 20, hp: 8, m: 'gather', d: 'Hold {x} and their shots come to you. Let go.', need: 7 },
  { id: 'comb', n: 'Longwave', c: '#f0f0e8', t: '#ff8a4a', sp: 19, hp: 7, m: 'beam', d: 'Hold {x}. It does not stop until you do.', need: 12 } ];
export const NEXT = [[1, 2], [3, 4], [4, 5], [6, 7], [7, 8], [8, 7], [9, 10], [10, 11], [11, 10], [12, 13], [12, 13], [13, 12], [14], [14], []];
export const STAGES = [
  { n: 'The Harbour', col: 0, g: 'sea', kit: 'harbour', len: 3000, seed: 11, boss: 'wheel', hid: 'arches', medal: 120,
    run: '_ d3v d3s G d5v P A d4x t3 A d5s G n5 A r2 d5o M A t4 d5h G A l2 d7v P A n7 d5x d7s G',
    say: [['Ines', 'Lamps on. Seven hops to the coast and we want to be there before it gets light.'], ['Marsh', 'Did anyone bring food?'], ['Odette', 'I brought food. I did not bring food for you.']], back: 'You went under every one of those bridges, didn\'t you.' },
  { n: 'Saltworks', col: 1, g: 'salt', kit: 'stacks', len: 3200, seed: 21, boss: 'cube', hid: 'beacons', medal: 150,
    run: '_ t4 d5v S d5x p2 B G l3 d5s S t5 r3 M A d7o B n7 P w2 d5h S p3 l3 G B d7x r3 t5 d7v P k1 G',
    say: [['Pell', 'Everything here tastes of crisps.'], ['Marsh', 'How do you know what it tastes of?'], ['Pell', 'My window\'s stuck.']], back: 'Three towers out. That opens the top road.' },
  { n: 'Cloud Stair', col: 1, g: 'cloud', kit: 'slabs', len: 3200, seed: 31, boss: 'umbrella', hid: 'hoops', medal: 150,
    run: '_ d5s G d7v r2 S G l3 b1 d5x P n5 G d7o M w2 r3 G S k1 d5h b1 G P l4 d7s n7 G c1 d5v G',
    say: [['Odette', 'It\'s quieter up here. Listen.'], ['Marsh', '...'], ['Marsh', 'Sorry, was I meant to hear something?']], back: 'You didn\'t miss a single one.' },
  { n: 'The Pylons', col: 2, g: 'plain', kit: 'pylons', len: 3400, seed: 41, boss: 'train', hid: 'mate', medal: 155,
    run: '_ d7v A t4 l3 S k1 d5x P A p3 r3 G d7s A w3 M t5 n7 S d7o b2 G A l4 P k1 d7h p3 A c1 d7x G',
    say: [['Ines', 'Keep under the wires. They\'re live.'], ['Pell', 'How live?'], ['Ines', 'Pell.']], back: 'I know a gap in the wires. Come on, I owe you.' },
  { n: 'The Drowned City', col: 2, g: 'sea', kit: 'city', len: 3400, seed: 51, boss: 'cable', hid: 'arches', medal: 160,
    run: '_ d5s A t5 d7v S G A r3 l3 P W d7x A p3 n7 M k1 A w3 G d7o S t6 A b2 d5h P W l4 A d9s c1 G A',
    say: [['Marsh', 'My aunt lived on the ninth floor. She had the only dry carpet in the street.'], ['Odette', 'Is that a true story?'], ['Marsh', 'It was a very good carpet.']], back: 'All the way through the streets. Show-off.' },
  { n: 'Storm Shelf', col: 2, arena: 1, g: 'storm', kit: 'shelf', seed: 61, boss: 'aces', hid: 'time', medal: 32,
    say: [['Ines', 'Four of theirs, and whoever they\'ve brought along. No road here. Turn how you like.'], ['Pell', 'I get sick when we turn how we like.']], back: 'That quick? Then we can still make the high crossing.' },
  { n: 'The Long Tunnel', col: 3, g: 'tube', kit: 'tunnel', len: 3300, seed: 71, boss: 'gate', hid: 'beacons', medal: 155,
    run: '_ d5s F d5v D l3 G W d7o B r3 F P n7 D w3 k1 F G B d7s W l4 b2 D P F r3 d7v B W n9 D d7o G F k1 l4',
    say: [['Marsh', 'Hello hello hello hello.'], ['Odette', 'He\'s been waiting all week to do that.']], back: 'There\'s a service shaft behind that last one. Up you go.' },
  { n: 'Glass Fields', col: 3, g: 'glass', kit: 'shards', len: 3500, seed: 81, boss: 'cube', hid: 'hoops', medal: 220,
    run: '_ d7x S t5 G r4 l4 k1 P d9v n9 G w3 S b2 d7s M p4 G A c1 d7o l4 P S G k2 r4 t6 d9h G b2 w3 d9x G',
    say: [['Pell', 'Somebody has to dust all this.'], ['Ines', 'Nobody has to dust this.'], ['Pell', 'It\'d bother me, though.']], back: 'Every hoop. The high road\'s open.' },
  { n: 'The Fleet', col: 3, arena: 1, g: 'cloud', kit: 'fleet', seed: 91, boss: 'fleet', hid: 'time', medal: 140,
    say: [['Ines', 'Three hulls. Take the lamps off each and they\'ll go home.'], ['Marsh', 'They\'ll go down, you mean.'], ['Ines', 'Home is down.']], back: 'Still time to cut across, if you like the cold.' },
  { n: 'Red Canyon', col: 4, g: 'canyon', kit: 'canyon', len: 3600, seed: 101, boss: 'train', hid: 'arches', medal: 225,
    run: '_ d7s A l4 W d7x P t6 A k1 S r4 n9 A G p4 d9o M W l5 A b2 w4 P S d9v A k2 t6 G c1 d7h A W l5 d9s A',
    say: [['Odette', 'I learnt to fly in here.'], ['Pell', 'Is that your paint on the wall?'], ['Odette', 'I learnt a lot of things in here.']], back: 'I didn\'t know you could fit under the last one.' },
  { n: 'The Ring Yard', col: 4, arena: 1, g: 'stars', kit: 'rings', seed: 111, boss: 'yard', hid: 'time', medal: 170,
    say: [['Marsh', 'They build them here and then they just leave them.'], ['Ines', 'Something\'s still switched on. Find what\'s feeding it.']], back: 'Done already? Then take the upper lane.' },
  { n: 'White Fog', col: 4, g: 'fog', kit: 'posts', len: 3500, seed: 121, boss: 'umbrella', hid: 'mate', medal: 230,
    run: '_ S l3 G d7v S r4 A P n9 S k2 d7s G W b3 l4 S M d9x w4 A P S r4 z3 G d9o S k2 l5 A c1 S d7v G',
    say: [['Pell', 'I can\'t see you.'], ['Marsh', 'I\'m waving.'], ['Pell', 'That doesn\'t help.'], ['Marsh', 'I know. I\'ve stopped.']], back: 'Follow my lamp. There\'s a way round the top of this.' },
  { n: 'The Underside', col: 5, g: 'under', kit: 'hang', len: 3700, seed: 131, boss: 'gate', medal: 290,
    run: '_ d9v S l5 W k2 P F d9s A r5 n9 D G w4 b3 S d9x M z4 W P k2 l5 F c1 A d9o t6 S G b3 W d9h D r5 l6 P d9s',
    say: [['Odette', 'Is it upside down or are we?'], ['Ines', 'Best not to settle it while you\'re flying.']] },
  { n: 'The High Battery', col: 5, g: 'snow', kit: 'guns', len: 3700, seed: 141, boss: 'hull', medal: 310,
    run: '_ t6 d9x p4 S l5 P A k2 t7 d9v G c1 n9 W r5 p4 M S d9o w4 A t7 P b3 l5 d9s G z4 S k2 c1 t7 d9h A l6 G',
    say: [['Marsh', 'My hands are cold.'], ['Pell', 'Wear the gloves.'], ['Marsh', 'I lent the gloves.'], ['Pell', 'To who?'], ['Marsh', 'You\'re wearing the gloves, Pell.']] },
  { n: 'First Light', col: 6, g: 'dawn', kit: 'dawn', len: 3000, seed: 151, boss: 'lantern', medal: 320,
    run: '_ d9v l5 d9s G k2 r5 P w4 d9x M c1 b3 G l6 d9o n9 z4 P k3 d9h r5 c1 G l6 d9v b3 P d9x',
    say: [['Ines', 'That\'s the coast. That\'s it, that\'s the last one.'], ['Odette', 'It\'s getting light.'], ['Marsh', 'We\'re late.'], ['Ines', 'We\'re a bit late. Go.']] } ];
export const CHAT = [['Marsh', 'I had soup before we left. I regret the soup.'], ['Pell', 'My seat squeaks. It\'s started squeaking in tune.'], ['Odette', 'Somebody\'s left their indicator on.'], ['Marsh', 'Do we get paid for the whole night or by the hop?'], ['Pell', 'If I doze off, somebody hum.'], ['Odette', 'I can see my house. No, that\'s a rock.'], ['Marsh', 'Whose jacket is this?'], ['Pell', 'I\'ve been writing a song. It only has the one line so far.'], ['Odette', 'You\'re doing well. Don\'t look round.'], ['Ines', 'Less talking.'], ['Marsh', 'Is it Thursday yet?'], ['Pell', 'What do you call the bit after dusk but before proper dark? I call it soup time.'], ['Odette', 'My mother flew this in a kettle with wings.'], ['Ines', 'Kettle\'s on when you get here.'], ['Marsh', 'I spy something beginning with D.'], ['Odette', 'Is it dark?'], ['Pell', 'I\'ve lost a glove. No, it\'s on my hand.']];
export const HELP = { Marsh: 'There\'s one behind me. There\'s definitely one behind me.', Pell: 'Little help? It\'s being quite rude back here.', Odette: 'I can\'t shake this one. I don\'t like saying that.' }, SAVED = { Marsh: 'You\'re my favourite. Don\'t tell the others.', Pell: 'Thank you. I\'m going to sit quietly for a bit.', Odette: 'I had it. ...Thank you.' }, LOST = { Marsh: 'I\'m hit, I\'m going down for a nap. See you at the next one.', Pell: 'That\'s me done. I\'ll walk.', Odette: 'Engine\'s out. Go on without me, it\'s fine, it\'s FINE.' };
export const ACES = [['Cole', '#d8483a', 'I\'ve had your number since the harbour.'], ['Wren', '#e8a83a', 'Do hold still.'], ['Tamsin', '#4ac0a0', 'Lovely night for it.'], ['Old Ferris', '#b0b0c0', 'I was doing this before you had teeth.']];
