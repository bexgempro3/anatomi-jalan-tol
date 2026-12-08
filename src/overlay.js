import * as THREE from "three";
import { PALETTE } from "./palette.js";
import { clamp, easeOutCubic, smoothstep } from "./prng.js";

/**
 * Parse WebVTT timestamps & text into sorted cue list.
 */
export function parseVtt(vttText) {
  const cues = [];
  const blocks = String(vttText || "").trim().split(/\r?\n\r?\n+/);
  const toSec = (ts) => {
    const m = ts.trim().match(/(?:(\d+):)?(\d{2}):(\d{2})[.,](\d{3})/);
    if (!m) return 0;
    return Number(m[1] || 0) * 3600 + Number(m[2]) * 60 + Number(m[3]) + Number(m[4]) / 1000;
  };
  for (const b of blocks) {
    const lines = b.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const arrowIdx = lines.findIndex((l) => l.includes("-->"));
    if (arrowIdx === -1) continue;
    const [a, c] = lines[arrowIdx].split("-->").map((s) => s.trim().split(" ")[0]);
    const text = lines.slice(arrowIdx + 1).join(" ").trim();
    if (text) cues.push({ start: toSec(a), end: toSec(c), text });
  }
  return cues;
}

const _proj = new THREE.Vector3();

function projectWorld(worldPos, camera, w, h) {
  _proj.set(worldPos[0], worldPos[1], worldPos[2]).project(camera);
  if (_proj.z > 1 || _proj.z < -1) return null;
  return {
    x: (_proj.x * 0.5 + 0.5) * w,
    y: (-_proj.y * 0.5 + 0.5) * h,
  };
}

