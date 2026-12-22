// The twelve-racer grid. Every racer is a garden character with its own kart
// colours and a small stat spread, so the field reads as twelve distinct
// karts in a screenshot and drives a little differently in a race.

export const RACERS = [
  { name: 'Poppy', body: '#d64541', dark: '#8f2b28', accent: '#f6d8a8', speed: 0.99, accel: 1.02, grip: 1.0, skill: 0.94 },
  { name: 'Basil', body: '#3e9e5f', dark: '#256b3e', accent: '#eaf3c8', speed: 1.0, accel: 0.98, grip: 1.03, skill: 0.96 },
  { name: 'Fern', body: '#2a7f8c', dark: '#1a5560', accent: '#cfe8d8', speed: 0.98, accel: 1.04, grip: 1.05, skill: 0.92 },
  { name: 'Marigold', body: '#e8912d', dark: '#a05e16', accent: '#fbe8b8', speed: 1.02, accel: 0.96, grip: 0.97, skill: 0.97 },
  { name: 'Violet', body: '#7a5aa8', dark: '#4f3870', accent: '#e4d8f4', speed: 0.99, accel: 1.0, grip: 1.02, skill: 0.93 },
  { name: 'Clover', body: '#67b34a', dark: '#41752c', accent: '#f2f6d0', speed: 0.97, accel: 1.06, grip: 1.04, skill: 0.9 },
  { name: 'Rowan', body: '#a84a3a', dark: '#6e2f24', accent: '#f0dcc0', speed: 1.03, accel: 0.94, grip: 0.95, skill: 0.98 },
  { name: 'Juniper', body: '#35608c', dark: '#213f5e', accent: '#d4e6f2', speed: 1.0, accel: 1.0, grip: 1.0, skill: 0.95 },
  { name: 'Sorrel', body: '#c9b458', dark: '#8a7a34', accent: '#f8f2d4', speed: 0.98, accel: 1.03, grip: 1.01, skill: 0.91 },
  { name: 'Thyme', body: '#5a8a7a', dark: '#3a5c50', accent: '#dcefe2', speed: 1.01, accel: 0.97, grip: 0.99, skill: 0.96 },
  { name: 'Hazel', body: '#8a5a3a', dark: '#5c3a24', accent: '#eeddc2', speed: 1.02, accel: 0.95, grip: 0.96, skill: 0.94 },
  { name: 'Bramble', body: '#4a3a6b', dark: '#2e2445', accent: '#d8cdea', speed: 1.04, accel: 0.92, grip: 0.94, skill: 0.99 },
];

export const GRID_SIZE = RACERS.length;

// Championship points for places 1..12 in a cup race.
export const CUP_POINTS = [15, 12, 10, 8, 7, 6, 5, 4, 3, 2, 1, 0];

export function ordinal(place) {
  const suffix = place === 1 ? 'st' : place === 2 ? 'nd' : place === 3 ? 'rd' : 'th';
  return place + suffix;
}
