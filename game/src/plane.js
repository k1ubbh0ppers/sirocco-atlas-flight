// Sirocco Atlas — the Atlas Moth herself, drawn big in chase view: cream
// and scarlet biplane wings with teal tips, struts and rigging, a spinning
// prop disc, glazed cockpit with the pilot's scarf streaming, striped
// tail, fixed gear with spats, and a long desert shadow on the ground.

import { PALETTE, clamp } from "./config.js";

// Screen-space anchor for the aircraft in each camera mode. The chase
// camera keeps her low-centre so the canyon and the next ring stay in
// frame above her wings; cockpit mode pushes her down and larger.
export function planeAnchor(view, cameraMode) {
  if (cameraMode === 1) return { x: view.w * 0.5, y: view.h * 0.88, scale: view.h / 520 };
  if (cameraMode === 2) return { x: view.w * 0.5, y: view.h * 0.62, scale: view.h / 1150 };
  return { x: view.w * 0.5, y: view.h * 0.74, scale: view.h / 800 };
}

function wing(ctx, halfSpan, chord, y, colour, tipColour) {
  // One wing panel pair with rounded tips and teal tip caps.
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(-halfSpan, y);
  ctx.quadraticCurveTo(-halfSpan - 14, y + chord * 0.45, -halfSpan + 6, y + chord);
  ctx.lineTo(halfSpan - 6, y + chord);
  ctx.quadraticCurveTo(halfSpan + 14, y + chord * 0.45, halfSpan, y);
  ctx.quadraticCurveTo(0, y - chord * 0.34, -halfSpan, y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = tipColour;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * (halfSpan - 52), y + 2);
    ctx.lineTo(side * halfSpan, y);
    ctx.quadraticCurveTo(side * (halfSpan + 14), y + chord * 0.45, side * (halfSpan - 6), y + chord);
    ctx.lineTo(side * (halfSpan - 52), y + chord - 2);
    ctx.closePath();
    ctx.fill();
  }
  // Rib stitching lines along the span.
  ctx.strokeStyle = "rgba(90,45,20,0.28)";
  ctx.lineWidth = 1.4;
  for (let i = -6; i <= 6; i += 1) {
    if (i === 0) continue;
    ctx.beginPath();
    ctx.moveTo(i * halfSpan * 0.14, y + 2);
    ctx.lineTo(i * halfSpan * 0.14, y + chord - 2);
    ctx.stroke();
  }
}

