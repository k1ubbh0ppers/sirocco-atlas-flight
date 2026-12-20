// Sirocco Atlas — the flight model. A deliberately readable arcade model
// with real discipline in it: throttle and pitch trade against speed,
// banked turns cost altitude, the sirocco pushes sideways in gusts, and
// stall, overstress, fuel and damage all bite if the pilot gets greedy.

import { MISSIONS, WORLD, angleDelta, bearingTo, clamp, headingVector } from "./config.js";
import { riverCentreX } from "./world.js";

export function knots(speedMs) {
  return Math.round(speedMs * 1.944);
}

export function feet(metres) {
  return Math.round(metres * 3.281);
}

function completeMission(state, index, note, bonus = 0) {
  if (state.missionDone[index]) return;
  state.missionDone[index] = true;
  state.missionNotes[index] = note;
  state.score += MISSIONS[index].points + bonus;
  state.banner = `✓ ${MISSIONS[index].name}  +${MISSIONS[index].points + bonus}`;
  state.bannerTimer = 3.4;
  if (index === state.missionIndex) {
    state.missionIndex = Math.min(MISSIONS.length - 1, index + 1);
  }
  state.events.push({ type: "mission", id: MISSIONS[index].id });
}

export function activeMission(state) {
  return MISSIONS[state.missionIndex];
}

export function distanceToMission(state) {
  const mission = activeMission(state);
  const dx = mission.x - state.plane.x;
  const dz = mission.z - state.plane.z;
  return Math.hypot(dx, dz);
}

