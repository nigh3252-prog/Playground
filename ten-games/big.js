// The ten large games. deep: they keep their own saves, menus and music.
export default [
  { id: 'ledge', name: 'Last Ledge', deep: 1, line: 'Twelve fighters, narrow places. The more it hurts, the further you fly.', col: '#2f6f73', music: null,
    keys: [['ls', 'Move'], ['a', 'Jump, and again in the air'], ['x', 'Attack: flick a direction for a strong one'], ['b', 'Special: each direction is a different one'], ['rt', 'Shield, roll, air dodge'], ['rb', 'Grab, then a direction to throw'], ['rs', 'Strong attack']], tip: 'Get back to the edge and hold on. Falling is only over when you stop trying.' },
  { id: 'overbank', name: 'Overbank', deep: 1, line: 'Thirty machines, twenty-four roads, and no rule against pushing.', col: '#d2492c', music: null,
    keys: [['ls', 'Steer'], ['a', 'Go'], ['x', 'Brake, turns tighter'], ['b', 'Boost, spends energy'], ['lt', 'Hold in a corner to slide through it'], ['lb', 'Barge left'], ['rb', 'Barge right'], ['y', 'Spin']], tip: 'Barge one into another and they both go. Wrecking someone refills your energy.' },
  { id: 'spring', name: 'Highspring', deep: 1, line: 'A dry town, twelve high places, a hundred wheels to turn.', col: '#c8502e', music: null,
    keys: [['ls', 'Move'], ['a', 'Jump. Keep the rhythm and the third goes highest'], ['x', 'In the air: dash at what is marked. On the ground: spin'], ['lt', 'In the air: drop hard. Running, then jump: a long one'], ['b', 'Talk, go in'], ['rs', 'Look around']], tip: 'Kick off walls. Dash from lamp to lamp and you never have to land.' },
  { id: 'bells', name: 'Six Bells', deep: 1, line: 'A valley gone quiet. Six bells to ring, and seven places to go down into.', col: '#3a6a8a', music: null,
    keys: [['ls', 'Move'], ['x', 'Sword. Hold and let go to spin'], ['a', 'Roll'], ['b', 'Use what is in your other hand'], ['lt', 'Raise the shield and face them'], ['lb', 'Change tool'], ['y', 'Talk'], ['rs', 'Look around']], tip: 'Knock one into the rest. If a thing looks out of place, try something on it.' },
  { id: 'longnight', name: 'Long Night', deep: 1, line: 'Seven hops from dusk to the coast, and more than one way to get there.', col: '#7a4048', music: null,
    keys: [['ls', 'Fly'], ['a', 'Shoot. Hold it'], ['x', 'What your craft does'], ['lb', 'Roll, either way'], ['y', 'Flare, when the lamp is full'], ['rt', 'Hurry'], ['lt', 'Slow down'], ['b', 'Turn right round, in open sky']], tip: 'Shoot them while they are bunched up. Most stretches have a second way out.' },
];
