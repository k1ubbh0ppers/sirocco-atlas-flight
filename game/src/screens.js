// Sirocco Atlas — the paper-and-ink layer: title screen, the survey
// mission board, pause card, landing report and crash report. Drawn over
// the live desert so every screen still shows the canyon behind it.
// Each draw returns its buttons; main.js hit-tests clicks against them.

import {
  AIRCRAFT_NAME, AIRCRAFT_REG, FIELD_NAME, GAME_SUBTITLE, GAME_TITLE,
  MISSIONS, PALETTE, formatClock, gradeFor,
} from "./config.js";
import { panel } from "./hud.js";

function button(ctx, x, y, w, h, id, label, primary = false) {
  ctx.fillStyle = primary ? PALETTE.planeRed : "rgba(255,246,227,0.12)";
  ctx.strokeStyle = primary ? "#ffd9a0" : PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 12);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#fff6e3";
  ctx.font = "bold 19px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText(label, x + w / 2, y + h / 2 + 7);
  return { id, x, y, w, h };
}

export function hitButton(buttons, click) {
  if (!click) return null;
  for (const btn of buttons) {
    if (click.x >= btn.x && click.x <= btn.x + btn.w &&
        click.y >= btn.y && click.y <= btn.y + btn.h) {
      return btn.id;
    }
  }
  return null;
}

function dimScene(ctx, view, alpha = 0.34) {
  ctx.fillStyle = `rgba(30,14,6,${alpha})`;
  ctx.fillRect(0, 0, view.w, view.h);
}

export function drawMenu(ctx, view, state) {
  dimScene(ctx, view, 0.22);
  const x = Math.max(36, view.w * 0.055);
  const y = view.h * 0.09;

  ctx.textAlign = "left";
  ctx.fillStyle = PALETTE.ringGold;
  ctx.font = "bold 16px Georgia, serif";
  ctx.fillText("✦  ATLAS SURVEY COMPANY  ·  EST. 1932  ✦", x, y);
  ctx.fillStyle = "#fff6e3";
  ctx.font = `bold ${Math.min(88, view.w * 0.068)}px Georgia, serif`;
  ctx.shadowColor = "rgba(60,20,5,0.65)";
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 4;
  ctx.fillText(GAME_TITLE, x - 3, y + 82);
  ctx.shadowOffsetY = 0;
  ctx.fillStyle = "#ffd9a0";
  ctx.font = "bold 25px Georgia, serif";
  ctx.fillText(GAME_SUBTITLE, x, y + 122);

  panel(ctx, x, y + 148, Math.min(560, view.w * 0.46), 158, 14);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = "17px Georgia, serif";
  const lines = [
    "Golden hour over the Sirocco Canyon. You are the survey",
    `pilot of the ${AIRCRAFT_NAME} (${AIRCRAFT_REG}),`,
    "charting a river no map has ever held still.",
    "",
    "Thread three survey rings, photograph the confluence,",
    "drop supplies to the balloon camp — then bring her home",
    `to ${FIELD_NAME} before the light goes.`,
  ];
  lines.forEach((line, i) => ctx.fillText(line, x + 22, y + 182 + i * 21));

  const buttons = [];
  buttons.push(button(ctx, x, y + 330, 262, 56, "start", "▶  START SORTIE", true));
  buttons.push(button(ctx, x + 278, y + 330, 262, 56, "briefing", "MISSION BOARD"));
  ctx.fillStyle = "rgba(255,246,227,0.9)";
  ctx.font = "bold 14px Georgia, serif";
  ctx.fillText(
    "W/S throttle · ↑↓ pitch · A/D bank · SPACE camera/drop · C view · P pause · R restart",
    x, y + 424,
  );
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = "14px Georgia, serif";
  ctx.fillText("Enter also starts. Sound begins on your first key or click (M mutes).", x, y + 448);
  return buttons;
}

