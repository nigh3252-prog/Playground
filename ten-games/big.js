// The ten large games. deep: they keep their own saves, menus and music.
export default [
  { id: 'ledge', name: 'Last Ledge', deep: 1, line: 'Twelve fighters, narrow places. The more it hurts, the further you fly.', col: '#2f6f73', music: null,
    keys: [['ls', 'Move'], ['a', 'Jump, and again in the air'], ['x', 'Attack: flick a direction for a strong one'], ['b', 'Special: each direction is a different one'], ['rt', 'Shield, roll, air dodge'], ['rb', 'Grab, then a direction to throw'], ['rs', 'Strong attack']], tip: 'Get back to the edge and hold on. Falling is only over when you stop trying.' },
  { id: 'overbank', name: 'Overbank', deep: 1, line: 'Thirty machines, twenty-four roads, and no rule against pushing.', col: '#d2492c', music: null,
    keys: [['ls', 'Steer'], ['a', 'Go'], ['x', 'Brake, turns tighter'], ['b', 'Boost, spends energy'], ['lt', 'Hold in a corner to slide through it'], ['lb', 'Barge left'], ['rb', 'Barge right'], ['y', 'Spin']], tip: 'Barge one into another and they both go. Wrecking someone refills your energy.' },
];
