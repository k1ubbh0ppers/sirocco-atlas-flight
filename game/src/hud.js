// Sirocco Atlas — instruments and mission furniture. Big readable
// altitude / speed / heading numerals up top, a compass strip, attitude
// ball, fuel and damage bars, wind readout, the survey checklist, a
// chart minimap with the route drawn on it, and the target marker.

import {
  AIRCRAFT_REG, MISSIONS, PALETTE, WORLD, clamp, compassPoint,
  formatClock, headingDegrees,
} from "./config.js";
import { distanceToMission, feet, knots, targetBearing } from "./physics.js";
import { riverCentreX } from "./world.js";

export function panel(ctx, x, y, w, h, radius = 12) {
  ctx.fillStyle = PALETTE.panel;
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fill();
  ctx.stroke();
}

function bigReadout(ctx, x, y, label, value, unit, colour = PALETTE.hudText) {
  ctx.textAlign = "center";
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = "bold 12px Georgia, serif";
  ctx.fillText(label, x, y);
  ctx.fillStyle = colour;
  ctx.font = "bold 34px Georgia, serif";
  ctx.fillText(value, x, y + 34);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = "bold 11px Georgia, serif";
  ctx.fillText(unit, x, y + 50);
}

function bar(ctx, x, y, w, label, fraction, colour, text) {
  ctx.textAlign = "left";
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = "bold 11px Georgia, serif";
  ctx.fillText(label, x, y - 4);
  ctx.fillStyle = "rgba(255,246,227,0.16)";
  ctx.beginPath();
  ctx.roundRect(x, y, w, 11, 5);
  ctx.fill();
  ctx.fillStyle = colour;
  if (fraction > 0.01) {
    ctx.beginPath();
    ctx.roundRect(x, y, Math.max(8, w * clamp(fraction, 0, 1)), 11, 5);
    ctx.fill();
  }
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = "bold 11px Georgia, serif";
  ctx.textAlign = "right";
  ctx.fillText(text, x + w, y - 4);
}

function drawCompassStrip(ctx, view, state) {
  const w = Math.min(520, view.w * 0.44);
  const x = view.w / 2 - w / 2;
  const y = 14;
  panel(ctx, x, y, w, 40, 10);
  const degrees = headingDegrees(state.plane.heading);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x + 4, y + 4, w - 8, 32, 8);
  ctx.clip();
  ctx.textAlign = "center";
  for (let offset = -75; offset <= 75; offset += 15) {
    const deg = ((degrees + offset) % 360 + 360) % 360;
    const px = view.w / 2 + (offset / 75) * (w / 2 - 14);
    const major = deg % 45 === 0;
    ctx.fillStyle = major ? PALETTE.hudText : PALETTE.hudDim;
    ctx.font = major ? "bold 17px Georgia, serif" : "bold 12px Georgia, serif";
    ctx.fillText(major ? compassPoint(deg) : String(Math.round(deg / 10)), px, y + 26);
    ctx.fillRect(px - 1, y + 30, 2, 6);
  }
  ctx.restore();
  // Lubber line.
  ctx.fillStyle = PALETTE.ringGold;
  ctx.beginPath();
  ctx.moveTo(view.w / 2 - 7, y + 2);
  ctx.lineTo(view.w / 2 + 7, y + 2);
  ctx.lineTo(view.w / 2, y + 13);
  ctx.closePath();
  ctx.fill();
}

function drawAttitudeBall(ctx, cx, cy, radius, state) {
  const plane = state.plane;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(-plane.roll);
  const pitchOffset = plane.pitch * radius * 1.5;
  ctx.fillStyle = "#7fb2d9";
  ctx.fillRect(-radius * 1.6, -radius * 1.6 + pitchOffset, radius * 3.2, radius * 1.6);
  ctx.fillStyle = "#b06a34";
  ctx.fillRect(-radius * 1.6, pitchOffset, radius * 3.2, radius * 1.6);
  ctx.fillStyle = "#fff6e3";
  ctx.fillRect(-radius * 1.6, pitchOffset - 1.5, radius * 3.2, 3);
  ctx.restore();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, radius, 0, Math.PI * 2); ctx.stroke();
  // Fixed aircraft symbol.
  ctx.strokeStyle = PALETTE.ringGold;
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(cx - radius * 0.62, cy);
  ctx.lineTo(cx - radius * 0.18, cy);
  ctx.lineTo(cx, cy + radius * 0.14);
  ctx.lineTo(cx + radius * 0.18, cy);
  ctx.lineTo(cx + radius * 0.62, cy);
  ctx.stroke();
  ctx.fillStyle = PALETTE.ringGold;
  ctx.beginPath(); ctx.arc(cx, cy, 3, 0, Math.PI * 2); ctx.fill();
}