const CONTROL_ROWS = [
  ["W / S", "Throttle up / down"],
  ["↑ / ↓", "Pitch nose up / down"],
  ["A / D or ← →", "Bank left / right (turns)"],
  ["Q / E", "Rudder nudge"],
  ["SPACE", "Expose plate / drop crate"],
  ["SHIFT", "Boost (burns fuel fast)"],
  ["C", "Chase / close / survey camera"],
  ["Mouse drag", "Look around, gentle bank"],
  ["P / Esc", "Pause"],
  ["R", "Restart sortie"],
];

export function drawBriefing(ctx, view, state) {
  dimScene(ctx, view, 0.3);
  const w = Math.min(1060, view.w - 64);
  const h = Math.min(660, view.h - 56);
  const x = (view.w - w) / 2;
  const y = (view.h - h) / 2;
  panel(ctx, x, y, w, h, 18);

  ctx.textAlign = "left";
  ctx.fillStyle = PALETTE.ringGold;
  ctx.font = "bold 15px Georgia, serif";
  ctx.fillText("✦  ATLAS SURVEY COMPANY  ·  EVENING SORTIE  ✦", x + 30, y + 38);
  ctx.fillStyle = "#fff6e3";
  ctx.font = "bold 40px Georgia, serif";
  ctx.fillText("Mission Board — Sirocco Canyon Route", x + 30, y + 82);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = "16px Georgia, serif";
  ctx.fillText(
    `${AIRCRAFT_NAME} ${AIRCRAFT_REG} · wind sirocco ${Math.round(state.wind * 1.944)} kt from the west, gusting · light failing in ~40 min`,
    x + 30, y + 108,
  );

  // Route legs, left column.
  const legX = x + 30;
  let legY = y + 146;
  MISSIONS.forEach((mission, i) => {
    const done = state.missionDone[i];
    ctx.fillStyle = done ? PALETTE.hudGood : PALETTE.ringGold;
    ctx.font = "bold 17px Georgia, serif";
    ctx.fillText(done ? "✓" : `${i + 1}.`, legX, legY);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = "bold 17px Georgia, serif";
    ctx.fillText(mission.name, legX + 34, legY);
    ctx.textAlign = "right";
    ctx.fillStyle = PALETTE.hudDim;
    ctx.font = "bold 13px Georgia, serif";
    ctx.fillText(`${mission.points} pts`, legX + w * 0.56, legY);
    ctx.textAlign = "left";
    ctx.fillStyle = "rgba(255,217,160,0.92)";
    ctx.font = "14px Georgia, serif";
    ctx.fillText(mission.detail, legX + 34, legY + 20);
    legY += 52;
  });

  // Controls, right column.
  const ctrlX = x + w * 0.62;
  ctx.fillStyle = PALETTE.ringGold;
  ctx.font = "bold 16px Georgia, serif";
  ctx.fillText("CONTROLS", ctrlX, y + 146);
  CONTROL_ROWS.forEach(([key, action], i) => {
    const rowY = y + 174 + i * 27;
    ctx.fillStyle = "rgba(255,246,227,0.14)";
    ctx.beginPath();
    ctx.roundRect(ctrlX, rowY - 17, 118, 22, 6);
    ctx.fill();
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = "bold 12.5px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText(key, ctrlX + 59, rowY - 2);
    ctx.textAlign = "left";
    ctx.font = "14px Georgia, serif";
    ctx.fillStyle = PALETTE.hudDim;
    ctx.fillText(action, ctrlX + 130, rowY - 2);
  });

  ctx.fillStyle = "rgba(255,217,160,0.95)";
  ctx.font = "italic 14.5px Georgia, serif";
  ctx.fillText("Discipline pays: centred rings, low river runs and a greased", ctrlX, y + 466);
  ctx.fillText("landing all score. Stall, overstress and empty tanks do not.", ctrlX, y + 488);

  const buttons = [];
  buttons.push(button(ctx, x + 30, y + h - 76, 280, 52, "start", "▶  TAKE OFF", true));
  buttons.push(button(ctx, x + 326, y + h - 76, 220, 52, "menu", "BACK"));
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = "bold 13px Georgia, serif";
  ctx.fillText("B re-reads this board anytime.", x + 586, y + h - 44);
  return buttons;
}

