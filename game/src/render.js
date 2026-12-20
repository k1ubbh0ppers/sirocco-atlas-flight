// Sirocco Atlas — the golden-hour renderer. A hand-rolled perspective
// projection over a seeded desert: gradient sky with a low sun, snow-
// capped far range, layered mesa silhouettes, a turquoise river, oasis
// palms, tethered balloons, glowing survey rings and Oasis Field itself.
// Everything is Canvas 2D shapes; there are no images to load.

import { MISSIONS, PALETTE, WORLD, angleDelta, clamp, headingVector, rightVector } from "./config.js";
import { drawPlane, drawPlaneShadow } from "./plane.js";

const CAMERA_MODES = [
  { back: 58, up: 17 },   // chase
  { back: 17, up: 6.5 },  // close cockpit-ish
  { back: 138, up: 58 },  // high survey
];

export function makeCamera(view, state) {
  const mode = CAMERA_MODES[state.cameraMode] || CAMERA_MODES[0];
  const plane = state.plane;
  const forward = headingVector(plane.heading);
  const camX = plane.x - forward.x * mode.back;
  const camZ = plane.z - forward.z * mode.back;
  const camAlt = plane.alt + mode.up;
  const focal = view.h * 1.12;
  const horizon = view.h * 0.44 + plane.pitch * view.h * 0.42 + state.mouseLook.y * 30;
  const centreX = view.w * 0.5 + state.mouseLook.x * 46;
  const right = rightVector(plane.heading);

  function project(x, z, alt) {
    const dx = x - camX;
    const dz = z - camZ;
    const depth = dx * forward.x + dz * forward.z;
    if (depth < 9) return null;
    const lateral = dx * right.x + dz * right.z;
    const scale = focal / depth;
    return {
      x: centreX + lateral * scale,
      y: horizon + (camAlt - alt) * scale,
      scale,
      depth,
    };
  }

  return { project, horizon, centreX, camX, camZ, camAlt, focal };
}