function wrapLines(ctx, text, maxWidth) {
  const words = text.split(/\s+/);
  const lines = [];
  let cur = "";
  for (const word of words) {
    const cand = cur ? `${cur} ${word}` : word;
    if (ctx.measureText(cand).width > maxWidth && cur) {
      lines.push(cur);
      cur = word;
    } else {
      cur = cand;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

export function createOverlayRenderer(canvas, vttCues = []) {
  const ctx = canvas.getContext("2d");
  const W = canvas.width;
  const H = canvas.height;

  function drawTitleBlock(alpha, { kicker, title, subtitle, align = "left", x = 76, y = 78 }) {
    if (alpha <= 0.01) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.textAlign = align;
    ctx.textBaseline = "top";

    // Subtle soft contrast backing gradient without boxed borders
    ctx.shadowColor = "rgba(235, 238, 240, 0.72)";
    ctx.shadowBlur = 14;

    ctx.font = '500 13px "JetBrains Mono", monospace';
    ctx.fillStyle = PALETTE.CALLOUT_ACCENT;
    ctx.fillText(kicker, x, y);

    ctx.font = '700 42px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = PALETTE.TEXT_DARK;
    ctx.fillText(title, x, y + 22);

    if (subtitle) {
      ctx.font = '500 18px "Plus Jakarta Sans", sans-serif';
      ctx.fillStyle = "#3E4854";
      ctx.fillText(subtitle, x, y + 74);
    }
    ctx.restore();
  }

  function drawCallouts(callouts, camera) {
    if (!callouts || !callouts.length) return;
    ctx.save();
    for (const c of callouts) {
      if (c.alpha <= 0.02) continue;
      const pt = projectWorld(c.world, camera, W, H);
      if (!pt) continue;
      if (pt.x < 40 || pt.x > W - 40 || pt.y < 40 || pt.y > H - 110) continue;

      const dx = c.dx ?? 44;
      const dy = c.dy ?? -28;
      const elbowX = pt.x + dx;
      const elbowY = pt.y + dy;
      const armW = 28 * Math.sign(dx || 1);
      const endX = elbowX + armW;

      ctx.globalAlpha = c.alpha;
      // Anchor dot with crisp halo
      ctx.fillStyle = c.color || PALETTE.CALLOUT_ACCENT;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.85)";
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // 1px architectural drafting leader line
      ctx.strokeStyle = PALETTE.TEXT_DARK;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(pt.x, pt.y);
      ctx.lineTo(elbowX, elbowY);
      ctx.lineTo(endX, elbowY);
      ctx.stroke();

      // Terse technical label (no box background)
      ctx.font = '500 13px "JetBrains Mono", monospace';
      ctx.textAlign = dx >= 0 ? "left" : "right";
      ctx.textBaseline = "middle";
      const tx = endX + (dx >= 0 ? 7 : -7);

      ctx.shadowColor = "rgba(244, 246, 248, 0.96)";
      ctx.shadowBlur = 5;
      ctx.lineWidth = 2.4;
      ctx.lineJoin = "round";
      ctx.miterLimit = 2;
      ctx.strokeStyle = "rgba(246, 247, 248, 0.92)";
      ctx.strokeText(c.label, tx, elbowY);
      ctx.shadowBlur = 0;
      ctx.fillStyle = PALETTE.TEXT_DARK;
      ctx.fillText(c.label, tx, elbowY);
    }
    ctx.restore();
  }

  function drawSubtitles(t) {
    const active = vttCues.find((c) => t >= c.start && t <= c.end + 0.12);
    if (!active) return;

    const fadeIn = smoothstep(active.start, active.start + 0.14, t);
    const fadeOut = 1 - smoothstep(active.end - 0.06, active.end + 0.12, t);
    const alpha = clamp(Math.min(fadeIn, fadeOut), 0, 1);
    if (alpha <= 0.01) return;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = '500 24px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";

    const lines = wrapLines(ctx, active.text, 880);
    const lineH = 31;
    const baseY = H - 36;

    ctx.shadowColor = "rgba(15, 19, 24, 0.82)";
    ctx.shadowBlur = 9;
    ctx.shadowOffsetY = 1.5;

    lines.forEach((line, i) => {
      const y = baseY - (lines.length - 1 - i) * lineH;
      ctx.strokeStyle = "rgba(18, 22, 27, 0.72)";
      ctx.lineWidth = 3.5;
      ctx.lineJoin = "round";
      ctx.strokeText(line, W * 0.5, y);
      ctx.fillStyle = PALETTE.TEXT_LIGHT;
      ctx.fillText(line, W * 0.5, y);
    });
    ctx.restore();
  }

  function renderOverlay(t, state, camera) {
    ctx.clearRect(0, 0, W, H);

    // 1. Opening gentle cream wash fade-in (0.0 .. 0.34s)
    if (t < 0.35) {
      const a = 1 - easeOutCubic(t / 0.35);
      ctx.fillStyle = `rgba(235, 230, 221, ${a.toFixed(3)})`;
      ctx.fillRect(0, 0, W, H);
    }

    // 2. Opening Title (0.35s .. 4.35s)
    if (t >= 0.35 && t <= 4.5) {
      const aIn = smoothstep(0.35, 0.85, t);
      const aOut = 1 - smoothstep(3.85, 4.45, t);
      const drift = (1 - easeOutCubic(clamp((t - 0.35) / 0.6, 0, 1))) * 10;
      drawTitleBlock(Math.min(aIn, aOut), {
        kicker: "EDUKASI TEKNIK SIPIL",
        title: "Anatomi Jalan Tol",
        subtitle: "Rekayasa berlapis di balik permukaan aspal",
        x: 72,
        y: 66 + drift,
      });
    }

    // 3. Architectural Drafting Callouts pinned to 3D geometry
    if (state?.callouts) {
      drawCallouts(state.callouts, camera);
    }

    // 4. Closing Title Hold (83.6s .. 90.0s, >= 6s hold) positioned cleanly in open morning sky
    if (t >= 83.6) {
      const aIn = smoothstep(83.6, 84.3, t);
      const drift = (1 - easeOutCubic(clamp((t - 83.6) / 0.7, 0, 1))) * 8;
      drawTitleBlock(aIn, {
        kicker: "INFRASTRUKTUR TERPADU",
        title: "Anatomi Jalan Tol",
        subtitle: "Beban, drainase, keselamatan, dan jembatan layang",
        x: 64,
        y: 42 + drift,
      });
    }

    // 5. Subtitles (unless Asset QA mode hides them)
    if (state?.showSubtitles !== false) {
      drawSubtitles(t);
    }
  }

  return { renderOverlay };
}
