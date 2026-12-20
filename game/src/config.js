// Sirocco Atlas — shared constants, palette, mission script and the
// factory for a fresh sortie state. Everything here is data: the flight
// model, renderer and screens all read from these tables so tuning the
// game never means hunting magic numbers through the drawing code.

export const GAME_TITLE = "SIROCCO ATLAS";
export const GAME_SUBTITLE = "热风图志 · Desert Survey Flight";
export const FIELD_NAME = "Oasis Field";
export const FIELD_CODE = "OAS";
export const AIRCRAFT_NAME = "Atlas Moth Mk.IV survey biplane";
export const AIRCRAFT_REG = "SA-204";

export const WORLD = {
  bound: 4200,          // soft edge of the charted survey area, metres
  runwayHalfWidth: 26,  // metres either side of the centreline
  runwayHalfLength: 380,
  runwayHeading: 0,     // runway 36 / 18, aligned due north
  ceiling: 620,         // practical ceiling for the little radial engine
  stallSpeed: 24,       // m/s indicated, below this the wing lets go
  maxSpeed: 74,
  cruiseSpeed: 48,
  startFuel: 100,
  gustBase: 3.2,        // m/s of sirocco crosswind before gusts
};

export const PALETTE = {
  skyTop: "#3b2a5e",
  skyMid: "#b44a3c",
  skyLow: "#f08a3c",
  skyHorizon: "#ffd98a",
  sunCore: "#fff3c4",
  sunGlow: "rgba(255,176,72,0.55)",
  snow: "#f6e8dc",
  farRidge: "#7a3b4d",
  nearRidge: "#8f4426",
  mesaLight: "#e08a4e",
  mesaMid: "#c05f30",
  mesaDark: "#8a3d20",
  mesaShadow: "#6e2f1c",
  sandLight: "#eab26a",
  sandMid: "#d18a44",
  sandDark: "#a85f2c",
  river: "#2fbfae",
  riverDeep: "#178a86",
  riverFoam: "#c9fff2",
  oasis: "#3f9e57",
  palmTrunk: "#7a4a26",
  palmLeaf: "#2e8b4f",
  ringGold: "#ffd34d",
  ringTeal: "#35e0c8",
  ringDone: "#9be15d",
  balloonA: "#e5484d",
  balloonB: "#ffb020",
  balloonC: "#2fbfae",
  planeCream: "#f7ead2",
  planeRed: "#c93a2e",
  planeTeal: "#177e7a",
  planeDark: "#3a2a22",
  ink: "#2a1608",
  panel: "rgba(38,20,10,0.78)",
  panelEdge: "rgba(255,205,130,0.85)",
  hudText: "#fff6e3",
  hudDim: "#ffd9a0",
  hudGood: "#9be15d",
  hudWarn: "#ffb020",
  hudBad: "#ff6b5e",
};

// The sortie is a fixed survey route. Each leg names its target in world
// coordinates (x east, z south, altitude metres), the verb the pilot must
// perform there, and the points a clean completion is worth. Legs run in
// order; the marker, compass and mission board all point at the active leg.
export const MISSIONS = [
  {
    id: "takeoff",
    kind: "takeoff",
    name: "Depart Oasis Field",
    detail: "Full throttle (W), rotate past 55 kt with ↑. Climb through the dust.",
    x: 0, z: -520, alt: 90, radius: 9999, points: 400,
  },
  {
    id: "ring-mesa",
    kind: "ring",
    name: "Survey Ring 1 · Mesa Gate",
    detail: "Thread the gold ring between the twin mesas. Centred = bonus.",
    x: 420, z: -1250, alt: 150, radius: 58, points: 900,
  },
  {
    id: "ring-river",
    kind: "ring",
    name: "Survey Ring 2 · River Bend",
    detail: "Drop low and follow the turquoise river through the ring.",
    x: -260, z: -2050, alt: 78, radius: 54, points: 1100,
  },
  {
    id: "photo-confluence",
    kind: "photo",
    name: "Photograph the Confluence",
    detail: "Press SPACE below 190 m within range of the marker to expose a plate.",
    x: -720, z: -2620, alt: 130, radius: 300, points: 1000,
  },
  {
    id: "drop-balloon",
    kind: "drop",
    name: "Supply Drop · Balloon Camp",
    detail: "Press SPACE near the balloon camp to release the supply crate.",
    x: 520, z: -2980, alt: 170, radius: 280, points: 1000,
  },
  {
    id: "ring-arch",
    kind: "ring",
    name: "Survey Ring 3 · Sunset Arch",
    detail: "Last ring, high over the arch. Watch the sirocco gusts up here.",
    x: 980, z: -2050, alt: 230, radius: 56, points: 1200,
  },
  {
    id: "land",
    kind: "land",
    name: "Return & Land at Oasis Field",
    detail: "Line up on runway 36 or 18, below 75 kt, gentle sink. Grease it.",
    x: 0, z: 0, alt: 0, radius: 9999, points: 1500,
  },
];