export function drawPlane(ctx, view, state) {
  const plane = state.plane;
  const anchor = planeAnchor(view, state.cameraMode);
  const s = anchor.scale;
  const bob = Math.sin(state.time * 2.1) * 3 * s + state.shake * Math.sin(state.time * 47) * 7;

  ctx.save();
  ctx.translate(anchor.x + state.mouseLook.x * -18, anchor.y + bob + plane.pitch * 26 * s);
  ctx.rotate(plane.roll * 0.82);
  ctx.scale(s, s);

  // --- Tail feathers first (furthest from the chase camera) ---------------
  ctx.fillStyle = PALETTE.planeRed;
  ctx.beginPath(); // horizontal stabiliser
  ctx.moveTo(-118, 58);
  ctx.quadraticCurveTo(0, 40, 118, 58);
  ctx.quadraticCurveTo(112, 78, 60, 80);
  ctx.lineTo(-60, 80);
  ctx.quadraticCurveTo(-112, 78, -118, 58);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.planeCream;
  ctx.fillRect(-118, 62, 34, 12);
  ctx.fillRect(84, 62, 34, 12);

  // Vertical fin with sunburst stripes and the registration.
  ctx.fillStyle = PALETTE.planeCream;
  ctx.beginPath();
  ctx.moveTo(-7, 78);
  ctx.quadraticCurveTo(-10, 8, 4, -16);
  ctx.quadraticCurveTo(30, -8, 30, 34);
  ctx.lineTo(22, 78);
  ctx.closePath();
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = PALETTE.planeRed;
  for (let i = 0; i < 4; i += 1) {
    ctx.beginPath();
    ctx.moveTo(8, 80);
    ctx.lineTo(-16 + i * 16, -22);
    ctx.lineTo(-6 + i * 16, -22);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = PALETTE.ink;
  ctx.font = "bold 13px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText("SA-204", 11, 66);

  // --- Fuselage -------------------------------------------------------------
  const bodyGrad = ctx.createLinearGradient(-34, 0, 34, 0);
  bodyGrad.addColorStop(0, "#d9c39a");
  bodyGrad.addColorStop(0.38, PALETTE.planeCream);
  bodyGrad.addColorStop(0.62, "#fff8e8");
  bodyGrad.addColorStop(1, "#c9a877");
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(-16, 84);
  ctx.quadraticCurveTo(-36, 30, -34, -34);
  ctx.quadraticCurveTo(-32, -86, 0, -96);
  ctx.quadraticCurveTo(32, -86, 34, -34);
  ctx.quadraticCurveTo(36, 30, 16, 84);
  ctx.quadraticCurveTo(0, 94, -16, 84);
  ctx.closePath();
  ctx.fill();
  // Scarlet cheatline sweeping to the tail.
  ctx.fillStyle = PALETTE.planeRed;
  ctx.beginPath();
  ctx.moveTo(-35, -6);
  ctx.quadraticCurveTo(0, 8, 35, -6);
  ctx.lineTo(30, 20);
  ctx.quadraticCurveTo(0, 32, -30, 20);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.planeTeal;
  ctx.fillRect(-33, 24, 66, 5);

  // Rudder blade below the rear fuselage, striped, closest to the camera.
  ctx.fillStyle = PALETTE.planeCream;
  ctx.beginPath();
  ctx.moveTo(-6, 62);
  ctx.lineTo(16, 62);
  ctx.quadraticCurveTo(24, 96, 12, 122);
  ctx.quadraticCurveTo(0, 130, -8, 120);
  ctx.quadraticCurveTo(-12, 92, -6, 62);
  ctx.closePath();
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = PALETTE.planeRed;
  ctx.fillRect(-14, 84, 42, 11);
  ctx.fillRect(-14, 106, 42, 11);
  ctx.restore();
  ctx.strokeStyle = "rgba(90,45,20,0.45)";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-6, 62);
  ctx.lineTo(16, 62);
  ctx.quadraticCurveTo(24, 96, 12, 122);
  ctx.quadraticCurveTo(0, 130, -8, 120);
  ctx.quadraticCurveTo(-12, 92, -6, 62);
  ctx.closePath();
  ctx.stroke();

  // --- Lower wing, then struts, then the great upper wing -------------------
  wing(ctx, 252, 40, 26, "#e8d3ac", PALETTE.planeRed);

  ctx.strokeStyle = "#6e4a2a";
  ctx.lineWidth = 5;
  for (const side of [-1, 1]) {
    for (const xOff of [88, 178]) {
      ctx.beginPath();
      ctx.moveTo(side * xOff, 30);
      ctx.lineTo(side * (xOff + 14), -64);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(side * (xOff + 34), 32);
      ctx.lineTo(side * (xOff + 14), -64);
      ctx.stroke();
    }
    // Cabane struts to the fuselage.
    ctx.beginPath();
    ctx.moveTo(side * 26, -18);
    ctx.lineTo(side * 62, -72);
    ctx.stroke();
  }
  // Rigging wires.
  ctx.strokeStyle = "rgba(58,42,34,0.55)";
  ctx.lineWidth = 1.3;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 88, 30);
    ctx.lineTo(side * 196, -62);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(side * 212, 32);
    ctx.lineTo(side * 102, -62);
    ctx.stroke();
  }

  wing(ctx, 308, 48, -104, PALETTE.planeCream, PALETTE.planeTeal);
  // Survey roundels on the upper wing.
  for (const side of [-1, 1]) {
    const cx = side * 205;
    const cy = -82;
    ctx.fillStyle = PALETTE.planeRed;
    ctx.beginPath(); ctx.arc(cx, cy, 25, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PALETTE.planeCream;
    ctx.beginPath(); ctx.arc(cx, cy, 17, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#f2a03d";
    ctx.beginPath(); ctx.arc(cx, cy, 9, 0, Math.PI * 2); ctx.fill();
  }
  // Aileron hinge lines.
  ctx.strokeStyle = "rgba(90,45,20,0.4)";
  ctx.lineWidth = 2;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 150, -66);
    ctx.lineTo(side * 296, -70);
    ctx.stroke();
  }

  // --- Cockpit, pilot, scarf --------------------------------------------------
  ctx.fillStyle = "#4a3220";
  ctx.beginPath();
  ctx.ellipse(0, -34, 27, 34, 0, 0, Math.PI * 2);
  ctx.fill();
  // Leather coaming.
  ctx.strokeStyle = "#7a4a26";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.ellipse(0, -34, 27, 34, 0, 0, Math.PI * 2);
  ctx.stroke();
  // Pilot: helmet, goggles strap, shoulders.
  ctx.fillStyle = "#8a5a34";
  ctx.beginPath(); ctx.arc(0, -46, 16, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#e8b48a";
  ctx.beginPath(); ctx.arc(0, -40, 11, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PALETTE.planeTeal;
  ctx.beginPath();
  ctx.moveTo(-20, -8);
  ctx.quadraticCurveTo(0, -28, 20, -8);
  ctx.quadraticCurveTo(14, 6, -14, 6);
  ctx.closePath();
  ctx.fill();
  // Scarf streaming in the slipstream, animated by airspeed.
  const flutter = Math.sin(state.time * 13) * (3 + plane.speed * 0.08);
  ctx.fillStyle = "#ffb020";
  ctx.beginPath();
  ctx.moveTo(8, -36);
  ctx.quadraticCurveTo(38, -30 + flutter, 58, -12 + flutter * 1.6);
  ctx.quadraticCurveTo(40, -16 + flutter, 12, -24);
  ctx.closePath();
  ctx.fill();
  // Windscreen glint.
  ctx.fillStyle = "rgba(190,240,255,0.5)";
  ctx.beginPath();
  ctx.moveTo(-18, -66);
  ctx.quadraticCurveTo(0, -78, 18, -66);
  ctx.lineTo(14, -54);
  ctx.quadraticCurveTo(0, -62, -14, -54);
  ctx.closePath();
  ctx.fill();

  // Camera pod under the fuselage — she is a survey ship, after all.
  ctx.fillStyle = PALETTE.planeDark;
  ctx.beginPath();
  ctx.ellipse(0, 52, 15, 20, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#9adfff";
  ctx.beginPath(); ctx.arc(0, 60, 7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.beginPath(); ctx.arc(-2, 57, 2.6, 0, Math.PI * 2); ctx.fill();

  // --- Fixed gear with spats ----------------------------------------------------
  ctx.strokeStyle = "#5a3d22";
  ctx.lineWidth = 7;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 22, 34);
    ctx.lineTo(side * 62, 96);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(side * 8, 48);
    ctx.lineTo(side * 62, 96);
    ctx.stroke();
    // Spat.
    ctx.fillStyle = PALETTE.planeRed;
    ctx.beginPath();
    ctx.ellipse(side * 66, 104, 17, 30, side * 0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#241812";
    ctx.beginPath();
    ctx.ellipse(side * 66, 124, 13, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#c9c9c9";
    ctx.beginPath(); ctx.arc(side * 66, 124, 4.5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = "#5a3d22";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-62, 96);
  ctx.lineTo(62, 96);
  ctx.stroke();

  // --- Engine cowling and prop disc (nose, top of frame) ------------------------
  ctx.fillStyle = PALETTE.planeRed;
  ctx.beginPath();
  ctx.ellipse(0, -96, 30, 20, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#8f241b";
  ctx.beginPath();
  ctx.ellipse(0, -100, 19, 12, 0, 0, Math.PI * 2);
  ctx.fill();

  const propBlur = clamp(plane.throttle * 1.4 + plane.speed / 90, 0.12, 1);
  ctx.save();
  ctx.translate(0, -104);
  ctx.fillStyle = `rgba(70,45,30,${0.16 * propBlur})`;
  ctx.beginPath();
  ctx.ellipse(0, 0, 118, 17, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.rotate(Math.sin(state.propAngle) * 0.06);
  ctx.fillStyle = `rgba(92,58,32,${0.55 + propBlur * 0.3})`;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(side * 58, 0, 58, 8.5, side * 0.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffd34d";
    ctx.beginPath();
    ctx.ellipse(side * 106, side * 3, 11, 7, side * 0.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(92,58,32,${0.55 + propBlur * 0.3})`;
  }
  ctx.fillStyle = "#3a2a22";
  ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#ffd34d";
  ctx.beginPath(); ctx.arc(0, 0, 4.5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // Exhaust stubs with a heat shimmer puff at high throttle.
  if (plane.throttle > 0.55 && !plane.onGround) {
    ctx.fillStyle = "rgba(255,240,220,0.20)";
    for (let i = 0; i < 3; i += 1) {
      const puff = (state.time * 2.4 + i / 3) % 1;
      ctx.beginPath();
      ctx.ellipse(30 + puff * 26, -70 + puff * 60, 7 + puff * 15, 5 + puff * 9, 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

// Long evening shadow, projected by the renderer onto the ground plane
// point beneath the aircraft. Drawn as a soft biplane silhouette.
export function drawPlaneShadow(ctx, x, y, scale, alpha) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale * 0.32);
  ctx.fillStyle = `rgba(58,26,10,${alpha})`;
  ctx.beginPath();
  ctx.ellipse(0, 0, 150, 46, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, 44, 62, 22, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