// One simulation step. `input` carries the pilot's current control
// deflections; `world` is read for ring positions. Events (mission
// complete, shutter, crash...) are pushed onto state.events for the audio
// and screen layers to consume, keeping this module free of side effects.
export function stepFlight(state, world, input, dt) {
  const plane = state.plane;
  state.events = state.events || [];
  state.sortieTime += dt;
  state.gustPhase += dt;

  // Sirocco: a steady crosswind plus slow gusts that strengthen with
  // altitude. The HUD wind readout shows the same number the model uses.
  const gust = Math.sin(state.gustPhase * 0.55) * 2.4 + Math.sin(state.gustPhase * 1.7 + 2.0) * 1.3;
  state.wind = WORLD.gustBase + gust + Math.max(0, plane.alt - 180) * 0.012;

  // --- Controls -----------------------------------------------------------
  if (input.throttleUp) plane.throttle = clamp(plane.throttle + dt * 0.55, 0, 1);
  if (input.throttleDown) plane.throttle = clamp(plane.throttle - dt * 0.65, 0, 1);

  const pitchAuthority = plane.onGround ? 0.35 : 1;
  const pitchTarget = clamp(
    (input.pitchUp ? 0.34 : 0) + (input.pitchDown ? -0.38 : 0),
    -0.42, 0.38,
  ) * pitchAuthority;
  plane.pitch += (pitchTarget - plane.pitch) * Math.min(1, dt * 2.6);

  const rollTarget = (input.rollLeft ? -0.72 : 0) + (input.rollRight ? 0.72 : 0);
  plane.roll += (rollTarget - plane.roll) * Math.min(1, dt * 3.2);
  // Gusts rock the wings; a steady hand on A/D is the counter.
  if (!plane.onGround) plane.roll += Math.sin(state.gustPhase * 2.3) * dt * 0.05 * (state.wind / 6);

  // --- Speed: throttle pushes, pitch and bank drag -----------------------
  const boost = input.boost && plane.fuel > 0 ? 13 : 0;
  const targetSpeed = plane.throttle * 63 + boost - plane.pitch * 34 - Math.abs(plane.roll) * 7;
  const accel = plane.onGround ? 0.5 : 0.42;
  plane.speed += (clamp(targetSpeed, 0, WORLD.maxSpeed) - plane.speed) * Math.min(1, dt * accel * 2.2);
  if (plane.onGround && plane.throttle < 0.05) {
    plane.speed = Math.max(0, plane.speed - dt * 9); // wheel brakes at idle
  }

  // --- Fuel and engine ----------------------------------------------------
  const burn = dt * (0.22 + plane.throttle * 0.85 + (input.boost ? 0.9 : 0));
  plane.fuel = clamp(plane.fuel - burn, 0, WORLD.startFuel);
  if (plane.fuel <= 0) plane.throttle = Math.max(0, plane.throttle - dt * 0.8);

  // --- Heading: bank turns the aircraft, rudder nudges it -----------------
  if (!plane.onGround) {
    const turnRate = plane.roll * clamp(plane.speed / 46, 0.35, 1.25) * 0.62;
    plane.heading += turnRate * dt;
  } else if (plane.speed > 4) {
    plane.heading += ((input.rollRight ? 1 : 0) - (input.rollLeft ? 1 : 0)) * dt * 0.22;
  }
  if (input.rudderLeft) plane.heading -= dt * 0.18;
  if (input.rudderRight) plane.heading += dt * 0.18;

  // --- Vertical: lift, stall, sink ----------------------------------------
  plane.stalled = !plane.onGround && plane.speed < WORLD.stallSpeed;
  let vertical = Math.sin(plane.pitch) * plane.speed;
  vertical -= Math.abs(plane.roll) * 3.2; // banked turns bleed height
  if (plane.stalled) vertical -= (WORLD.stallSpeed - plane.speed) * 0.85;
  if (plane.damage > 55) vertical -= (plane.damage - 55) * 0.05;
  plane.verticalSpeed = vertical;

  if (plane.onGround) {
    // Rotate: enough speed and a pull on the stick lifts the Moth off.
    if (plane.speed > 27 && plane.pitch > 0.1) {
      plane.onGround = false;
      plane.alt = 1.5;
      state.toast = "Airborne — climb through the dust, then turn for Ring 1";
      state.toastTimer = 3.2;
      state.events.push({ type: "takeoff" });
      if (state.missionIndex === 0) {
        completeMission(state, 0, `Rotated at ${knots(plane.speed)} kt`);
      }
    } else {
      plane.alt = 0;
      plane.verticalSpeed = 0;
    }
  } else {
    plane.alt += vertical * dt;
    if (plane.alt > WORLD.ceiling) {
      plane.alt = WORLD.ceiling;
      state.toast = "Service ceiling — the little radial is out of breath";
      state.toastTimer = 2.4;
    }
  }

  // --- Position: forward flight plus sirocco drift ------------------------
  const forward = headingVector(plane.heading);
  plane.x += forward.x * plane.speed * dt;
  plane.z += forward.z * plane.speed * dt;
  if (!plane.onGround) {
    plane.x += state.wind * dt * 0.85; // sirocco blows from the west
    plane.z += Math.sin(state.gustPhase * 0.8) * dt * 1.1;
  }
  plane.x = clamp(plane.x, -WORLD.bound, WORLD.bound);
  plane.z = clamp(plane.z, -WORLD.bound - 900, WORLD.bound);

  // --- Overstress: hauling at speed bends the airframe --------------------
  plane.overstressed = !plane.onGround && plane.speed > 58 && Math.abs(plane.pitch) > 0.3;
  if (plane.overstressed) {
    plane.damage = clamp(plane.damage + dt * 4.5, 0, 100);
    state.shake = Math.max(state.shake, 0.35);
  }
  if (plane.stalled) state.shake = Math.max(state.shake, 0.22);
  state.shake = Math.max(0, state.shake - dt * 1.4);

  // --- Ground contact: landing, or the other thing ------------------------
  if (!plane.onGround && plane.alt <= 0.6) {
    settleGroundContact(state);
  }

  // --- Mission checks -------------------------------------------------------
  checkRings(state, world);
  checkPhotoAndDrop(state, input);

  // Low over the river at speed earns style points once per leg of the
  // route — the game rewards the flying it asks for in the briefing.
  const overRiver = Math.abs(plane.x - riverCentreX(plane.z)) < 90;
  if (!plane.onGround && overRiver && plane.alt < 70 && plane.speed > 40) {
    state.riverRunTime = (state.riverRunTime || 0) + dt;
    if (state.riverRunTime > 6 && !state.riverBonusPaid) {
      state.riverBonusPaid = true;
      state.score += 350;
      state.toast = "River run bonus +350 — spray on the windscreen";
      state.toastTimer = 3;
      state.events.push({ type: "bonus" });
    }
  } else {
    state.riverRunTime = 0;
  }

  // Timers the HUD and banners count down here so every screen agrees.
  state.bannerTimer = Math.max(0, state.bannerTimer - dt);
  state.toastTimer = Math.max(0, state.toastTimer - dt);
  state.flashTimer = Math.max(0, state.flashTimer - dt);
  state.propAngle += dt * (4 + plane.throttle * 46);
}