export const GRADES = [
  { min: 6200, letter: "S", title: "Chief Cartographer" },
  { min: 5200, letter: "A", title: "Senior Survey Pilot" },
  { min: 4000, letter: "B", title: "Atlas Route Pilot" },
  { min: 2600, letter: "C", title: "Dust Devil Apprentice" },
  { min: 0, letter: "D", title: "Charted Mostly by Luck" },
];

export function gradeFor(score) {
  for (const grade of GRADES) {
    if (score >= grade.min) return grade;
  }
  return GRADES[GRADES.length - 1];
}

// Compass helpers. Heading 0 is north (-z), increasing clockwise, matching
// the runway numbers and the compass strip on the HUD.
export function headingVector(heading) {
  return { x: Math.sin(heading), z: -Math.cos(heading) };
}

export function rightVector(heading) {
  return { x: Math.cos(heading), z: Math.sin(heading) };
}

export function headingDegrees(heading) {
  const deg = Math.round((heading * 180) / Math.PI) % 360;
  return (deg + 360) % 360;
}

export function compassPoint(degrees) {
  const points = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  return points[Math.round(degrees / 45) % 8];
}

export function bearingTo(fromX, fromZ, toX, toZ) {
  return Math.atan2(toX - fromX, -(toZ - fromZ));
}

export function angleDelta(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function clamp(value, lo, hi) {
  return Math.max(lo, Math.min(hi, value));
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function formatClock(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

// One fresh sortie. Screens: "menu" | "briefing" | "flying" | "paused" |
// "report" | "crashed". The shot presets in main.js overwrite slices of
// this state to stage deterministic screenshots.
export function createInitialState() {
  return {
    screen: "menu",
    time: 0,
    sortieTime: 0,
    cameraMode: 0, // 0 chase, 1 cockpit-ish close, 2 high survey
    muted: false,
    score: 0,
    photos: 0,
    cratesDropped: 0,
    ringsThreaded: 0,
    bestRingOffset: null,
    missionIndex: 0,
    missionDone: MISSIONS.map(() => false),
    missionNotes: MISSIONS.map(() => ""),
    banner: "",
    bannerTimer: 0,
    toast: "",
    toastTimer: 0,
    flashTimer: 0,
    shake: 0,
    wind: WORLD.gustBase,
    gustPhase: 0,
    landingGrade: "",
    landingSink: 0,
    crashReason: "",
    propAngle: 0,
    mouseLook: { x: 0, y: 0 },
    plane: {
      x: 0,
      z: 300,
      alt: 0,
      heading: 0,
      pitch: 0,
      roll: 0,
      throttle: 0,
      speed: 0,
      verticalSpeed: 0,
      fuel: WORLD.startFuel,
      damage: 0,
      onGround: true,
      gearDown: true,
      stalled: false,
      overstressed: false,
    },
  };
}
