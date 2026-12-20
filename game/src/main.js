// Sirocco Atlas — entry point. Owns the canvas, the game state, the
// screen flow (menu → briefing → flying → pause / report / crashed),
// command handling from keyboard and buttons, and the deterministic
// ?shot=1..4 staging used to take the entry's screenshots.

import { MISSIONS, createInitialState } from "./config.js";
import { buildWorld } from "./world.js";
import { stepFlight } from "./physics.js";
import { createInput } from "./input.js";
import { createAudio } from "./audio.js";
import { drawScene } from "./render.js";
import { drawHud } from "./hud.js";
import {
  drawApproachCard, drawBriefing, drawCrashed, drawMenu, drawPause,
  drawReport, hitButton,
} from "./screens.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const statusLine = document.getElementById("status");
const view = { w: 1280, h: 800 };

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  view.w = window.innerWidth;
  view.h = window.innerHeight;
  canvas.width = Math.round(view.w * dpr);
  canvas.height = Math.round(view.h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener("resize", resize);
resize();

const world = buildWorld();
const input = createInput(canvas);
const audio = createAudio();
let state = createInitialState();
let buttons = [];
let previousScreen = "menu";

const params = new URLSearchParams(window.location.search);
const shot = params.get("shot");
const shotMode = shot !== null && ["1", "2", "3", "4"].includes(shot);

function resetSortie(screen = "flying") {
  const fresh = createInitialState();
  fresh.screen = screen;
  fresh.muted = state.muted;
  fresh.cameraMode = state.cameraMode;
  // Rings live in the world; clear their threaded flags for the new sortie.
  for (const ring of world.rings) {
    ring.threaded = false;
    ring.offset = null;
  }
  state = fresh;
  announce("New sortie. You are on runway 36 at Oasis Field. Press W for throttle.");
}

function announce(text) {
  statusLine.textContent = text;
}

function startSortie() {
  audio.ensureContext();
  resetSortie("flying");
  state.toast = "Runway 36 — W for full throttle, rotate past 55 kt with ↑";
  state.toastTimer = 5;
}

function handleCommand(command) {
  audio.ensureContext();
  if (command === "mute") {
    state.muted = !state.muted;
    audio.setMuted(state.muted);
    state.toast = state.muted ? "Sound off" : "Sound on";
    state.toastTimer = 1.6;
    return;
  }
  if (command === "camera" && state.screen === "flying") {
    state.cameraMode = (state.cameraMode + 1) % 3;
    const names = ["Chase camera", "Close camera", "High survey camera"];
    state.toast = names[state.cameraMode];
    state.toastTimer = 1.6;
    return;
  }
  if (command === "pause") {
    if (state.screen === "flying") state.screen = "paused";
    else if (state.screen === "paused") state.screen = "flying";
    return;
  }
  if (command === "restart") {
    if (state.screen !== "menu") startSortie();
    return;
  }
  if (command === "briefing") {
    if (state.screen !== "briefing") {
      previousScreen = state.screen;
      state.screen = "briefing";
    } else {
      state.screen = previousScreen === "briefing" ? "menu" : previousScreen;
    }
    return;
  }
  if (command === "help") {
    previousScreen = state.screen;
    state.screen = "briefing";
    return;
  }
  if (command === "confirm") {
    if (state.screen === "menu" || state.screen === "briefing") startSortie();
    else if (state.screen === "paused") state.screen = "flying";
    else if (state.screen === "report" || state.screen === "crashed") startSortie();
  }
}

function handleButton(id) {
  audio.ensureContext();
  if (id === "start") startSortie();
  else if (id === "briefing") {
    previousScreen = state.screen;
    state.screen = "briefing";
  } else if (id === "menu") state.screen = "menu";
  else if (id === "resume") state.screen = "flying";
  else if (id === "restart") startSortie();
}

// --- Screenshot staging -----------------------------------------------------
// Each preset drops the Moth into a composed moment of the route with the
// HUD lit, so the four entry screenshots show real gameplay states:
// cover chase shot, mission board, low river run, final approach.
function stageShot(which) {
  const plane = state.plane;
  state.screen = "flying";
  plane.onGround = false;
  plane.gearDown = true;

  if (which === "1") {
    // Cover: climbing toward Ring 1 over the river bend, canyon ahead.
    state.missionIndex = 1;
    state.missionDone[0] = true;
    state.missionNotes[0] = "Rotated at 58 kt";
    state.score = 1450;
    state.sortieTime = 96;
    state.banner = "➤ Survey Ring 1 · Mesa Gate ahead";
    state.bannerTimer = 99;
    Object.assign(plane, {
      x: 150, z: -940, alt: 136, heading: 0.72, pitch: 0.06, roll: -0.16,
      throttle: 0.78, speed: 48, verticalSpeed: 2.8, fuel: 88, damage: 0,
    });
  } else if (which === "2") {
    // Mission board over the canyon at golden hour.
    state.missionIndex = 1;
    state.missionDone[0] = true;
    state.score = 1450;
    state.sortieTime = 96;
    state.screen = "briefing";
    Object.assign(plane, {
      x: 40, z: -720, alt: 160, heading: 0.5, pitch: 0.03, roll: -0.1,
      throttle: 0.72, speed: 46, verticalSpeed: 1.4, fuel: 88, damage: 0,
    });
  } else if (which === "3") {
    // Low and fast along the river, banked toward Ring 2, balloon beyond.
    state.missionIndex = 2;
    state.missionDone[0] = true;
    state.missionDone[1] = true;
    state.ringsThreaded = 1;
    world.rings[0].threaded = true;
    state.score = 3680;
    state.sortieTime = 214;
    state.photos = 1;
    state.banner = "➤ Survey Ring 2 · River Bend — stay low";
    state.bannerTimer = 99;
    Object.assign(plane, {
      x: -405, z: -1760, alt: 66, heading: 0.46, pitch: -0.02, roll: 0.38,
      throttle: 0.94, speed: 57, verticalSpeed: -1.2, fuel: 71, damage: 4,
    });
  } else if (which === "4") {
    // Final approach to runway 36, checklist up, route nearly complete.
    state.missionIndex = MISSIONS.length - 1;
    for (let i = 0; i < MISSIONS.length - 1; i += 1) state.missionDone[i] = true;
    for (const ring of world.rings) ring.threaded = true;
    state.ringsThreaded = 3;
    state.photos = 3;
    state.cratesDropped = 1;
    state.score = 5940;
    state.sortieTime = 486;
    state.banner = "➤ Final approach · Oasis Field runway 36";
    state.bannerTimer = 99;
    Object.assign(plane, {
      x: 4, z: 610, alt: 40, heading: 0.01, pitch: -0.05, roll: 0.05,
      throttle: 0.34, speed: 31, verticalSpeed: -2.4, fuel: 34, damage: 6,
    });
  }
  state.propAngle = 0.7;
}

if (shotMode) stageShot(shot);

// --- Main loop ---------------------------------------------------------------
let lastTime = performance.now();

function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  state.time += dt;

  const commands = input.takeCommands();
  let actionPressed = false;
  for (const command of commands) {
    if (command === "action") actionPressed = true;
    else handleCommand(command);
  }

  const click = input.takeClick();
  if (click) {
    audio.ensureContext();
    const id = hitButton(buttons, click);
    if (id) handleButton(id);
  }

  // Mouse look eases toward the drag position and relaxes on release.
  state.mouseLook.x += (input.mouse.dragX - state.mouseLook.x) * Math.min(1, dt * 5);
  state.mouseLook.y += (input.mouse.dragY - state.mouseLook.y) * Math.min(1, dt * 5);

  if (state.screen === "menu" || state.screen === "briefing") {
    // Attract mode: the Moth drifts over the canyon behind the paper layer,
    // unless a screenshot preset has composed the scene.
    if (!shotMode) {
      const plane = state.plane;
      plane.onGround = false;
      plane.alt = 170 + Math.sin(state.time * 0.16) * 26;
      plane.heading = 0.45 + Math.sin(state.time * 0.07) * 0.5;
      plane.roll = Math.cos(state.time * 0.07) * 0.22;
      plane.pitch = Math.sin(state.time * 0.16 + 1) * 0.05;
      plane.speed = 46;
      plane.throttle = 0.72;
      plane.x = 120 + Math.sin(state.time * 0.045) * 520;
      plane.z = -980 + Math.cos(state.time * 0.045) * 420;
      state.propAngle += dt * 34;
    } else {
      state.propAngle += dt * 30;
    }
  }

  if (state.screen === "flying" && !shotMode) {
    const controls = input.readControls();
    controls.actionPressed = actionPressed;
    stepFlight(state, world, controls, dt);
    for (const event of state.events || []) {
      audio.playEvent(event.type);
      if (event.type === "mission") announce(state.banner);
      if (event.type === "landed") announce("Landed at Oasis Field. Sortie report ready.");
      if (event.type === "crash") announce(`Crashed. ${state.crashReason}`);
    }
    state.events = [];
  } else if (shotMode) {
    state.propAngle += dt * 36;
  }

  audio.update(state);

  const { targetScreen } = drawScene(ctx, view, state, world);
  buttons = [];

  if (state.screen === "flying" || state.screen === "paused") {
    drawHud(ctx, view, state, world, targetScreen);
    // Approach checklist appears on the landing leg when low and near.
    const mission = MISSIONS[state.missionIndex];
    if (mission && mission.kind === "land" && !state.plane.onGround &&
        state.plane.alt < 130) {
      drawApproachCard(ctx, view, state);
    }
  }

  if (state.screen === "menu") buttons = drawMenu(ctx, view, state);
  else if (state.screen === "briefing") buttons = drawBriefing(ctx, view, state);
  else if (state.screen === "paused") buttons = drawPause(ctx, view, state);
  else if (state.screen === "report") buttons = drawReport(ctx, view, state);
  else if (state.screen === "crashed") buttons = drawCrashed(ctx, view, state);

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