export function drawPause(ctx, view, state) {
  dimScene(ctx, view, 0.45);
  const w = 460;
  const h = 380;
  const x = (view.w - w) / 2;
  const y = (view.h - h) / 2;
  panel(ctx, x, y, w, h, 18);
  ctx.textAlign = "center";
  ctx.fillStyle = "#fff6e3";
  ctx.font = "bold 42px Georgia, serif";
  ctx.fillText("Paused", view.w / 2, y + 68);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = "16px Georgia, serif";
  ctx.fillText(
    `Sortie ${formatClock(state.sortieTime)} · score ${state.score} · leg ${state.missionIndex + 1} of ${MISSIONS.length}`,
    view.w / 2, y + 100,
  );
  ctx.fillText("The sirocco waits for no one — but it will wait for you.", view.w / 2, y + 126);
  const buttons = [];
  buttons.push(button(ctx, x + 70, y + 156, w - 140, 52, "resume", "▶  RESUME FLIGHT", true));
  buttons.push(button(ctx, x + 70, y + 222, w - 140, 52, "briefing", "MISSION BOARD"));
  buttons.push(button(ctx, x + 70, y + 288, w - 140, 52, "restart", "RESTART SORTIE"));
  return buttons;
}

function reportTable(ctx, x, y, w, state) {
  let rowY = y;
  MISSIONS.forEach((mission, i) => {
    const done = state.missionDone[i];
    ctx.textAlign = "left";
    ctx.fillStyle = done ? PALETTE.hudGood : PALETTE.hudBad;
    ctx.font = "bold 16px Georgia, serif";
    ctx.fillText(done ? "✓" : "✗", x, rowY);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = "bold 15.5px Georgia, serif";
    ctx.fillText(mission.name, x + 30, rowY);
    ctx.fillStyle = PALETTE.hudDim;
    ctx.font = "13.5px Georgia, serif";
    ctx.fillText(state.missionNotes[i] || (done ? "" : "Not completed"), x + 30, rowY + 18);
    ctx.textAlign = "right";
    ctx.fillStyle = done ? PALETTE.ringGold : "rgba(255,217,160,0.5)";
    ctx.font = "bold 14px Georgia, serif";
    ctx.fillText(done ? `+${mission.points}` : "0", x + w, rowY);
    rowY += 44;
  });
  return rowY;
}