function drawSky(ctx, view, state, world, horizon) {
  const grad = ctx.createLinearGradient(0, 0, 0, horizon * 1.25);
  grad.addColorStop(0, "#4a3268");
  grad.addColorStop(0.38, "#9c4250");
  grad.addColorStop(0.66, "#d95f38");
  grad.addColorStop(0.88, PALETTE.skyLow);
  grad.addColorStop(1, PALETTE.skyHorizon);
  ctx.fillStyle = grad;
  ctx.fillRect(-view.w * 0.2, -view.h * 0.2, view.w * 1.4, horizon + view.h * 0.25);

  // The sun sits low in the west; it swings across the sky as you turn.
  const sunBearing = -Math.PI / 2 - 0.35;
  const rel = angleDelta(sunBearing, state.plane.heading);
  const sunX = view.w * 0.5 + Math.tan(clamp(rel, -1.2, 1.2)) * view.w * 0.55;
  const sunY = horizon - view.h * 0.085;
  if (Math.abs(rel) < 1.35) {
    const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, view.h * 0.42);
    glow.addColorStop(0, "rgba(255,243,196,0.95)");
    glow.addColorStop(0.18, PALETTE.sunGlow);
    glow.addColorStop(1, "rgba(255,140,60,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(sunX - view.h * 0.45, sunY - view.h * 0.45, view.h * 0.9, view.h * 0.9);
    ctx.fillStyle = PALETTE.sunCore;
    ctx.beginPath();
    ctx.arc(sunX, sunY, view.h * 0.038, 0, Math.PI * 2);
    ctx.fill();
  }

  // Streaked evening clouds, parallaxed by heading.
  ctx.fillStyle = "rgba(255,190,140,0.35)";
  for (let i = 0; i < 9; i += 1) {
    const drift = ((i * 0.37 - state.plane.heading / (Math.PI * 2) + state.time * 0.0016) % 1.4 + 1.4) % 1.4 - 0.2;
    const cx = drift * view.w;
    const cy = view.h * (0.06 + (i % 4) * 0.075);
    const w = view.w * (0.16 + (i % 3) * 0.07);
    ctx.beginPath();
    ctx.ellipse(cx, cy, w, view.h * 0.014, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + w * 0.4, cy + view.h * 0.012, w * 0.6, view.h * 0.01, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Early stars up in the violet.
  ctx.fillStyle = "rgba(255,246,227,0.7)";
  for (let i = 0; i < 46; i += 1) {
    const sx = ((i * 173.3) % view.w);
    const sy = ((i * 61.7) % (view.h * 0.2));
    const twinkle = 0.4 + 0.6 * Math.abs(Math.sin(state.time * 1.4 + i));
    ctx.globalAlpha = twinkle * 0.65;
    ctx.fillRect(sx, sy, 1.8, 1.8);
  }
  ctx.globalAlpha = 1;

  drawFarRange(ctx, view, state, world, horizon);
  drawNearRidge(ctx, view, state, horizon);
  drawBirds(ctx, view, state, horizon);
}

function drawFarRange(ctx, view, state, world, horizon) {
  const peaks = world.farRange;
  const shift = -state.plane.heading * view.w * 0.22;
  const baseY = horizon + 2;
  ctx.fillStyle = PALETTE.farRidge;
  ctx.beginPath();
  ctx.moveTo(-view.w * 0.2, baseY);
  const points = [];
  for (let rep = -1; rep <= 1; rep += 1) {
    for (const peak of peaks) {
      const x = rep * view.w * 1.3 + peak.offset * view.w * 1.3 + (shift % (view.w * 1.3));
      const y = baseY - peak.height * view.h * 0.17;
      points.push({ x, y, snow: peak.snow });
      ctx.lineTo(x, y);
    }
  }
  ctx.lineTo(view.w * 1.2, baseY);
  ctx.closePath();
  ctx.fill();
  // Snow caps catching the last light.
  ctx.fillStyle = PALETTE.snow;
  for (const point of points) {
    if (point.x < -60 || point.x > view.w + 60) continue;
    const capH = (baseY - point.y) * point.snow * 0.42;
    ctx.beginPath();
    ctx.moveTo(point.x - capH * 0.85, point.y + capH);
    ctx.lineTo(point.x, point.y);
    ctx.lineTo(point.x + capH * 0.85, point.y + capH);
    ctx.lineTo(point.x + capH * 0.3, point.y + capH * 0.72);
    ctx.lineTo(point.x, point.y + capH * 1.05);
    ctx.lineTo(point.x - capH * 0.35, point.y + capH * 0.7);
    ctx.closePath();
    ctx.fill();
  }
}

function drawNearRidge(ctx, view, state, horizon) {
  const shift = -state.plane.heading * view.w * 0.5;
  ctx.fillStyle = PALETTE.nearRidge;
  ctx.beginPath();
  ctx.moveTo(-view.w * 0.2, horizon + 6);
  for (let x = -view.w * 0.2; x <= view.w * 1.2; x += view.w / 26) {
    const n = Math.sin((x + shift) * 0.004) * 0.5 + Math.sin((x + shift) * 0.011 + 2) * 0.32;
    ctx.lineTo(x, horizon - view.h * (0.028 + Math.max(0, n) * 0.055));
  }
  ctx.lineTo(view.w * 1.2, horizon + 6);
  ctx.closePath();
  ctx.fill();
}

function drawBirds(ctx, view, state, horizon) {
  ctx.strokeStyle = "rgba(42,22,8,0.75)";
  ctx.lineWidth = 2;
  for (let i = 0; i < 7; i += 1) {
    const bx = ((state.time * 14 + i * 190) % (view.w + 240)) - 120;
    const by = horizon - view.h * (0.16 + (i % 3) * 0.045) + Math.sin(state.time * 2 + i) * 5;
    const flap = Math.sin(state.time * 7 + i * 1.7) * 5;
    ctx.beginPath();
    ctx.moveTo(bx - 11, by + flap);
    ctx.quadraticCurveTo(bx - 4, by - 3, bx, by);
    ctx.quadraticCurveTo(bx + 4, by - 3, bx + 11, by + flap);
    ctx.stroke();
  }
}

function drawGround(ctx, view, state, camera) {
  const horizon = camera.horizon;
  const grad = ctx.createLinearGradient(0, horizon, 0, view.h);
  grad.addColorStop(0, "#c97a3e");
  grad.addColorStop(0.25, PALETTE.sandMid);
  grad.addColorStop(0.65, PALETTE.sandLight);
  grad.addColorStop(1, "#b06a34");
  ctx.fillStyle = grad;
  ctx.fillRect(-view.w * 0.3, horizon, view.w * 1.6, view.h - horizon + view.h * 0.3);

  // World grid: survey lines every 200 m give ground-speed cues and sell
  // the "chart being drawn beneath you" fantasy.
  ctx.strokeStyle = "rgba(122,66,28,0.30)";
  ctx.lineWidth = 1.4;
  const step = 200;
  const range = 2600;
  const baseX = Math.round(camera.camX / step) * step;
  const baseZ = Math.round(camera.camZ / step) * step;
  for (let offset = -range; offset <= range; offset += step) {
    const a = camera.project(baseX + offset, baseZ - range, 0);
    const b = camera.project(baseX + offset, baseZ + range, 0);
    if (a && b) {
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    const c = camera.project(baseX - range, baseZ + offset, 0);
    const d = camera.project(baseX + range, baseZ + offset, 0);
    if (c && d) {
      ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.lineTo(d.x, d.y); ctx.stroke();
    }
  }

  // Warm dust haze hugging the horizon.
  const haze = ctx.createLinearGradient(0, horizon - 6, 0, horizon + view.h * 0.16);
  haze.addColorStop(0, "rgba(255,205,140,0.5)");
  haze.addColorStop(1, "rgba(255,205,140,0)");
  ctx.fillStyle = haze;
  ctx.fillRect(-view.w * 0.3, horizon - 6, view.w * 1.6, view.h * 0.16 + 6);
}

function drawRiver(ctx, world, camera) {
  const points = world.river;
  for (let pass = 0; pass < 3; pass += 1) {
    for (let i = 0; i < points.length - 1; i += 1) {
      const a = camera.project(points[i].x, points[i].z, 0);
      const b = camera.project(points[i + 1].x, points[i + 1].z, 0);
      if (!a || !b) continue;
      if (a.depth > 3400 && b.depth > 3400) continue;
      const widthScale = (a.scale + b.scale) / 2;
      if (pass === 0) {
        ctx.strokeStyle = "rgba(63,158,87,0.55)"; // green banks
        ctx.lineWidth = Math.max(2, points[i].width * 1.5 * widthScale);
      } else if (pass === 1) {
        ctx.strokeStyle = PALETTE.riverDeep;
        ctx.lineWidth = Math.max(1.6, points[i].width * widthScale);
      } else {
        ctx.strokeStyle = PALETTE.river;
        ctx.lineWidth = Math.max(1.2, points[i].width * 0.68 * widthScale);
      }
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
  }
}

function quad(ctx, points, fill) {
  if (points.some((p) => !p)) return false;
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i].x, points[i].y);
  ctx.closePath();
  ctx.fill();
  return true;
}

function drawRunway(ctx, view, state, camera) {
  const hw = WORLD.runwayHalfWidth;
  const hl = WORLD.runwayHalfLength;
  // Apron and taxiway dirt.
  quad(ctx, [
    camera.project(-170, -hl - 40, 0), camera.project(90, -hl - 40, 0),
    camera.project(90, hl + 40, 0), camera.project(-170, hl + 40, 0),
  ], "rgba(160,96,48,0.65)");
  // Strip.
  const strip = [
    camera.project(-hw, -hl, 0), camera.project(hw, -hl, 0),
    camera.project(hw, hl, 0), camera.project(-hw, hl, 0),
  ];
  if (!quad(ctx, strip, "#5d4632")) return;
  quad(ctx, [
    camera.project(-hw + 3, -hl, 0), camera.project(hw - 3, -hl, 0),
    camera.project(hw - 3, hl, 0), camera.project(-hw + 3, hl, 0),
  ], "#6e5540");

  // Centreline dashes.
  ctx.fillStyle = "#fff3d6";
  for (let z = -hl + 30; z < hl - 20; z += 62) {
    quad(ctx, [
      camera.project(-1.6, z, 0), camera.project(1.6, z, 0),
      camera.project(1.6, z + 30, 0), camera.project(-1.6, z + 30, 0),
    ], "#fff3d6");
  }
  // Threshold piano keys at both ends.
  for (const endZ of [-hl + 8, hl - 44]) {
    for (let i = -3; i <= 3; i += 1) {
      if (i === 0) continue;
      quad(ctx, [
        camera.project(i * 6.4 - 1.8, endZ, 0), camera.project(i * 6.4 + 1.8, endZ, 0),
        camera.project(i * 6.4 + 1.8, endZ + 34, 0), camera.project(i * 6.4 - 1.8, endZ + 34, 0),
      ], "#ffffff");
    }
  }
  // Edge lights, lit amber for the evening return.
  for (let z = -hl; z <= hl; z += 64) {
    for (const side of [-1, 1]) {
      const p = camera.project(side * (hw + 4), z, 1.2);
      if (!p || p.depth > 2400) continue;
      const r = clamp(2.6 * p.scale, 1.2, 6);
      ctx.fillStyle = "rgba(255,176,32,0.35)";
      ctx.beginPath(); ctx.arc(p.x, p.y, r * 2.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ffd34d";
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Runway numbers, readable on final.
  const numNorth = camera.project(0, -hl + 86, 0);
  if (numNorth && numNorth.depth < 1500) {
    ctx.fillStyle = "rgba(255,255,255,0.92)";
    ctx.font = `bold ${clamp(44 * numNorth.scale, 8, 64)}px Georgia, serif`;
    ctx.textAlign = "center";
    ctx.fillText("36", numNorth.x, numNorth.y);
  }
  const numSouth = camera.project(0, hl - 70, 0);
  if (numSouth && numSouth.depth < 1500) {
    ctx.fillStyle = "rgba(255,255,255,0.92)";
    ctx.font = `bold ${clamp(44 * numSouth.scale, 8, 64)}px Georgia, serif`;
    ctx.textAlign = "center";
    ctx.fillText("18", numSouth.x, numSouth.y);
  }
}

function drawMesa(ctx, mesa, p) {
  const w = mesa.width * p.scale;
  const h = mesa.height * p.scale;
  if (w < 3 || h < 2) return;
  const topW = w * 0.58;
  const baseY = p.y;
  const topY = p.y - h;
  // Long shadow to the east.
  ctx.fillStyle = "rgba(90,40,16,0.30)";
  ctx.beginPath();
  ctx.moveTo(p.x - w / 2, baseY);
  ctx.lineTo(p.x + w / 2, baseY);
  ctx.lineTo(p.x + w / 2 + h * 0.9, baseY + h * 0.1);
  ctx.lineTo(p.x - w / 2 + h * 0.9, baseY + h * 0.1);
  ctx.closePath();
  ctx.fill();
  // Strata bands, narrowing toward the cap.
  const bands = [PALETTE.mesaDark, PALETTE.mesaMid, PALETTE.mesaLight, "#d97742", PALETTE.mesaMid, PALETTE.mesaLight];
  for (let i = 0; i < mesa.strata; i += 1) {
    const t0 = i / mesa.strata;
    const t1 = (i + 1) / mesa.strata;
    const w0 = w + (topW - w) * t0;
    const w1 = w + (topW - w) * t1;
    const y0 = baseY - h * t0;
    const y1 = baseY - h * t1;
    ctx.fillStyle = bands[(i + Math.floor(mesa.seed * 3)) % bands.length];
    ctx.beginPath();
    ctx.moveTo(p.x - w0 / 2, y0);
    ctx.lineTo(p.x + w0 / 2, y0);
    ctx.lineTo(p.x + w1 / 2, y1);
    ctx.lineTo(p.x - w1 / 2, y1);
    ctx.closePath();
    ctx.fill();
    // Shadowed eastern face.
    ctx.fillStyle = "rgba(80,32,14,0.34)";
    ctx.beginPath();
    ctx.moveTo(p.x + w0 * 0.08, y0);
    ctx.lineTo(p.x + w0 / 2, y0);
    ctx.lineTo(p.x + w1 / 2, y1);
    ctx.lineTo(p.x + w1 * 0.08, y1);
    ctx.closePath();
    ctx.fill();
  }
  // Sunlit cap.
  ctx.fillStyle = "#f0a55c";
  ctx.beginPath();
  ctx.ellipse(p.x, topY, topW / 2, Math.max(2, h * 0.07), 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawHoodoo(ctx, hoodoo, p) {
  const w = hoodoo.width * p.scale;
  const h = hoodoo.height * p.scale;
  if (w < 2) return;
  const segments = 4;
  for (let i = 0; i < segments; i += 1) {
    const t = i / segments;
    const segW = w * (1 - t * 0.45) * (i % 2 === 0 ? 1 : 0.78);
    const y0 = p.y - h * t;
    const y1 = p.y - h * (t + 1 / segments);
    ctx.fillStyle = i % 2 === 0 ? PALETTE.mesaMid : PALETTE.mesaLight;
    ctx.beginPath();
    ctx.moveTo(p.x - segW / 2, y0);
    ctx.lineTo(p.x + segW / 2, y0);
    ctx.lineTo(p.x + segW * 0.38, y1);
    ctx.lineTo(p.x - segW * 0.38, y1);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = PALETTE.mesaDark;
  ctx.beginPath();
  ctx.ellipse(p.x, p.y - h, w * 0.34, Math.max(1.6, h * 0.05), 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawPalm(ctx, palm, p, state) {
  const h = palm.height * p.scale;
  if (h < 3) return;
  const sway = Math.sin(state.time * 1.6 + palm.seed * 9) * h * 0.03;
  const topX = p.x + palm.lean * h + sway;
  const topY = p.y - h;
  ctx.strokeStyle = PALETTE.palmTrunk;
  ctx.lineWidth = clamp(h * 0.07, 1, 5);
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.quadraticCurveTo(p.x + palm.lean * h * 0.4, p.y - h * 0.6, topX, topY);
  ctx.stroke();
  ctx.strokeStyle = PALETTE.palmLeaf;
  ctx.lineWidth = clamp(h * 0.045, 1, 3.4);
  for (let i = 0; i < 7; i += 1) {
    const angle = (i / 7) * Math.PI * 2 + palm.seed * 3;
    const len = h * (0.52 + (i % 3) * 0.08);
    ctx.beginPath();
    ctx.moveTo(topX, topY);
    ctx.quadraticCurveTo(
      topX + Math.cos(angle) * len * 0.7,
      topY - Math.abs(Math.sin(angle)) * len * 0.32 - h * 0.08,
      topX + Math.cos(angle) * len,
      topY + len * 0.3,
    );
    ctx.stroke();
  }
  ctx.fillStyle = "#6e4a26";
  ctx.beginPath(); ctx.arc(topX, topY + 2, clamp(h * 0.07, 1, 4), 0, Math.PI * 2); ctx.fill();
}

function drawBalloon(ctx, balloon, p, camera, state) {
  const bob = Math.sin(state.time * 0.7 + balloon.phase) * 4;
  const r = balloon.radius * p.scale;
  if (r < 3) return;
  const cy = p.y + bob * p.scale;
  // Tether to the ground.
  const ground = camera.project(balloon.x, balloon.z, 0);
  if (ground) {
    ctx.strokeStyle = "rgba(58,42,34,0.4)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(p.x, cy + r * 1.25);
    ctx.quadraticCurveTo(p.x + 14 * p.scale, (cy + ground.y) / 2, ground.x, ground.y);
    ctx.stroke();
  }
  const schemes = [
    [PALETTE.balloonA, PALETTE.planeCream, PALETTE.balloonB],
    [PALETTE.balloonC, PALETTE.planeCream, PALETTE.balloonA],
    [PALETTE.balloonB, PALETTE.planeRed, PALETTE.planeCream],
  ];
  const colours = schemes[balloon.scheme % schemes.length];
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(p.x, cy, r * 0.86, r, 0, 0, Math.PI * 2);
  ctx.clip();
  for (let i = -3; i <= 3; i += 1) {
    ctx.fillStyle = colours[Math.abs(i) % colours.length];
    ctx.fillRect(p.x + i * r * 0.28 - r * 0.14, cy - r, r * 0.28, r * 2);
  }
  const shade = ctx.createLinearGradient(p.x - r, 0, p.x + r, 0);
  shade.addColorStop(0, "rgba(255,220,170,0.35)");
  shade.addColorStop(0.55, "rgba(0,0,0,0)");
  shade.addColorStop(1, "rgba(60,20,10,0.38)");
  ctx.fillStyle = shade;
  ctx.fillRect(p.x - r, cy - r, r * 2, r * 2);
  ctx.restore();
  ctx.strokeStyle = "rgba(90,40,20,0.5)";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(p.x, cy, r * 0.86, r, 0, 0, Math.PI * 2);
  ctx.stroke();
  // Ropes and basket.
  const basketY = cy + r * 1.42;
  ctx.strokeStyle = "#5a3d22";
  ctx.lineWidth = clamp(r * 0.04, 1, 3);
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(p.x + side * r * 0.5, cy + r * 0.82);
    ctx.lineTo(p.x + side * r * 0.22, basketY);
    ctx.stroke();
  }
  ctx.fillStyle = "#8a5a34";
  ctx.fillRect(p.x - r * 0.26, basketY, r * 0.52, r * 0.34);
  ctx.fillStyle = "#6e4525";
  ctx.fillRect(p.x - r * 0.26, basketY, r * 0.52, r * 0.09);
}

function drawRing(ctx, ring, p, camera, state) {
  const r = ring.radius * p.scale;
  if (r < 4) return;
  const isActive = MISSIONS[state.missionIndex] && MISSIONS[state.missionIndex].id === ring.id;
  const colour = ring.threaded ? PALETTE.ringDone : isActive ? PALETTE.ringGold : PALETTE.ringTeal;
  // Pylon tethers to the desert floor.
  const ground = camera.project(ring.x, ring.z, 0);
  if (ground) {
    ctx.strokeStyle = "rgba(58,42,34,0.35)";
    ctx.lineWidth = 1.3;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(p.x + side * r * 0.72, p.y + r * 0.7);
      ctx.lineTo(ground.x + side * r * 0.3, ground.y);
      ctx.stroke();
    }
  }
  if (isActive && !ring.threaded) {
    const pulse = 1 + Math.sin(state.time * 3.2) * 0.05;
    ctx.strokeStyle = "rgba(255,211,77,0.35)";
    ctx.lineWidth = clamp(r * 0.22, 3, 26);
    ctx.beginPath(); ctx.arc(p.x, p.y, r * pulse, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.strokeStyle = colour;
  ctx.lineWidth = clamp(r * 0.1, 2.5, 15);
  ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = "rgba(255,246,227,0.85)";
  ctx.lineWidth = clamp(r * 0.032, 1, 5);
  ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.stroke();
  // Pennant flags around the rim, fluttering in the sirocco.
  for (let i = 0; i < 10; i += 1) {
    const angle = (i / 10) * Math.PI * 2 + state.time * 0.12;
    const fx = p.x + Math.cos(angle) * r;
    const fy = p.y + Math.sin(angle) * r;
    const flag = clamp(r * 0.16, 3, 20);
    ctx.fillStyle = i % 2 === 0 ? PALETTE.planeRed : PALETTE.planeCream;
    ctx.beginPath();
    ctx.moveTo(fx, fy);
    ctx.lineTo(fx + flag, fy + flag * 0.3 + Math.sin(state.time * 6 + i) * 2);
    ctx.lineTo(fx, fy + flag * 0.55);
    ctx.closePath();
    ctx.fill();
  }
  if (r > 26) {
    ctx.fillStyle = colour;
    ctx.font = `bold ${clamp(r * 0.5, 14, 54)}px Georgia, serif`;
    ctx.textAlign = "center";
    ctx.fillText(String(ring.number), p.x, p.y - r - clamp(r * 0.18, 6, 22));
  }
}

function drawStructure(ctx, structure, p, state) {
  const w = structure.width * p.scale;
  const h = structure.height * p.scale;
  if (w < 3) return;
  const baseY = p.y;
  if (structure.kind === "hangar") {
    ctx.fillStyle = "#a85f3a";
    ctx.beginPath();
    ctx.moveTo(p.x - w / 2, baseY);
    ctx.lineTo(p.x - w / 2, baseY - h * 0.55);
    ctx.quadraticCurveTo(p.x, baseY - h * 1.25, p.x + w / 2, baseY - h * 0.55);
    ctx.lineTo(p.x + w / 2, baseY);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#4a2c18";
    ctx.fillRect(p.x - w * 0.3, baseY - h * 0.62, w * 0.6, h * 0.62);
    ctx.fillStyle = "#ffd9a0";
    if (w > 70) {
      ctx.font = `bold ${clamp(w * 0.11, 9, 26)}px Georgia, serif`;
      ctx.textAlign = "center";
      ctx.fillText(structure.label, p.x, baseY - h * 0.78);
    }
  } else if (structure.kind === "tower") {
    ctx.fillStyle = "#c98a52";
    ctx.fillRect(p.x - w * 0.28, baseY - h, w * 0.56, h);
    ctx.fillStyle = "#2e4a52";
    ctx.fillRect(p.x - w * 0.52, baseY - h - h * 0.22, w * 1.04, h * 0.24);
    ctx.fillStyle = "rgba(190,240,255,0.75)";
    ctx.fillRect(p.x - w * 0.44, baseY - h - h * 0.19, w * 0.88, h * 0.13);
    ctx.fillStyle = "#8a3d20";
    ctx.beginPath();
    ctx.moveTo(p.x - w * 0.62, baseY - h - h * 0.22);
    ctx.lineTo(p.x, baseY - h - h * 0.42);
    ctx.lineTo(p.x + w * 0.62, baseY - h - h * 0.22);
    ctx.closePath();
    ctx.fill();
    if (w > 34) {
      ctx.fillStyle = "#fff6e3";
      ctx.font = `bold ${clamp(w * 0.4, 9, 24)}px Georgia, serif`;
      ctx.textAlign = "center";
      ctx.fillText(structure.label, p.x, baseY - h * 0.55);
    }
  } else if (structure.kind === "office") {
    ctx.fillStyle = "#e3c493";
    ctx.fillRect(p.x - w / 2, baseY - h, w, h);
    ctx.fillStyle = PALETTE.planeRed;
    ctx.beginPath();
    ctx.moveTo(p.x - w * 0.58, baseY - h);
    ctx.lineTo(p.x, baseY - h * 1.45);
    ctx.lineTo(p.x + w * 0.58, baseY - h);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#2e4a52";
    for (let i = -1; i <= 1; i += 1) ctx.fillRect(p.x + i * w * 0.28 - w * 0.07, baseY - h * 0.72, w * 0.14, h * 0.4);
    if (w > 80) {
      ctx.fillStyle = PALETTE.ink;
      ctx.font = `bold ${clamp(w * 0.1, 8, 20)}px Georgia, serif`;
      ctx.textAlign = "center";
      ctx.fillText(structure.label, p.x, baseY - h * 0.86);
    }
  } else if (structure.kind === "tent") {
    ctx.fillStyle = "#d9c39a";
    ctx.beginPath();
    ctx.moveTo(p.x - w / 2, baseY);
    ctx.lineTo(p.x, baseY - h);
    ctx.lineTo(p.x + w / 2, baseY);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#8a6a42";
    ctx.beginPath();
    ctx.moveTo(p.x - w * 0.14, baseY);
    ctx.lineTo(p.x, baseY - h * 0.62);
    ctx.lineTo(p.x + w * 0.14, baseY);
    ctx.closePath();
    ctx.fill();
  } else if (structure.kind === "drums") {
    for (let i = 0; i < 5; i += 1) {
      const dx = (i - 2) * w * 0.2;
      ctx.fillStyle = i % 2 === 0 ? PALETTE.planeRed : PALETTE.planeTeal;
      ctx.fillRect(p.x + dx - w * 0.08, baseY - h, w * 0.16, h);
    }
  } else if (structure.kind === "windsock") {
    ctx.strokeStyle = "#e8e0d0";
    ctx.lineWidth = clamp(w * 0.14, 1.4, 4);
    ctx.beginPath();
    ctx.moveTo(p.x, baseY);
    ctx.lineTo(p.x, baseY - h);
    ctx.stroke();
    const sockLen = h * 0.85;
    const droop = clamp(1 - state.wind / 14, 0.15, 0.8);
    ctx.fillStyle = "#ff7a2e";
    ctx.beginPath();
    ctx.moveTo(p.x, baseY - h);
    ctx.lineTo(p.x + sockLen, baseY - h + sockLen * droop * 0.55 + Math.sin(state.time * 5) * 2);
    ctx.lineTo(p.x + sockLen * 0.92, baseY - h + sockLen * droop * 0.55 + h * 0.1);
    ctx.lineTo(p.x, baseY - h + h * 0.14);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#fff6e3";
    ctx.beginPath();
    ctx.moveTo(p.x + sockLen * 0.42, baseY - h + sockLen * droop * 0.24);
    ctx.lineTo(p.x + sockLen * 0.62, baseY - h + sockLen * droop * 0.36);
    ctx.lineTo(p.x + sockLen * 0.6, baseY - h + sockLen * droop * 0.36 + h * 0.1);
    ctx.lineTo(p.x + sockLen * 0.42, baseY - h + sockLen * droop * 0.24 + h * 0.11);
    ctx.closePath();
    ctx.fill();
  }
}

// Beacon pillar over the photo / drop target so the leg reads from afar.
function drawTargetBeacon(ctx, view, state, camera) {
  const mission = MISSIONS[state.missionIndex];
  if (!mission || (mission.kind !== "photo" && mission.kind !== "drop")) return null;
  const base = camera.project(mission.x, mission.z, 0);
  const top = camera.project(mission.x, mission.z, mission.alt + 90);
  if (!base || !top) return null;
  const grad = ctx.createLinearGradient(0, top.y, 0, base.y);
  grad.addColorStop(0, "rgba(53,224,200,0)");
  grad.addColorStop(1, "rgba(53,224,200,0.4)");
  ctx.fillStyle = grad;
  const w = clamp(26 * base.scale, 3, 60);
  ctx.fillRect(base.x - w / 2, top.y, w, base.y - top.y);
  ctx.strokeStyle = PALETTE.ringTeal;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(base.x, base.y, w * 2.1, w * 0.55, 0, 0, Math.PI * 2);
  ctx.stroke();
  return camera.project(mission.x, mission.z, mission.alt);
}

function drawDustAndStreaks(ctx, view, state) {
  const plane = state.plane;
  if (plane.onGround || state.screen !== "flying") return;
  // Dust motes streaming past at low level.
  if (plane.alt < 130) {
    ctx.fillStyle = "rgba(255,214,160,0.5)";
    for (let i = 0; i < 34; i += 1) {
      const speed = 0.25 + (i % 5) * 0.09;
      const t = (state.time * speed * (plane.speed / 40) + i * 0.618) % 1;
      const angle = i * 2.399;
      const radius = 30 + t * view.w * 0.62;
      const x = view.w / 2 + Math.cos(angle) * radius;
      const y = view.h * 0.55 + Math.sin(angle) * radius * 0.55;
      ctx.globalAlpha = (1 - t) * 0.55;
      ctx.beginPath();
      ctx.arc(x, y, 1 + t * 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  // Speed streaks when diving or boosting.
  if (plane.speed > 56) {
    ctx.strokeStyle = "rgba(255,246,227,0.4)";
    ctx.lineWidth = 2;
    for (let i = 0; i < 12; i += 1) {
      const t = (state.time * 1.7 + i * 0.37) % 1;
      const angle = i * 0.9 + 0.4;
      const r0 = view.w * (0.18 + t * 0.3);
      const x = view.w / 2 + Math.cos(angle) * r0;
      const y = view.h * 0.52 + Math.sin(angle) * r0 * 0.6;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(angle) * 46, y + Math.sin(angle) * 26);
      ctx.stroke();
    }
  }
}

// Full scene. Returns where the active target sits on screen (or null when
// behind) so the HUD can draw its marker and edge arrow.
export function drawScene(ctx, view, state, world) {
  const camera = makeCamera(view, state);

  ctx.save();
  // Bank the whole world a little; the aircraft banks more, which reads as
  // the camera lagging the roll like a real chase plane.
  ctx.translate(view.w / 2, camera.horizon);
  ctx.rotate(-state.plane.roll * 0.42);
  ctx.translate(-view.w / 2, -camera.horizon);

  drawSky(ctx, view, state, world, camera.horizon);
  drawGround(ctx, view, state, camera);
  drawRiver(ctx, world, camera);

  // Oasis pools.
  for (const pool of world.terrain.pools) {
    const p = camera.project(pool.x, pool.z, 0);
    if (!p || p.depth > 3000) continue;
    const r = pool.radius * p.scale;
    if (r < 2) continue;
    ctx.fillStyle = "rgba(63,158,87,0.5)";
    ctx.beginPath(); ctx.ellipse(p.x, p.y, r * 1.25, r * 0.34, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PALETTE.river;
    ctx.beginPath(); ctx.ellipse(p.x, p.y, r, r * 0.26, 0, 0, Math.PI * 2); ctx.fill();
  }

  drawRunway(ctx, view, state, camera);

  // Painter's algorithm over everything standing on or above the desert.
  const drawables = [];
  const collect = (x, z, alt, draw) => {
    const p = camera.project(x, z, alt);
    if (!p || p.depth > 3600) return;
    if (p.x < -view.w * 0.7 || p.x > view.w * 1.7) return;
    drawables.push({ depth: p.depth, draw: () => draw(p) });
  };
  for (const mesa of world.terrain.mesas) collect(mesa.x, mesa.z, 0, (p) => drawMesa(ctx, mesa, p));
  for (const hoodoo of world.terrain.hoodoos) collect(hoodoo.x, hoodoo.z, 0, (p) => drawHoodoo(ctx, hoodoo, p));
  for (const palm of world.terrain.palms) collect(palm.x, palm.z, 0, (p) => drawPalm(ctx, palm, p, state));
  for (const rock of world.terrain.rocks) {
    collect(rock.x, rock.z, 0, (p) => {
      const s = rock.size * p.scale;
      if (s < 1.4) return;
      ctx.fillStyle = "#9a5a34";
      ctx.beginPath();
      ctx.moveTo(p.x - s, p.y);
      ctx.lineTo(p.x - s * 0.3, p.y - s * 0.8);
      ctx.lineTo(p.x + s * 0.5, p.y - s * 0.55);
      ctx.lineTo(p.x + s, p.y);
      ctx.closePath();
      ctx.fill();
    });
  }
  for (const tuft of world.terrain.scrub) {
    collect(tuft.x, tuft.z, 0, (p) => {
      const s = tuft.size * p.scale;
      if (s < 1.2) return;
      ctx.strokeStyle = "rgba(90,110,52,0.85)";
      ctx.lineWidth = clamp(s * 0.14, 1, 3);
      for (let i = -2; i <= 2; i += 1) {
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x + i * s * 0.32, p.y - s * (0.8 - Math.abs(i) * 0.14));
        ctx.stroke();
      }
    });
  }
  for (const structure of world.structures) {
    collect(structure.x, structure.z, 0, (p) => drawStructure(ctx, structure, p, state));
  }
  for (const balloon of world.balloons) {
    collect(balloon.x, balloon.z, balloon.alt, (p) => drawBalloon(ctx, balloon, p, camera, state));
  }
  for (const ring of world.rings) {
    collect(ring.x, ring.z, ring.alt, (p) => drawRing(ctx, ring, p, camera, state));
  }
  drawables.sort((a, b) => b.depth - a.depth);
  for (const item of drawables) item.draw();

  const beaconPoint = drawTargetBeacon(ctx, view, state, camera);

  // Aircraft shadow on the desert, offset east by the low sun.
  const plane = state.plane;
  const shadowPoint = camera.project(plane.x + plane.alt * 0.55, plane.z + plane.alt * 0.18, 0);
  if (shadowPoint && !plane.onGround) {
    const fade = clamp(1 - plane.alt / 420, 0.08, 0.5);
    drawPlaneShadow(ctx, shadowPoint.x, shadowPoint.y, clamp(90 * shadowPoint.scale, 4, 130), fade);
  }

  ctx.restore();

  drawDustAndStreaks(ctx, view, state);
  drawPlane(ctx, view, state);

  // Camera flash for the survey plates.
  if (state.flashTimer > 0) {
    ctx.fillStyle = `rgba(255,252,240,${clamp(state.flashTimer * 1.5, 0, 0.75)})`;
    ctx.fillRect(0, 0, view.w, view.h);
  }

  const mission = MISSIONS[state.missionIndex];
  let targetScreen = beaconPoint;
  if (mission && !targetScreen) {
    targetScreen = camera.project(mission.x, mission.z, mission.alt);
  }
  return { camera, targetScreen };
}