function settleGroundContact(state) {
  const plane = state.plane;
  const onRunway =
    Math.abs(plane.x) < WORLD.runwayHalfWidth &&
    Math.abs(plane.z) < WORLD.runwayHalfLength;
  const headingError = Math.min(
    Math.abs(angleDelta(plane.heading, 0)),
    Math.abs(angleDelta(plane.heading, Math.PI)),
  );
  const aligned = headingError < 0.38;
  const gentle = plane.verticalSpeed > -6.5;
  const slowEnough = plane.speed < 40;

  if (onRunway && aligned && gentle && slowEnough) {
    plane.alt = 0;
    plane.onGround = true;
    plane.pitch = 0;
    plane.roll = 0;
    state.landingSink = plane.verticalSpeed;
    const centreBonus = Math.round((1 - Math.abs(plane.x) / WORLD.runwayHalfWidth) * 300);
    const sinkBonus = Math.round(clamp(1 + plane.verticalSpeed / 6.5, 0, 1) * 350);
    state.landingGrade =
      plane.verticalSpeed > -1.6 ? "Greased — barely a chirp from the tyres"
        : plane.verticalSpeed > -3.4 ? "Firm and tidy, right on the numbers"
          : "Heavy arrival — the oleos earned their keep";
    const landIndex = MISSIONS.length - 1;
    if (state.missionIndex >= landIndex - 1 || state.ringsThreaded > 0) {
      completeMission(state, landIndex, state.landingGrade, centreBonus + sinkBonus);
      state.screen = "report";
      state.events.push({ type: "landed" });
    } else {
      state.toast = "Down safe — but the survey route is still unfinished";
      state.toastTimer = 3.4;
      state.events.push({ type: "touchdown" });
    }
    return;
  }

  // Anything else is a crash, with the reason spelled out for the report.
  plane.alt = 0;
  plane.damage = 100;
  state.crashReason = !onRunway
    ? "Came down in the scrub away from Oasis Field"
    : !aligned
      ? "Touched down across the runway, not along it"
      : !slowEnough
        ? `Arrived at ${knots(plane.speed)} kt — far too hot to stop`
        : "Sink rate was beyond what the gear could forgive";
  state.screen = "crashed";
  state.shake = 1;
  state.events.push({ type: "crash" });
}

function checkRings(state, world) {
  const plane = state.plane;
  if (plane.onGround) return;
  for (const ring of world.rings) {
    if (ring.threaded) continue;
    const dx = plane.x - ring.x;
    const dy = plane.alt - ring.alt;
    const dz = plane.z - ring.z;
    const dist = Math.hypot(dx, dy, dz);
    if (dist < ring.radius * 0.92) {
      ring.threaded = true;
      ring.offset = Math.round(dist);
      state.ringsThreaded += 1;
      if (state.bestRingOffset === null || dist < state.bestRingOffset) {
        state.bestRingOffset = Math.round(dist);
      }
      const index = MISSIONS.findIndex((m) => m.id === ring.id);
      const centredBonus = Math.round(clamp(1 - dist / ring.radius, 0, 1) * 400);
      completeMission(
        state, index,
        `Threaded ${Math.round(dist)} m from centre`,
        centredBonus,
      );
      state.events.push({ type: "ring", number: ring.number });
    }
  }
}

function checkPhotoAndDrop(state, input) {
  if (!input.actionPressed) return;
  const plane = state.plane;
  const mission = activeMission(state);
  const dist = distanceToMission(state);

  if (mission.kind === "photo") {
    if (!plane.onGround && dist < mission.radius && plane.alt < 190) {
      state.photos += 1;
      state.flashTimer = 0.45;
      const quality = Math.round(clamp(1 - dist / mission.radius, 0, 1) * 300);
      completeMission(state, state.missionIndex, `Plate exposed at ${Math.round(plane.alt)} m`, quality);
      state.events.push({ type: "shutter" });
    } else {
      state.toast = plane.alt >= 190
        ? "Too high for a sharp plate — descend below 190 m"
        : `Confluence is ${Math.round(dist)} m away — get closer`;
      state.toastTimer = 2.8;
      state.events.push({ type: "denied" });
    }
    return;
  }

  if (mission.kind === "drop") {
    if (!plane.onGround && dist < mission.radius) {
      state.cratesDropped += 1;
      const accuracy = Math.round(clamp(1 - dist / mission.radius, 0, 1) * 300);
      completeMission(state, state.missionIndex, `Crate away, ${Math.round(dist)} m from camp`, accuracy);
      state.events.push({ type: "drop" });
    } else {
      state.toast = `Balloon camp is ${Math.round(dist)} m away — hold the crate`;
      state.toastTimer = 2.8;
      state.events.push({ type: "denied" });
    }
    return;
  }

  // SPACE anywhere else still works the camera: a souvenir plate, no points,
  // but the flash and shutter sell the survey fantasy.
  if (!plane.onGround) {
    state.photos += 1;
    state.flashTimer = 0.35;
    state.toast = "Souvenir plate exposed";
    state.toastTimer = 1.8;
    state.events.push({ type: "shutter" });
  }
}

// Bearing of the active target relative to the nose, for the HUD marker
// and the off-screen edge arrow.
export function targetBearing(state) {
  const mission = activeMission(state);
  const absolute = bearingTo(state.plane.x, state.plane.z, mission.x, mission.z);
  return angleDelta(absolute, state.plane.heading);
}