export function drawReport(ctx, view, state) {
  dimScene(ctx, view, 0.32);
  const w = Math.min(880, view.w - 64);
  const h = Math.min(668, view.h - 48);
  const x = (view.w - w) / 2;
  const y = (view.h - h) / 2;
  panel(ctx, x, y, w, h, 18);
  const grade = gradeFor(state.score);

  ctx.textAlign = "left";
  ctx.fillStyle = PALETTE.ringGold;
  ctx.font = "bold 15px Georgia, serif";
  ctx.fillText("✦  ATLAS SURVEY COMPANY  ·  SORTIE REPORT  ✦", x + 30, y + 38);
  ctx.fillStyle = "#fff6e3";
  ctx.font = "bold 38px Georgia, serif";
  ctx.fillText("Home before dark — chart delivered", x + 30, y + 80);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = "16px Georgia, serif";
  ctx.fillText(state.landingGrade || "Down safe at Oasis Field", x + 30, y + 106);

  // Grade stamp.
  const stampX = x + w - 132;
  const stampY = y + 34;
  ctx.save();
  ctx.translate(stampX + 46, stampY + 46);
  ctx.rotate(-0.14);
  ctx.strokeStyle = PALETTE.planeRed;
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(0, 0, 46, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(0, 0, 38, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = PALETTE.planeRed;
  ctx.font = "bold 52px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText(grade.letter, 0, 19);
  ctx.restore();
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = "bold 14px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText(grade.title, stampX + 46, stampY + 112);

  const tableEnd = reportTable(ctx, x + 30, y + 148, w - 220, state);

  ctx.textAlign = "left";
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = "16px Georgia, serif";
  ctx.fillText(
    `Time ${formatClock(state.sortieTime)} · plates ${state.photos} · rings ${state.ringsThreaded}/3` +
    (state.bestRingOffset !== null ? ` · best ring ${state.bestRingOffset} m off centre` : "") +
    ` · fuel ${Math.round(state.plane.fuel)}% · airframe ${Math.round(100 - state.plane.damage)}%`,
    x + 30, tableEnd + 16,
  );
  ctx.fillStyle = PALETTE.ringGold;
  ctx.font = "bold 34px Georgia, serif";
  ctx.fillText(`SCORE  ${state.score}`, x + 30, tableEnd + 60);

  const buttons = [];
  buttons.push(button(ctx, x + w - 300, y + h - 76, 270, 52, "restart", "↻  FLY IT AGAIN", true));
  return buttons;
}

export function drawCrashed(ctx, view, state) {
  dimScene(ctx, view, 0.42);
  const w = Math.min(820, view.w - 64);
  const h = Math.min(620, view.h - 48);
  const x = (view.w - w) / 2;
  const y = (view.h - h) / 2;
  panel(ctx, x, y, w, h, 18);

  ctx.textAlign = "left";
  ctx.fillStyle = PALETTE.hudBad;
  ctx.font = "bold 15px Georgia, serif";
  ctx.fillText("✦  ATLAS SURVEY COMPANY  ·  INCIDENT REPORT  ✦", x + 30, y + 38);
  ctx.fillStyle = "#fff6e3";
  ctx.font = "bold 38px Georgia, serif";
  ctx.fillText("The Moth is down in the dust", x + 30, y + 80);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = "17px Georgia, serif";
  ctx.fillText(state.crashReason || "Hard arrival", x + 30, y + 108);
  ctx.fillText("Pilot walked away with the plates. The chart, less so.", x + 30, y + 132);

  const tableEnd = reportTable(ctx, x + 30, y + 172, w - 60, state);
  ctx.textAlign = "left";
  ctx.fillStyle = PALETTE.ringGold;
  ctx.font = "bold 30px Georgia, serif";
  ctx.fillText(`SCORE  ${state.score}`, x + 30, tableEnd + 34);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = "15px Georgia, serif";
  ctx.fillText(
    `Survived ${formatClock(state.sortieTime)} · rings ${state.ringsThreaded}/3 · plates ${state.photos}`,
    x + 30, tableEnd + 62,
  );

  const buttons = [];
  buttons.push(button(ctx, x + w - 300, y + h - 76, 270, 52, "restart", "↻  TRY AGAIN", true));
  buttons.push(button(ctx, x + 30, y + h - 76, 220, 52, "briefing", "MISSION BOARD"));
  return buttons;
}

// Landing checklist card used on final approach (and staged in shot 4):
// the four things that decide whether the arrival is a landing or a story.
export function drawApproachCard(ctx, view, state) {
  const plane = state.plane;
  const speedKt = Math.round(plane.speed * 1.944);
  const items = [
    ["Gear down & locked", true],
    ["Runway 36 in sight", true],
    [`Speed ${speedKt} kt (target < 75)`, speedKt < 75],
    [`Sink ${Math.abs(Math.round(plane.verticalSpeed * 197))} ft/min (gentle)`, plane.verticalSpeed > -6.5],
    [`Fuel ${Math.round(plane.fuel)}% remaining`, plane.fuel > 8],
  ];
  const w = 320;
  const h = 58 + items.length * 28;
  const x = 16;
  const y = view.h - h - 76;
  panel(ctx, x, y, w, h, 12);
  ctx.textAlign = "left";
  ctx.fillStyle = PALETTE.ringGold;
  ctx.font = "bold 15px Georgia, serif";
  ctx.fillText("✦ FINAL APPROACH CHECKLIST", x + 16, y + 28);
  items.forEach(([label, ok], i) => {
    const rowY = y + 58 + i * 28;
    ctx.fillStyle = ok ? PALETTE.hudGood : PALETTE.hudWarn;
    ctx.font = "bold 15px Georgia, serif";
    ctx.fillText(ok ? "✓" : "!", x + 16, rowY);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = "14.5px Georgia, serif";
    ctx.fillText(label, x + 40, rowY);
  });
}
