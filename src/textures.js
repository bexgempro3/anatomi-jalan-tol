import * as THREE from "three";
import { mulberry32 } from "./prng.js";

function makeCanvas(w, h) {
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  return { cv, ctx: cv.getContext("2d") };
}

function finalizeTex(cv, { srgb = true, repeatX = 1, repeatY = 1 } = {}) {
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures() {
  const rng = mulberry32(4091);

  // 1. Open-graded highway asphalt (map + roughnessMap + bumpMap)
  const aspMap = makeCanvas(512, 512);
  const aspRough = makeCanvas(512, 512);
  const aspBump = makeCanvas(512, 512);
  {
    const { ctx } = aspMap;
    const { ctx: rctx } = aspRough;
    const { ctx: bctx } = aspBump;

    ctx.fillStyle = "#2f3339";
    ctx.fillRect(0, 0, 512, 512);
    rctx.fillStyle = "rgb(218,218,218)";
    rctx.fillRect(0, 0, 512, 512);
    bctx.fillStyle = "rgb(128,128,128)";
    bctx.fillRect(0, 0, 512, 512);

    // Subtle longitudinal tire-polish tracks along X
    for (let y = 0; y < 512; y += 64) {
      const g = ctx.createLinearGradient(0, y, 0, y + 64);
      g.addColorStop(0, "rgba(255,255,255,0)");
      g.addColorStop(0.5, "rgba(22,25,29,0.16)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, y, 512, 64);

      const rg = rctx.createLinearGradient(0, y, 0, y + 64);
      rg.addColorStop(0, "rgba(180,180,180,0)");
      rg.addColorStop(0.5, "rgba(175,175,175,0.28)");
      rg.addColorStop(1, "rgba(180,180,180,0)");
      rctx.fillStyle = rg;
      rctx.fillRect(0, y, 512, 64);
    }

    // Fine aggregate mineral grain
    for (let i = 0; i < 24000; i++) {
      const x = rng() * 512;
      const y = rng() * 512;
      const s = 1 + rng() * 2.1;
      const v = Math.floor(34 + rng() * 52);
      ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
      ctx.fillRect(x, y, s, s);

      const rv = Math.floor(185 + rng() * 65);
      rctx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rctx.fillRect(x, y, s, s);

      const bv = Math.floor(85 + rng() * 115);
      bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bctx.fillRect(x, y, s, s);
    }
  }

  // 2. Cast structural concrete (formwork joints, tie holes, mineral pores)
  const concMap = makeCanvas(512, 512);
  const concRough = makeCanvas(512, 512);
  const concBump = makeCanvas(512, 512);
  {
    const { ctx } = concMap;
    const { ctx: rctx } = concRough;
    const { ctx: bctx } = concBump;

    ctx.fillStyle = "#b9b5ac";
    ctx.fillRect(0, 0, 512, 512);
    rctx.fillStyle = "rgb(225,225,225)";
    rctx.fillRect(0, 0, 512, 512);
    bctx.fillStyle = "rgb(130,130,130)";
    bctx.fillRect(0, 0, 512, 512);

    // Subtle tonal blotches
    for (let i = 0; i < 220; i++) {
      const x = rng() * 512;
      const y = rng() * 512;
      const r = 12 + rng() * 44;
      const shade = rng() > 0.5 ? "rgba(255,252,245,0.035)" : "rgba(70,66,58,0.04)";
      ctx.fillStyle = shade;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Formwork panel seams
    ctx.strokeStyle = "rgba(88,83,75,0.22)";
    ctx.lineWidth = 1.5;
    bctx.strokeStyle = "rgb(92,92,92)";
    bctx.lineWidth = 2;
    for (let p = 128; p < 512; p += 128) {
      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(512, p);
      ctx.moveTo(p, 0);
      ctx.lineTo(p, 512);
      ctx.stroke();

      bctx.beginPath();
      bctx.moveTo(0, p);
      bctx.lineTo(512, p);
      bctx.moveTo(p, 0);
      bctx.lineTo(p, 512);
      bctx.stroke();
    }

    // Form-tie dimples & micro-pits
    for (let y = 64; y < 512; y += 128) {
      for (let x = 64; x < 512; x += 128) {
        ctx.fillStyle = "rgba(75,70,62,0.28)";
        ctx.beginPath();
        ctx.arc(x, y, 3.2, 0, Math.PI * 2);
        ctx.fill();
        bctx.fillStyle = "rgb(70,70,70)";
        bctx.beginPath();
        bctx.arc(x, y, 3.4, 0, Math.PI * 2);
        bctx.fill();
      }
    }

    for (let i = 0; i < 9000; i++) {
      const x = rng() * 512;
      const y = rng() * 512;
      const v = Math.floor(165 + rng() * 36);
      ctx.fillStyle = `rgba(${v},${v - 4},${v - 10},0.35)`;
      ctx.fillRect(x, y, 1.5, 1.5);
    }
  }

  // 3. Stratified compacted subgrade soil
  const soilMap = makeCanvas(512, 512);
  const soilBump = makeCanvas(512, 512);
  {
    const { ctx } = soilMap;
    const { ctx: bctx } = soilBump;
    ctx.fillStyle = "#8a6247";
    ctx.fillRect(0, 0, 512, 512);
    bctx.fillStyle = "rgb(128,128,128)";
    bctx.fillRect(0, 0, 512, 512);

    // Sedimentary horizontal bands
    for (let y = 0; y < 512; y += 10) {
      const h = 6 + rng() * 12;
      const tone = rng() > 0.5 ? "rgba(66,42,26,0.18)" : "rgba(170,130,96,0.14)";
      ctx.fillStyle = tone;
      ctx.fillRect(0, y, 512, h);
    }
    for (let i = 0; i < 12000; i++) {
      const x = rng() * 512;
      const y = rng() * 512;
      const s = 1 + rng() * 3.2;
      const r = Math.floor(95 + rng() * 68);
      const g = Math.floor(r * 0.72);
      const b = Math.floor(r * 0.52);
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(x, y, s, s * 0.75);

      const bv = Math.floor(70 + rng() * 130);
      bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bctx.fillRect(x, y, s, s * 0.75);
    }
  }

  // 4. Crushed aggregate sub-base
  const aggMap = makeCanvas(512, 512);
  const aggBump = makeCanvas(512, 512);
  {
    const { ctx } = aggMap;
    const { ctx: bctx } = aggBump;
    ctx.fillStyle = "#7a746a";
    ctx.fillRect(0, 0, 512, 512);
    bctx.fillStyle = "rgb(85,85,85)";
    bctx.fillRect(0, 0, 512, 512);

    for (let i = 0; i < 3600; i++) {
      const cx = rng() * 512;
      const cy = rng() * 512;
      const rad = 3 + rng() * 7.5;
      const sides = 5 + Math.floor(rng() * 3);
      const v = Math.floor(110 + rng() * 75);
      const bv = Math.floor(125 + rng() * 120);

      ctx.beginPath();
      bctx.beginPath();
      for (let k = 0; k < sides; k++) {
        const a = (k / sides) * Math.PI * 2 + rng() * 0.4;
        const rr = rad * (0.65 + rng() * 0.45);
        const px = cx + Math.cos(a) * rr;
        const py = cy + Math.sin(a) * rr;
        if (k === 0) {
          ctx.moveTo(px, py);
          bctx.moveTo(px, py);
        } else {
          ctx.lineTo(px, py);
          bctx.lineTo(px, py);
        }
      }
      ctx.closePath();
      bctx.closePath();
      ctx.fillStyle = `rgb(${v},${v - 4},${v - 10})`;
      ctx.fill();
      ctx.strokeStyle = "rgba(45,42,38,0.45)";
      ctx.lineWidth = 1;
      ctx.stroke();

      bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bctx.fill();
    }
  }

  // 5. Honed Travertine stone plinth
  const travMap = makeCanvas(512, 512);
  const travBump = makeCanvas(512, 512);
  {
    const { ctx } = travMap;
    const { ctx: bctx } = travBump;
    ctx.fillStyle = "#ded8ce";
    ctx.fillRect(0, 0, 512, 512);
    bctx.fillStyle = "rgb(132,132,132)";
    bctx.fillRect(0, 0, 512, 512);

    for (let y = 0; y < 512; y += 6) {
      const w = 1 + rng() * 4;
      ctx.fillStyle = rng() > 0.5 ? "rgba(252,248,242,0.18)" : "rgba(182,172,156,0.16)";
      ctx.fillRect(0, y, 512, w);
    }
    for (let i = 0; i < 650; i++) {
      const x = rng() * 512;
      const y = rng() * 512;
      const w = 4 + rng() * 22;
      ctx.fillStyle = "rgba(164,154,138,0.22)";
      ctx.fillRect(x, y, w, 1.4);
      bctx.fillStyle = "rgb(104,104,104)";
      bctx.fillRect(x, y, w, 1.4);
    }
  }

  // 6. Galvanized steel brushed grain
  const steelMap = makeCanvas(256, 256);
  const steelRough = makeCanvas(256, 256);
  {
    const { ctx } = steelMap;
    const { ctx: rctx } = steelRough;
    ctx.fillStyle = "#aeb6be";
    ctx.fillRect(0, 0, 256, 256);
    rctx.fillStyle = "rgb(92,92,92)";
    rctx.fillRect(0, 0, 256, 256);

    for (let i = 0; i < 1800; i++) {
      const x = rng() * 256;
      const y = rng() * 256;
      const w = 8 + rng() * 28;
      const v = Math.floor(155 + rng() * 45);
      ctx.fillStyle = `rgba(${v},${v + 4},${v + 8},0.25)`;
      ctx.fillRect(x, y, w, 1.2);
      const rv = Math.floor(68 + rng() * 55);
      rctx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rctx.fillRect(x, y, w, 1.2);
    }
  }

  return {
    asphaltMap: finalizeTex(aspMap.cv, { srgb: true, repeatX: 4, repeatY: 2 }),
    asphaltRough: finalizeTex(aspRough.cv, { srgb: false, repeatX: 4, repeatY: 2 }),
    asphaltBump: finalizeTex(aspBump.cv, { srgb: false, repeatX: 4, repeatY: 2 }),

    concreteMap: finalizeTex(concMap.cv, { srgb: true, repeatX: 2, repeatY: 1 }),
    concreteRough: finalizeTex(concRough.cv, { srgb: false, repeatX: 2, repeatY: 1 }),
    concreteBump: finalizeTex(concBump.cv, { srgb: false, repeatX: 2, repeatY: 1 }),

    soilMap: finalizeTex(soilMap.cv, { srgb: true, repeatX: 3, repeatY: 1 }),
    soilBump: finalizeTex(soilBump.cv, { srgb: false, repeatX: 3, repeatY: 1 }),

    aggMap: finalizeTex(aggMap.cv, { srgb: true, repeatX: 4, repeatY: 1 }),
    aggBump: finalizeTex(aggBump.cv, { srgb: false, repeatX: 4, repeatY: 1 }),

    travertineMap: finalizeTex(travMap.cv, { srgb: true, repeatX: 3, repeatY: 3 }),
    travertineBump: finalizeTex(travBump.cv, { srgb: false, repeatX: 3, repeatY: 3 }),

    steelMap: finalizeTex(steelMap.cv, { srgb: true, repeatX: 3, repeatY: 1 }),
    steelRough: finalizeTex(steelRough.cv, { srgb: false, repeatX: 3, repeatY: 1 }),
  };
}

/**
 * Indonesian toll-road overhead gantry sign texture (green / blue background, white border & crisp typography).
 */
export function createGantrySignTexture({
  bg = "#1E6B45",
  lines = ["BANDUNG  ↑", "CIKAMPEK  ↗"],
  badge = "TOL JAPEK",
} = {}) {
  const { cv, ctx } = makeCanvas(1024, 384);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 384);

  // Outer white reflective border
  ctx.strokeStyle = "#F4F2EC";
  ctx.lineWidth = 14;
  ctx.strokeRect(18, 18, 988, 348);

  // Top badge strip
  ctx.fillStyle = "#F4F2EC";
  ctx.fillRect(46, 42, 230, 54);
  ctx.fillStyle = "#1E242B";
  ctx.font = '700 32px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(badge, 161, 70);

  // Main route lines
  ctx.fillStyle = "#F7F5F0";
  ctx.textAlign = "left";
  ctx.font = '700 66px "Plus Jakarta Sans", sans-serif';
  lines.forEach((line, idx) => {
    ctx.fillText(line, 48, 168 + idx * 102);
  });

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}