function drawMinimap(ctx, view, state, world) {
  const size = Math.min(196, view.w * 0.17);
  const x = view.w - size - 16;
  const y = view.h - size - 16;
  panel(ctx, x, y, size, size + 24, 12);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = "bold 11px Georgia, serif";
  ctx.textAlign = "left";
  ctx.fillText("SURVEY CHART · N ↑", x + 12, y + 17);

  const mapX = x + 10;
  const mapY = y + 24;
  const mapW = size - 20;
  const mapH = size - 12;
  const toMap = (wx, wz) => ({
    x: mapX + ((wx + 1900) / 3800) * mapW,
    y: mapY + ((wz + 3600) / 5600) * mapH,
  });

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(mapX, mapY, mapW, mapH, 8);
  ctx.clip();
  ctx.fillStyle = "#e8c188";
  ctx.fillRect(mapX, mapY, mapW, mapH);
  // River on the chart.
  ctx.strokeStyle = PALETTE.riverDeep;
  ctx.lineWidth = 4;
  ctx.beginPath();
  for (let z = 2200; z >= -3800; z -= 160) {
    const p = toMap(riverCentreX(z), z);
    if (z === 2200) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  }
  ctx.stroke();
  // Route line through every mission.
  ctx.strokeStyle = "rgba(201,58,46,0.75)";
  ctx.lineWidth = 1.8;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  MISSIONS.forEach((mission, i) => {
    const p = toMap(mission.x, mission.z);
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  });
  ctx.stroke();
  ctx.setLineDash([]);
  // Runway.
  const rwyA = toMap(0, -WORLD.runwayHalfLength);
  const rwyB = toMap(0, WORLD.runwayHalfLength);
  ctx.strokeStyle = "#3a2a22";
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(rwyA.x, rwyA.y); ctx.lineTo(rwyB.x, rwyB.y); ctx.stroke();
  ctx.fillStyle = PALETTE.ink;
  ctx.font = "bold 9px Georgia, serif";
  ctx.textAlign = "left";
  ctx.fillText("OAS", rwyB.x + 5, rwyB.y);
  // Mission pins.
  MISSIONS.forEach((mission, i) => {
    const p = toMap(mission.x, mission.z);
    ctx.fillStyle = state.missionDone[i]
      ? PALETTE.hudGood
      : i === state.missionIndex ? PALETTE.ringGold : "#fff6e3";
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(p.x, p.y, i === state.missionIndex ? 6 : 4.4, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = PALETTE.ink;
    ctx.font = "bold 8px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText(state.missionDone[i] ? "✓" : String(i + 1), p.x, p.y + 2.8);
  });
  // The Moth herself, rotated to heading.
  const self = toMap(state.plane.x, state.plane.z);
  ctx.save();
  ctx.translate(self.x, self.y);
  ctx.rotate(state.plane.heading);
  ctx.fillStyle = PALETTE.planeRed;
  ctx.strokeStyle = "#fff6e3";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(0, -10);
  ctx.lineTo(7, 7);
  ctx.lineTo(0, 3.4);
  ctx.lineTo(-7, 7);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.restore();
  ctx.restore();
}

function drawMissionChecklist(ctx, view, state) {
  const w = 292;
  const rowH = 25;
  const h = 44 + MISSIONS.length * rowH + 8;
  const x = view.w - w - 16;
  const y = 66;
  panel(ctx, x, y, w, h, 12);
  ctx.textAlign = "left";
  ctx.fillStyle = PALETTE.ringGold;
  ctx.font = "bold 14px Georgia, serif";
  ctx.fillText("✦ SURVEY ROUTE", x + 14, y + 24);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = "bold 11px Georgia, serif";
  ctx.textAlign = "right";
  ctx.fillText(`SCORE ${state.score}`, x + w - 14, y + 24);
  MISSIONS.forEach((mission, i) => {
    const rowY = y + 44 + i * rowH;
    const done = state.missionDone[i];
    const active = i === state.missionIndex && !done;
    if (active) {
      ctx.fillStyle = "rgba(255,211,77,0.16)";
      ctx.beginPath();
      ctx.roundRect(x + 7, rowY - 16, w - 14, rowH - 2, 7);
      ctx.fill();
    }
    ctx.textAlign = "left";
    ctx.fillStyle = done ? PALETTE.hudGood : active ? PALETTE.ringGold : PALETTE.hudDim;
    ctx.font = "bold 14px Georgia, serif";
    ctx.fillText(done ? "✓" : active ? "➤" : "·", x + 14, rowY);
    ctx.fillStyle = done ? "rgba(255,246,227,0.62)" : PALETTE.hudText;
    ctx.font = active ? "bold 13.5px Georgia, serif" : "13px Georgia, serif";
    ctx.fillText(mission.name, x + 36, rowY);
    ctx.textAlign = "right";
    ctx.fillStyle = PALETTE.hudDim;
    ctx.font = "bold 11px Georgia, serif";
    ctx.fillText(done ? "DONE" : `${mission.points}`, x + w - 14, rowY);
  });
}

function drawTargetMarker(ctx, view, state, targetScreen) {
  const mission = MISSIONS[state.missionIndex];
  if (!mission || state.screen !== "flying") return;
  const dist = Math.round(distanceToMission(state));
  const label = mission.kind === "land"
    ? `OASIS FIELD · ${dist} m`
    : `${mission.name.split("·")[0].trim().toUpperCase()} · ${dist} m`;

  if (targetScreen && targetScreen.x > 30 && targetScreen.x < view.w - 30 &&
      targetScreen.y > 70 && targetScreen.y < view.h - 30) {
    const { x, y } = targetScreen;
    const pulse = 1 + Math.sin(state.time * 4) * 0.12;
    ctx.strokeStyle = PALETTE.ringGold;
    ctx.lineWidth = 2.6;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.PI / 4);
    ctx.strokeRect(-15 * pulse, -15 * pulse, 30 * pulse, 30 * pulse);
    ctx.restore();
    ctx.fillStyle = PALETTE.ringGold;
    ctx.beginPath(); ctx.arc(x, y, 3.4, 0, Math.PI * 2); ctx.fill();
    ctx.font = "bold 13px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(38,20,10,0.72)";
    const textW = ctx.measureText(label).width + 18;
    ctx.beginPath();
    ctx.roundRect(x - textW / 2, y + 24, textW, 22, 8);
    ctx.fill();
    ctx.fillStyle = PALETTE.hudText;
    ctx.fillText(label, x, y + 39);
    return;
  }

  // Off-screen: an arrow pinned to the edge, pointing the way to turn.
  const bearing = targetBearing(state);
  const edgeX = clamp(view.w / 2 + Math.sin(bearing) * view.w * 0.42, 54, view.w - 54);
  const edgeY = Math.cos(bearing) < 0 ? view.h - 74 : 96;
  ctx.save();
  ctx.translate(edgeX, edgeY);
  ctx.rotate(bearing);
  ctx.fillStyle = PALETTE.ringGold;
  ctx.beginPath();
  ctx.moveTo(0, -20);
  ctx.lineTo(13, 12);
  ctx.lineTo(0, 5);
  ctx.lineTo(-13, 12);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.font = "bold 13px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillStyle = PALETTE.hudText;
  ctx.fillText(label, edgeX, edgeY + 36);
}

