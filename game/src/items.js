// Nine garden items in three families: speed, projectile and trap, plus a
// shield and two comeback specials. The roulette table is weighted by race
// position: leaders draw defence, the back of the field draws a way back in.

export const ITEMS = [
  { id: 'sprout', name: 'Sprout Surge', icon: 'leaf', color: '#58b368', kind: 'boost',
    blurb: 'A burst of growing speed.' },
  { id: 'pollen-pod', name: 'Pollen Pod', icon: 'pod', color: '#e8a33d', kind: 'projectile',
    blurb: 'Fired ahead; spins the kart it meets.' },
  { id: 'thorn-trap', name: 'Thorn Trap', icon: 'thorn', color: '#7a4a8c', kind: 'trap',
    blurb: 'Dropped behind; one spin for whoever finds it.' },
  { id: 'leaf-shield', name: 'Leaf Shield', icon: 'shield', color: '#3e9e7a', kind: 'shield',
    blurb: 'A circling leaf that blocks one hit.' },
  { id: 'bee-buddy', name: 'Bee Buddy', icon: 'bee', color: '#e8c93d', kind: 'homing',
    blurb: 'Chases the kart ahead and stings it into a spin.' },
  { id: 'rain-barrel', name: 'Rain Barrel', icon: 'rain', color: '#4a86c9', kind: 'rain',
    blurb: 'A downpour that slows every rival ahead.' },
  { id: 'mist-veil', name: 'Mist Veil', icon: 'mist', color: '#b9d4d8', kind: 'mist',
    blurb: 'Slip through the pack, ghosted and quick.' },
  { id: 'gust-fan', name: 'Gust Fan', icon: 'gust', color: '#8fc9b8', kind: 'gust',
    blurb: 'A glasshouse gust: boost with a guarding swirl.' },
  { id: 'golden-seed', name: 'Golden Seed', icon: 'seed', color: '#e8b93d', kind: 'golden',
    blurb: 'The rare one: a long boost under a leaf shield.' },
];

export function itemById(id) {
  return ITEMS.find((item) => item.id === id) || ITEMS[0];
}

// Weights per item id for three position bands: leading (1st-3rd), midfield
// (4th-8th) and trailing (9th-12th). The field stays bunched without the
// result being decided by the draw.
const WEIGHTS = {
  leading: { sprout: 18, 'pollen-pod': 10, 'thorn-trap': 22, 'leaf-shield': 24, 'bee-buddy': 2, 'rain-barrel': 0, 'mist-veil': 4, 'gust-fan': 14, 'golden-seed': 0 },
  midfield: { sprout: 22, 'pollen-pod': 16, 'thorn-trap': 10, 'leaf-shield': 12, 'bee-buddy': 14, 'rain-barrel': 6, 'mist-veil': 8, 'gust-fan': 10, 'golden-seed': 2 },
  trailing: { sprout: 14, 'pollen-pod': 8, 'thorn-trap': 2, 'leaf-shield': 6, 'bee-buddy': 12, 'rain-barrel': 16, 'mist-veil': 12, 'gust-fan': 12, 'golden-seed': 14 },
};

export function rollItem(position, gridSize, random) {
  const band = position <= 3 ? WEIGHTS.leading : position >= gridSize - 3 ? WEIGHTS.trailing : WEIGHTS.midfield;
  let total = 0;
  for (const item of ITEMS) total += band[item.id] || 0;
  let pick = random() * total;
  for (const item of ITEMS) {
    pick -= band[item.id] || 0;
    if (pick <= 0) return item.id;
  }
  return 'sprout';
}

// Small deterministic generator so staged scenes and AI habits repeat exactly.
export function seededRandom(seed) {
  let state = seed >>> 0 || 1;
  return function next() {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}
