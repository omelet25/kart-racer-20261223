// Nine botanical circuits in three cups. Each course is a recipe of road
// sections: [length in segments, curve strength, hill height]. The track
// builder eases between sections, so a course is pure data and adding one
// more circuit never touches the renderer or the race logic.

export const LAPS_PER_RACE = 3;

export const CUPS = [
  { id: 'seedling', name: 'Seedling Cup', blurb: 'Gentle glasshouse loops for first blooms.' },
  { id: 'fern', name: 'Fern Cup', blurb: 'Shaded arcades, tighter bends, taller hedges.' },
  { id: 'orchid', name: 'Orchid Cup', blurb: 'The show houses: fast, twisty and unforgiving.' },
];

// Palette keys: sky gradient, ground stripes, road stripes, kerb stripes,
// foliage tones, one accent, and the roadside prop pair for the course.
export const COURSES = [
  {
    id: 'fern-hollow', name: 'Fern Hollow Circuit', cup: 'seedling',
    blurb: 'A soft opening loop under dripping fern fronds.',
    sky: ['#a8d8b9', '#e8f3d8'], ground: ['#4d8f57', '#47854f'],
    road: ['#8a7f72', '#83776a'], kerb: ['#e8e0cc', '#b85c38'],
    leaf: '#2f6b3a', leafDark: '#1f4d2a', accent: '#e9b44c',
    prop: 'fern', propAlt: 'pot',
    sections: [[26, 0, 0], [30, 2, 8], [24, 0, 14], [32, -3, 6], [26, 0, -6], [30, 3, -10], [28, -2, 4], [30, 0, 0]],
  },
  {
    id: 'terracotta-terrace', name: 'Terracotta Terrace', cup: 'seedling',
    blurb: 'Sun-warmed pots, wide sweeps and one brave hairpin.',
    sky: ['#bfe0d2', '#f6ecd2'], ground: ['#7fae56', '#76a34e'],
    road: ['#9b7a5e', '#937257'], kerb: ['#f2e3c2', '#c96f3f'],
    leaf: '#4a7c3a', leafDark: '#33582a', accent: '#d97b4f',
    prop: 'pot', propAlt: 'shrub',
    sections: [[24, 0, 0], [34, 3, 10], [22, -2, 18], [26, 0, 8], [20, -5, -4], [30, 2, -14], [28, 4, 0], [26, 0, -4]],
  },
  {
    id: 'mossbank-loop', name: 'Mossbank Loop', cup: 'seedling',
    blurb: 'Velvet moss banks and a rhythm of left-right esses.',
    sky: ['#9fd3c0', '#e2f0d4'], ground: ['#3f7d4c', '#397145'],
    road: ['#7d7a6e', '#757267'], kerb: ['#e6e2c8', '#7a9a4e'],
    leaf: '#27603c', leafDark: '#18452a', accent: '#cfe08a',
    prop: 'mushroom', propAlt: 'fern',
    sections: [[22, 0, 0], [24, 3, 6], [24, -3, 12], [24, 3, 4], [24, -4, -8], [26, 0, -12], [28, 2, 0], [26, 0, 0]],
  },
  {
    id: 'citrus-orangery', name: 'Citrus Orangery', cup: 'fern',
    blurb: 'Orange trees in rows and a long downhill straight.',
    sky: ['#a5dcc4', '#f3efc8'], ground: ['#5d9a4e', '#549047'],
    road: ['#8f7d66', '#87755f'], kerb: ['#f4e8c4', '#e08a3c'],
    leaf: '#35703a', leafDark: '#23512c', accent: '#f09a3e',
    prop: 'citrus', propAlt: 'pot',
    sections: [[30, 0, 6], [28, -3, 16], [24, 0, 22], [34, 2, -18], [22, 5, -8], [26, -2, 0], [30, 0, -6], [24, 3, 2]],
  },
  {
    id: 'bamboo-arcade', name: 'Bamboo Arcade', cup: 'fern',
    blurb: 'A green colonnade where the bends keep coming.',
    sky: ['#93cdb4', '#dff0d2'], ground: ['#478a52', '#407f4b'],
    road: ['#7e7c6a', '#76745f'], kerb: ['#e9e4c6', '#5d8a4a'],
    leaf: '#2c6e46', leafDark: '#1c4f32', accent: '#d8e6a0',
    prop: 'bamboo', propAlt: 'fern',
    sections: [[20, 0, 0], [22, 4, 8], [22, -4, 14], [20, 5, 6], [22, -5, -6], [24, 3, -12], [22, -3, 0], [24, 0, 0], [20, 2, 4]],
  },
  {
    id: 'waterlily-basin', name: 'Waterlily Basin', cup: 'fern',
    blurb: 'Boardwalks over still ponds, slick with mist.',
    sky: ['#a9dcd8', '#e6f2da'], ground: ['#4b8f6a', '#43845f'],
    road: ['#8b7c64', '#83745c'], kerb: ['#eef0d2', '#4e8a7a'],
    leaf: '#2a6b52', leafDark: '#1a4d3a', accent: '#e8a7bf',
    prop: 'lily', propAlt: 'reed',
    sections: [[26, 0, 0], [30, 2, 4], [26, -4, 10], [24, 0, 16], [28, 4, 2], [24, -3, -10], [30, 1, -6], [26, 0, 0]],
  },
  {
    id: 'orchid-glasshouse', name: 'Orchid Glasshouse', cup: 'orchid',
    blurb: 'The show house: plum shadows and petal drifts.',
    sky: ['#b7d8c8', '#f0e6da'], ground: ['#527a4e', '#4a6f46'],
    road: ['#84706a', '#7c6862'], kerb: ['#f0e2d2', '#9a5a7a'],
    leaf: '#38603e', leafDark: '#25452e', accent: '#c97ba6',
    prop: 'orchid', propAlt: 'pot',
    sections: [[22, 0, 4], [26, 5, 12], [20, -3, 20], [24, 0, 8], [20, -6, -6], [26, 3, -16], [24, 5, 0], [22, -2, 6], [22, 0, -4]],
  },
  {
    id: 'cactus-court', name: 'Cactus Court', cup: 'orchid',
    blurb: 'Dry gravel, spiky corners and nowhere to hide.',
    sky: ['#b5ddc9', '#f6ecca'], ground: ['#93a854', '#8a9c4c'],
    road: ['#a0805c', '#977854'], kerb: ['#f2e4bc', '#b8623a'],
    leaf: '#4a7a44', leafDark: '#335c30', accent: '#e5c15c',
    prop: 'cactus', propAlt: 'shrub',
    sections: [[24, 0, 0], [28, -4, 10], [22, 3, 18], [26, 0, 6], [20, 6, -8], [24, -5, -14], [28, 2, 0], [24, 0, 4]],
  },
  {
    id: 'alpine-rockery', name: 'Alpine Rockery', cup: 'orchid',
    blurb: 'A climbing finale over stone terraces and pines.',
    sky: ['#a3d2c2', '#e9f0dc'], ground: ['#5b8a58', '#52804f'],
    road: ['#7f7a70', '#777268'], kerb: ['#ece8d4', '#6a7a8a'],
    leaf: '#2e5f42', leafDark: '#1e4630', accent: '#e8eef2',
    prop: 'pine', propAlt: 'rock',
    sections: [[22, 0, 8], [26, 3, 22], [22, -4, 30], [24, 0, 18], [20, 6, 2], [26, -3, -20], [24, 4, -12], [22, 0, -6], [20, -2, 0]],
  },
];

export function coursesInCup(cupId) {
  return COURSES.filter((course) => course.cup === cupId);
}

export function cupOf(course) {
  return CUPS.find((cup) => cup.id === course.cup);
}

export function courseById(id) {
  return COURSES.find((course) => course.id === id) || COURSES[0];
}