export function drawHud(ctx, view, state, world, targetScreen) {
  const plane = state.plane;

  drawCompassStrip(ctx, view, state);

  // Primary flight readouts, top-left: the three numbers the briefing
  // promises, large enough to read at a glance in any screenshot.
  panel(ctx, 16, 14, 330, 86, 12);
  bigReadout(ctx, 72, 34, "ALTITUDE", String(feet(plane.alt)), `FT · ${Math.round(plane.alt)} M`);
  bigReadout(
    ctx, 178, 34, "AIRSPEED", String(knots(plane.speed)), "KNOTS",
    plane.stalled ? PALETTE.hudBad : PALETTE.hudText,
  );
  const degrees = headingDegrees(plane.heading);
  bigReadout(
    ctx, 284, 34, "HEADING", `${String(degrees).padStart(3, "0")}°`,
    compassPoint(degrees),
  );

  // Vertical speed and throttle, under the primaries.
  panel(ctx, 16, 110, 330, 118, 12);
  drawAttitudeBall(ctx, 66, 169, 40, state);
  ctx.textAlign = "left";
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = "bold 11px Georgia, serif";
  ctx.fillText("VERT SPEED", 122, 134);
  ctx.fillStyle = plane.verticalSpeed < -6 ? PALETTE.hudBad : PALETTE.hudText;
  ctx.font = "bold 21px Georgia, serif";
  const vsFpm = Math.round(plane.verticalSpeed * 197);
  ctx.fillText(`${vsFpm > 0 ? "+" : ""}${vsFpm} ft/min`, 122, 157);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = "bold 11px Georgia, serif";
  ctx.fillText("WIND (SIROCCO)", 238, 134);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = "bold 21px Georgia, serif";
  ctx.fillText(`${knots(state.wind)} kt W`, 238, 157);
  bar(
    ctx, 122, 182, 208, "THROTTLE  W/S",
    plane.throttle, PALETTE.ringGold, `${Math.round(plane.throttle * 100)}%`,
  );
  bar(
    ctx, 122, 212, 96, "FUEL",
    plane.fuel / WORLD.startFuel,
    plane.fuel < 22 ? PALETTE.hudBad : PALETTE.hudGood,
    `${Math.round(plane.fuel)}%`,
  );
  bar(
    ctx, 234, 212, 96, "AIRFRAME",
    1 - plane.damage / 100,
    plane.damage > 55 ? PALETTE.hudBad : plane.damage > 25 ? PALETTE.hudWarn : PALETTE.hudGood,
    `${Math.round(100 - plane.damage)}%`,
  );

  // Sortie clock and aircraft identity, bottom-left.
  panel(ctx, 16, view.h - 62, 252, 46, 12);
  ctx.textAlign = "left";
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = "bold 11px Georgia, serif";
  ctx.fillText(`ATLAS MOTH ${AIRCRAFT_REG} · SORTIE`, 30, view.h - 40);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = "bold 19px Georgia, serif";
  ctx.fillText(
    `${formatClock(state.sortieTime)}   📷 ${state.photos}   ◎ ${state.ringsThreaded}/3`,
    30, view.h - 18,
  );

  drawMissionChecklist(ctx, view, state);
  drawMinimap(ctx, view, state, world);
  drawTargetMarker(ctx, view, state, targetScreen);

  // Warnings, centre-screen where they cannot be missed.
  const warnings = [];
  if (plane.stalled) warnings.push(["⚠ STALL — nose down, add power", PALETTE.hudBad]);
  if (plane.overstressed) warnings.push(["⚠ OVERSTRESS — ease the stick", PALETTE.hudWarn]);
  if (plane.fuel < 18 && !plane.onGround) warnings.push(["⚠ LOW FUEL — head for Oasis Field", PALETTE.hudWarn]);
  if (plane.damage > 60) warnings.push(["⚠ AIRFRAME CRITICAL", PALETTE.hudBad]);
  warnings.forEach(([text, colour], i) => {
    const y = view.h * 0.2 + i * 34;
    ctx.font = "bold 19px Georgia, serif";
    const w = ctx.measureText(text).width + 34;
    ctx.fillStyle = "rgba(60,14,8,0.78)";
    ctx.strokeStyle = colour;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(view.w / 2 - w / 2, y - 22, w, 32, 10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = colour;
    ctx.textAlign = "center";
    ctx.fillText(text, view.w / 2, y);
  });

  // Mission-complete banner.
  if (state.bannerTimer > 0 && state.banner) {
    const alpha = clamp(state.bannerTimer, 0, 1);
    ctx.globalAlpha = alpha;
    ctx.font = "bold 25px Georgia, serif";
    const w = ctx.measureText(state.banner).width + 52;
    ctx.fillStyle = "rgba(38,52,16,0.85)";
    ctx.strokeStyle = PALETTE.hudGood;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(view.w / 2 - w / 2, 64, w, 44, 12);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#eaffd6";
    ctx.textAlign = "center";
    ctx.fillText(state.banner, view.w / 2, 93);
    ctx.globalAlpha = 1;
  }

  // Instructor toast along the bottom.
  if (state.toastTimer > 0 && state.toast) {
    ctx.font = "bold 16px Georgia, serif";
    const w = ctx.measureText(state.toast).width + 40;
    ctx.fillStyle = PALETTE.panel;
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(view.w / 2 - w / 2, view.h - 58, w, 34, 10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = PALETTE.hudText;
    ctx.textAlign = "center";
    ctx.fillText(state.toast, view.w / 2, view.h - 36);
  }

  // Controls reminder, small, bottom-centre above the toast line.
  if (state.screen === "flying") {
    ctx.fillStyle = "rgba(255,246,227,0.78)";
    ctx.font = "bold 12px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText(
      "W/S throttle · ↑↓ pitch · A/D bank · SPACE camera/drop · SHIFT boost · C view · P pause",
      view.w / 2, view.h - 8,
    );
  }
}
