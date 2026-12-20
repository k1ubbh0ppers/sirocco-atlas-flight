// Sirocco Atlas — the charted desert. A seeded generator lays out mesas,
// hoodoos, oasis palms, scrub and rocks once at load, so every pilot flies
// the same canyon and the screenshots are reproducible. The river, runway,
// survey rings and balloon camp are hand-placed to match the mission route
// in config.js.

import { MISSIONS, WORLD } from "./config.js";

// Small deterministic PRNG (mulberry32). Seeded, never Math.random, so the
// terrain is identical on every load and in every screenshot.
export function makeRandom(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// The river snakes north through the canyon. Its centreline is a sum of
// sines, which also lets the physics ask "how close to the water am I?"
// for the low-level photo leg.
export function riverCentreX(z) {
  // Fitted so the channel passes east of Oasis Field, under Ring 1's
  // approach, through the River Bend ring and into the confluence pool.
  return 6 + Math.sin(z * 0.00112 + 1.2) * 485 + Math.sin(z * 0.00223 + 5.0) * 176;
}

export function buildRiver() {
  const points = [];
  for (let z = 3600; z >= -4200; z -= 160) {
    points.push({ x: riverCentreX(z), z, width: 95 + Math.sin(z * 0.004) * 26 });
  }
  return points;
}

// Keep scatter clear of the runway strip and the river channel so the
// approach stays readable and the water stays turquoise.
function isClearOfRoutes(x, z) {
  if (Math.abs(x) < 150 && Math.abs(z) < 560) return false;
  if (x * x + z * z < 680 * 680) return false; // keep the field bowl open
  if (Math.abs(x - riverCentreX(z)) < 130) return false;
  for (const mission of MISSIONS) {
    const dx = x - mission.x;
    const dz = z - mission.z;
    if (dx * dx + dz * dz < 170 * 170) return false;
  }
  return true;
}

export function buildTerrain() {
  const rand = makeRandom(20261220);
  const mesas = [];
  const hoodoos = [];
  const palms = [];
  const scrub = [];
  const rocks = [];
  const pools = [];

  // Layered mesa plateaus: the signature silhouette of the canyon. Taller
  // and wider further from the river, with a strata seed for banding.
  for (let i = 0; i < 150; i += 1) {
    const x = (rand() * 2 - 1) * WORLD.bound;
    const z = (rand() * 2 - 1) * WORLD.bound - 700;
    if (!isClearOfRoutes(x, z)) continue;
    const distFromRiver = Math.abs(x - riverCentreX(z));
    mesas.push({
      x, z,
      width: 240 + rand() * 520,
      height: 55 + rand() * 150 + Math.min(70, distFromRiver * 0.05),
      strata: 3 + Math.floor(rand() * 4),
      seed: rand(),
      tint: rand(),
    });
  }

  // Hoodoo spires near the canyon walls.
  for (let i = 0; i < 110; i += 1) {
    const x = (rand() * 2 - 1) * WORLD.bound;
    const z = (rand() * 2 - 1) * WORLD.bound - 700;
    if (!isClearOfRoutes(x, z)) continue;
    hoodoos.push({
      x, z,
      width: 26 + rand() * 44,
      height: 42 + rand() * 95,
      seed: rand(),
    });
  }

  // Oasis palms cluster along the river banks and around the field.
  for (let i = 0; i < 260; i += 1) {
    const z = 2400 - rand() * 6200;
    const bank = rand() > 0.5 ? 1 : -1;
    const x = riverCentreX(z) + bank * (85 + rand() * 150);
    if (Math.abs(x) < 130 && Math.abs(z) < 560) continue;
    palms.push({ x, z, height: 15 + rand() * 13, lean: (rand() - 0.5) * 0.5, seed: rand() });
  }
  for (let i = 0; i < 46; i += 1) {
    const angle = rand() * Math.PI * 2;
    const radius = 190 + rand() * 330;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius - 60;
    if (Math.abs(x) < 120 && Math.abs(z) < 520) continue;
    palms.push({ x, z, height: 14 + rand() * 12, lean: (rand() - 0.5) * 0.45, seed: rand() });
  }

  // Scrub tufts and boulders give the ground plane speed cues at low level.
  for (let i = 0; i < 520; i += 1) {
    const x = (rand() * 2 - 1) * WORLD.bound;
    const z = (rand() * 2 - 1) * WORLD.bound - 700;
    if (!isClearOfRoutes(x, z)) continue;
    scrub.push({ x, z, size: 5 + rand() * 9, seed: rand() });
  }
  for (let i = 0; i < 240; i += 1) {
    const x = (rand() * 2 - 1) * WORLD.bound;
    const z = (rand() * 2 - 1) * WORLD.bound - 700;
    if (!isClearOfRoutes(x, z)) continue;
    rocks.push({ x, z, size: 7 + rand() * 20, seed: rand() });
  }

  // Still oasis pools away from the main channel.
  for (let i = 0; i < 26; i += 1) {
    const x = (rand() * 2 - 1) * 3200;
    const z = (rand() * 2 - 1) * 3200 - 900;
    if (!isClearOfRoutes(x, z)) continue;
    pools.push({ x, z, radius: 45 + rand() * 85, seed: rand() });
  }

  return { mesas, hoodoos, palms, scrub, rocks, pools };
}

// Survey rings float on tethered pylons along the route. Ring legs of the
// mission script become physical rings; the photo and drop legs get marker
// beacons instead, drawn by the renderer from the same data.
export function buildRings() {
  const rings = [];
  let number = 0;
  for (const mission of MISSIONS) {
    if (mission.kind !== "ring") continue;
    number += 1;
    rings.push({
      id: mission.id,
      number,
      x: mission.x,
      z: mission.z,
      alt: mission.alt,
      radius: mission.radius,
      threaded: false,
      offset: null,
    });
  }
  return rings;
}

// The balloon camp: three tethered balloons over a supply depot east of
// the river. They bob on the sirocco; the drop leg targets the camp.
export function buildBalloons() {
  return [
    { x: 520, z: -2980, alt: 185, radius: 34, scheme: 0, phase: 0.0 },
    { x: 640, z: -3120, alt: 235, radius: 27, scheme: 1, phase: 2.1 },
    { x: 395, z: -3145, alt: 150, radius: 23, scheme: 2, phase: 4.2 },
    { x: -980, z: -1480, alt: 260, radius: 25, scheme: 1, phase: 1.3 },
    { x: 1350, z: -900, alt: 300, radius: 29, scheme: 2, phase: 3.4 },
  ];
}

// Ground structures at Oasis Field: hangar, tower, fuel drums, windsock,
// tents and the survey office. Positions are relative to the runway so the
// renderer can project them like any other world object.
export function buildFieldStructures() {
  return [
    { kind: "hangar", x: -150, z: 120, width: 95, height: 30, label: "ATLAS SURVEY CO." },
    { kind: "tower", x: -118, z: -90, width: 20, height: 52, label: "OAS" },
    { kind: "office", x: -150, z: -190, width: 62, height: 20, label: "CHART ROOM" },
    { kind: "tent", x: 128, z: 190, width: 44, height: 16, label: "" },
    { kind: "tent", x: 168, z: 120, width: 38, height: 14, label: "" },
    { kind: "drums", x: -96, z: 235, width: 30, height: 10, label: "AVGAS" },
    { kind: "windsock", x: 72, z: -300, width: 6, height: 26, label: "" },
    { kind: "windsock", x: -72, z: 330, width: 6, height: 26, label: "" },
  ];
}

// Distant snow-capped range on the northern horizon, generated once as a
// ridge profile the sky renderer parallaxes against heading.
export function buildFarRange() {
  const rand = makeRandom(777);
  const peaks = [];
  for (let i = 0; i < 42; i += 1) {
    peaks.push({
      offset: i / 41,
      height: 0.35 + rand() * 0.65,
      snow: 0.45 + rand() * 0.4,
    });
  }
  return peaks;
}

export function buildWorld() {
  return {
    river: buildRiver(),
    terrain: buildTerrain(),
    rings: buildRings(),
    balloons: buildBalloons(),
    structures: buildFieldStructures(),
    farRange: buildFarRange(),
  };
}
