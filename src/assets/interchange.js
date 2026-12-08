import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { CROWN_BASE_Y, DIM, PALETTE } from "../palette.js";
import { STAGE_BOUNDS, createInterchangeCurves, evaluateRoadFrame } from "../layout.js";
import { createGantrySignTexture } from "../textures.js";
import { mulberry32 } from "../prng.js";
import { createBus, createHeroTruck, createSedan } from "./vehicles.js";

/**
 * Generates a swept 3D concrete+asphalt deck ribbon with superelevation banking,
 * safety parapets, and dashed centerline markings along any CatmullRomCurve3.
 */
function buildSweptDeck(
  curve,
  {
    steps = 72,
    width = 6.4,
    thickness = 1.05,
    maxBankRad = 0.11,
    aspMat,
    concMat,
    markMat,
    addEdges = true,
  }
) {
  const group = new THREE.Group();
  const hw = width * 0.5;
  const edgeW = 0.28;
  const edgeH = 0.55;

  // Build swept cross-section boxes or continuous prism mesh for asphalt top + concrete soffit
  const aspPos = [];
  const aspNorm = [];
  const aspUv = [];
  const aspIdx = [];

  const concPos = [];
  const concNorm = [];
  const concIdx = [];

  const frames = [];
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    frames.push(evaluateRoadFrame(curve, u, maxBankRad));
  }

  // Helper to push extruded quad ribbon along cross-section pts
  function pushQuadStrip(posArr, normArr, idxArr, pA0, pA1, pB0, pB1, nVec) {
    const base = posArr.length / 3;
    posArr.push(
      pA0.x, pA0.y, pA0.z,
      pA1.x, pA1.y, pA1.z,
      pB0.x, pB0.y, pB0.z,
      pB1.x, pB1.y, pB1.z
    );
    for (let k = 0; k < 4; k++) normArr.push(nVec.x, nVec.y, nVec.z);
    idxArr.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
  }

  const p0L = new THREE.Vector3();
  const p0R = new THREE.Vector3();
  const p1L = new THREE.Vector3();
  const p1R = new THREE.Vector3();
  const b0L = new THREE.Vector3();
  const b0R = new THREE.Vector3();
  const b1L = new THREE.Vector3();
  const b1R = new THREE.Vector3();

  const totalLen = curve.getLength();

  for (let i = 0; i < steps; i++) {
    const f0 = frames[i];
    const f1 = frames[i + 1];

    // Asphalt top surface points
    p0L.copy(f0.pos).addScaledVector(f0.right, -hw);
    p0R.copy(f0.pos).addScaledVector(f0.right, hw);
    p1L.copy(f1.pos).addScaledVector(f1.right, -hw);
    p1R.copy(f1.pos).addScaledVector(f1.right, hw);

    const base = aspPos.length / 3;
    aspPos.push(
      p0L.x, p0L.y, p0L.z,
      p0R.x, p0R.y, p0R.z,
      p1L.x, p1L.y, p1L.z,
      p1R.x, p1R.y, p1R.z
    );
    for (let k = 0; k < 2; k++) aspNorm.push(f0.normal.x, f0.normal.y, f0.normal.z);
    for (let k = 0; k < 2; k++) aspNorm.push(f1.normal.x, f1.normal.y, f1.normal.z);
    const u0 = (i / steps) * (totalLen / 12);
    const u1 = ((i + 1) / steps) * (totalLen / 12);
    aspUv.push(u0, 0, u0, 1, u1, 0, u1, 1);
    // Flip winding so normal points UPWARD (+normal): (p0L -> p0R) x (p1L -> p0L) = +right x -tan = +up!
    aspIdx.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);

    // Concrete structural girder body below asphalt (tapered bottom soffit)
    b0L.copy(f0.pos).addScaledVector(f0.right, -(hw * 0.72)).addScaledVector(f0.normal, -thickness);
    b0R.copy(f0.pos).addScaledVector(f0.right, hw * 0.72).addScaledVector(f0.normal, -thickness);
    b1L.copy(f1.pos).addScaledVector(f1.right, -(hw * 0.72)).addScaledVector(f1.normal, -thickness);
    b1R.copy(f1.pos).addScaledVector(f1.right, hw * 0.72).addScaledVector(f1.normal, -thickness);

    const avgRight = f0.right.clone().add(f1.right).normalize();
    const avgDown = f0.normal.clone().add(f1.normal).normalize().negate();

    // Bottom soffit (outward face -normal)
    pushQuadStrip(concPos, concNorm, concIdx, b0L, b0R, b1L, b1R, avgDown);
    // Left angled web (outward face -right)
    pushQuadStrip(concPos, concNorm, concIdx, p0L, b0L, p1L, b1L, avgRight.clone().negate());
    // Right angled web (outward face +right)
    pushQuadStrip(concPos, concNorm, concIdx, b0R, p0R, b1R, p1R, avgRight);

    // Raised parapet walls along deck edges
    if (addEdges) {
      for (const side of [-1, 1]) {
        const zIn = side * (hw - edgeW);
        const zOut = side * hw;
        const t0I = f0.pos.clone().addScaledVector(f0.right, zIn).addScaledVector(f0.normal, edgeH);
        const t0O = f0.pos.clone().addScaledVector(f0.right, zOut).addScaledVector(f0.normal, edgeH);
        const t1I = f1.pos.clone().addScaledVector(f1.right, zIn).addScaledVector(f1.normal, edgeH);
        const t1O = f1.pos.clone().addScaledVector(f1.right, zOut).addScaledVector(f1.normal, edgeH);

        const b0I = f0.pos.clone().addScaledVector(f0.right, zIn);
        const b0O = f0.pos.clone().addScaledVector(f0.right, zOut);
        const b1I = f1.pos.clone().addScaledVector(f1.right, zIn);
        const b1O = f1.pos.clone().addScaledVector(f1.right, zOut);

        if (side > 0) {
          pushQuadStrip(concPos, concNorm, concIdx, t0I, t0O, t1I, t1O, f0.normal);
          pushQuadStrip(concPos, concNorm, concIdx, t0I, b0I, t1I, b1I, avgRight.clone().negate());
          pushQuadStrip(concPos, concNorm, concIdx, b0O, t0O, b1O, t1O, avgRight);
        } else {
          pushQuadStrip(concPos, concNorm, concIdx, t0O, t0I, t1O, t1I, f0.normal);
          pushQuadStrip(concPos, concNorm, concIdx, b0I, t0I, b1I, t1I, avgRight);
          pushQuadStrip(concPos, concNorm, concIdx, t0O, b0O, t1O, b1O, avgRight.clone().negate());
        }
      }
    }
  }

  const aspGeo = new THREE.BufferGeometry();
  aspGeo.setAttribute("position", new THREE.Float32BufferAttribute(aspPos, 3));
  aspGeo.setAttribute("normal", new THREE.Float32BufferAttribute(aspNorm, 3));
  aspGeo.setAttribute("uv", new THREE.Float32BufferAttribute(aspUv, 2));
  aspGeo.setIndex(aspIdx);
  const aspMesh = new THREE.Mesh(aspGeo, aspMat);
  aspMesh.receiveShadow = true;
  aspMesh.castShadow = true;
  group.add(aspMesh);

  const concGeo = new THREE.BufferGeometry();
  concGeo.setAttribute("position", new THREE.Float32BufferAttribute(concPos, 3));
  concGeo.setAttribute("normal", new THREE.Float32BufferAttribute(concNorm, 3));
  concGeo.setIndex(concIdx);
  concGeo.computeVertexNormals();
  const concMesh = new THREE.Mesh(concGeo, concMat);
  concMesh.castShadow = true;
  concMesh.receiveShadow = true;
  group.add(concMesh);

  // Dashed lane edge / center stripes elevated +0.02m along deck normal
  const markCount = Math.floor(steps / 3);
  const markGeo = new THREE.BoxGeometry(1.4, 0.015, 0.14);
  const markInst = new THREE.InstancedMesh(markGeo, markMat, markCount);
  const _d = new THREE.Object3D();
  for (let i = 0; i < markCount; i++) {
    const f = frames[Math.min(steps - 1, i * 3 + 1)];
    _d.position.copy(f.pos).addScaledVector(f.normal, 0.022);
    _d.quaternion.copy(f.quat);
    _d.updateMatrix();
    markInst.setMatrixAt(i, _d.matrix);
  }
  markInst.instanceMatrix.needsUpdate = true;
  group.add(markInst);

  return { group, frames, totalLen };
}

/**
 * Indonesian Highway Steel Truss Gantry Portal with Green & Blue Signboards.
 */
function createGantryPortal(textures, { spanW = 14.5, clearH = 6.2, bg = "#1E6B45", lines, badge } = {}) {
  const g = new THREE.Group();
  const steelMat = new THREE.MeshStandardMaterial({
    color: PALETTE.STEEL_GALV,
    map: textures.steelMap,
    roughness: 0.34,
    metalness: 0.82,
  });

  // Twin vertical truss columns
  for (const sz of [-spanW * 0.5, spanW * 0.5]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, clearH + 1.2, 10), steelMat);
    leg.position.set(0, (clearH + 1.2) * 0.5, sz);
    leg.castShadow = true;
    g.add(leg);
  }

  // Overhead horizontal truss chords
  for (const hy of [clearH + 0.15, clearH + 1.05]) {
    const chord = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, spanW + 0.6), steelMat);
    chord.position.set(0, hy, 0);
    chord.castShadow = true;
    g.add(chord);
  }
  // Vertical struts
  for (let z = -spanW * 0.45; z <= spanW * 0.451; z += 1.6) {
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.9, 0.1), steelMat);
    strut.position.set(0, clearH + 0.6, z);
    g.add(strut);
  }

  // Signboard panel facing oncoming traffic (-X) and opposite (+X)
  const signTex = createGantrySignTexture({ bg, lines, badge });
  const signMat = new THREE.MeshStandardMaterial({
    map: signTex,
    roughness: 0.42,
    metalness: 0.08,
  });
  const backMat = new THREE.MeshStandardMaterial({ color: 0x9aa2aa, roughness: 0.5, metalness: 0.5 });

  const signW = 5.4;
  const signH = 2.02;
  const board = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, signH, signW),
    [signMat, signMat, backMat, backMat, backMat, backMat]
  );
  board.position.set(-0.22, clearH + 0.6, 0);
  board.castShadow = true;
  g.add(board);

  return g;
}

/**
 * Builds Stage C: 3-Level Superelevated Interchange (Signature Shot S7 & S8).
 */
export function createInterchangeStage(textures) {
  const root = new THREE.Group();
  const cx = STAGE_BOUNDS.INTERCHANGE_CX; // 86.0
  const curves = createInterchangeCurves();

  // 1. Grand Travertine Plinth (72m x 74m) + landscaped green islands
  const plinthMat = new THREE.MeshStandardMaterial({
    color: PALETTE.PLINTH_TRAVERTINE,
    map: textures.travertineMap,
    bumpMap: textures.travertineBump,
    bumpScale: 0.012,
    roughness: 0.68,
  });
  const plinth = new THREE.Mesh(
    new RoundedBoxGeometry(72.0, DIM.PLINTH_HEIGHT, 74.0, 2, 0.1),
    plinthMat
  );
  plinth.position.set(cx, -DIM.PLINTH_HEIGHT * 0.5, 0);
  plinth.receiveShadow = true;
  root.add(plinth);

  // Subtle green architectural lawn base over plinth perimeter
  const lawnMat = new THREE.MeshStandardMaterial({ color: PALETTE.GRASS_MAT, roughness: 0.92 });
  const lawn = new THREE.Mesh(new RoundedBoxGeometry(68.5, 0.22, 70.5, 2, 0.05), lawnMat);
  lawn.position.set(cx, 0.11, 0);
  lawn.receiveShadow = true;
  root.add(lawn);

  // Sub-road bed under Level 1 expressway so Level 1 rests solidly on embankment
  const concMat = new THREE.MeshStandardMaterial({
    color: PALETTE.CONCRETE_LIGHT,
    map: textures.concreteMap,
    bumpMap: textures.concreteBump,
    bumpScale: 0.014,
    roughness: 0.84,
  });
  const aspMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.asphaltMap,
    roughnessMap: textures.asphaltRough,
    bumpMap: textures.asphaltBump,
    bumpScale: 0.012,
    roughness: 0.84,
  });
  const markMat = new THREE.MeshStandardMaterial({
    color: PALETTE.MARK_WHITE,
    roughness: 0.7,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });

  // Embankment earth/concrete plinth under Level 1 east-west corridor
  const emb = new THREE.Mesh(new RoundedBoxGeometry(68.5, CROWN_BASE_Y - 0.12, 15.2, 2, 0.05), concMat);
  emb.position.set(cx, (CROWN_BASE_Y - 0.12) * 0.5, 0);
  emb.receiveShadow = true;
  emb.castShadow = true;
  root.add(emb);

  // 2. Build all 3-level highway & spiral flyover decks
  const d1E = buildSweptDeck(curves.lvl1East, {
    steps: 36, width: 6.2, thickness: 0.45, maxBankRad: 0, aspMat, concMat, markMat, addEdges: false,
  });
  const d1W = buildSweptDeck(curves.lvl1West, {
    steps: 36, width: 6.2, thickness: 0.45, maxBankRad: 0, aspMat, concMat, markMat, addEdges: false,
  });
  const d2N = buildSweptDeck(curves.lvl2North, {
    steps: 56, width: 5.2, thickness: 1.05, maxBankRad: 0, aspMat, concMat, markMat, addEdges: true,
  });
  const d2S = buildSweptDeck(curves.lvl2South, {
    steps: 56, width: 5.2, thickness: 1.05, maxBankRad: 0, aspMat, concMat, markMat, addEdges: true,
  });
  const d3A = buildSweptDeck(curves.lvl3FlyoverA, {
    steps: 80, width: 5.8, thickness: 1.15, maxBankRad: 0.125, aspMat, concMat, markMat, addEdges: true,
  });
  const dSlipNE = buildSweptDeck(curves.slipNE, {
    steps: 36, width: 5.0, thickness: 0.55, maxBankRad: 0.08, aspMat, concMat, markMat, addEdges: true,
  });
  const dSlipSE = buildSweptDeck(curves.slipSE, {
    steps: 36, width: 5.0, thickness: 0.55, maxBankRad: 0.08, aspMat, concMat, markMat, addEdges: true,
  });

  root.add(d1E.group, d1W.group, d2N.group, d2S.group, d3A.group, dSlipNE.group, dSlipSE.group);

  // 3. Support Piers placed strictly outside lower-deck clearances so zero pier ever pierces a lower road!
  const pierCapMat = concMat;
  function addSafePiers(curve, uSamples, deckThickness = 1.1) {
    for (const u of uSamples) {
      const p = curve.getPointAt(u);
      if (p.y < 3.4) continue;
      // Verify clearance from Level 1 (|z| < 7.8) and Level 2 (|x - cx| < 6.8)
      const hitsL1 = Math.abs(p.z) < 7.8;
      const hitsL2 = Math.abs(p.x - cx) < 6.8;
      if (hitsL1 || hitsL2) continue;

      const h = p.y - deckThickness - 0.16;
      if (h < 1.2) continue;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.78, h, 10), pierCapMat);
      col.position.set(p.x, h * 0.5, p.z);
      col.castShadow = true;
      col.receiveShadow = true;
      root.add(col);

      const cap = new THREE.Mesh(new RoundedBoxGeometry(2.4, 0.55, 2.4, 2, 0.05), pierCapMat);
      cap.position.set(p.x, h - 0.15, p.z);
      cap.castShadow = true;
      root.add(cap);
    }
  }
  addSafePiers(curves.lvl2North, [0.24, 0.36, 0.64, 0.76], 1.05);
  addSafePiers(curves.lvl2South, [0.24, 0.36, 0.64, 0.76], 1.05);
  addSafePiers(curves.lvl3FlyoverA, [0.22, 0.42, 0.58, 0.80], 1.15);

  // 4. Indonesian Highway Gantry Portals over Level 1 approach & Level 2
  const gantry1 = createGantryPortal(textures, {
    spanW: 14.2,
    clearH: 5.2,
    bg: "#1E6B45",
    badge: "TOL JAPEK",
    lines: ["CIKAMPEK  ↑", "BANDUNG  ↗"],
  });
  gantry1.position.set(cx - 21.0, CROWN_BASE_Y, 0);
  root.add(gantry1);

  const gantry2 = createGantryPortal(textures, {
    spanW: 12.2,
    clearH: 5.0,
    bg: "#1D4E89",
    badge: "SIMPANG SUSUN",
    lines: ["JAKARTA  ↑", "BOGOR  ↘"],
  });
  gantry2.rotation.y = Math.PI / 2;
  gantry2.position.set(cx, 3.3, 25.0);
  root.add(gantry2);

  // 5. Instanced Scale-Model Trees on Interchange Islands
  const treeCoords = [];
  const tRng = mulberry32(8217);
  for (let i = 0; i < 42; i++) {
    const tx = cx + (tRng() - 0.5) * 60;
    const tz = (tRng() - 0.5) * 62;
    // Exclude all highway footprints
    if (Math.abs(tz) < 9.5) continue;
    if (Math.abs(tx - cx) < 8.5) continue;
    const rad = Math.hypot(tx - cx, tz);
    if (rad > 14 && rad < 28) continue; // keep clear of spiral ramp loop
    treeCoords.push({ x: tx, z: tz, s: 0.78 + tRng() * 0.55, phase: tRng() * Math.PI * 2 });
  }

  const trunkGeo = new THREE.CylinderGeometry(0.12, 0.18, 1.25, 7);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b5342, roughness: 0.92 });
  const crownGeo = new THREE.IcosahedronGeometry(1.15, 1);
  const crownMat = new THREE.MeshStandardMaterial({ color: PALETTE.FOLIAGE_A, roughness: 0.88 });

  const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCoords.length);
  const crownInst = new THREE.InstancedMesh(crownGeo, crownMat, treeCoords.length);
  crownInst.castShadow = true;
  crownInst.receiveShadow = true;
  const _d = new THREE.Object3D();
  treeCoords.forEach((tr, idx) => {
    _d.position.set(tr.x, 0.75 * tr.s, tr.z);
    _d.rotation.set(0, tr.phase, 0);
    _d.scale.setScalar(tr.s);
    _d.updateMatrix();
    trunkInst.setMatrixAt(idx, _d.matrix);

    _d.position.set(tr.x, 1.85 * tr.s, tr.z);
    _d.scale.set(tr.s, tr.s * 1.15, tr.s);
    _d.updateMatrix();
    crownInst.setMatrixAt(idx, _d.matrix);
  });
  trunkInst.instanceMatrix.needsUpdate = true;
  crownInst.instanceMatrix.needsUpdate = true;
  root.add(trunkInst, crownInst);

  // 6. Multi-Level Interchange Fleet (14 continuous vehicles with IDENTICAL speed per curve so none collide!)
  const fleet = [
    { curve: curves.lvl3FlyoverA, mesh: createHeroTruck(textures), speed: 0.048, u0: 0.14, bank: 0.125 },
    { curve: curves.lvl3FlyoverA, mesh: createSedan(PALETTE.CAR_SILVER), speed: 0.048, u0: 0.48, bank: 0.125 },
    { curve: curves.lvl3FlyoverA, mesh: createBus(), speed: 0.048, u0: 0.80, bank: 0.125 },

    { curve: curves.slipNE, mesh: createSedan(PALETTE.CAR_BLUE), speed: 0.075, u0: 0.22, bank: 0.08 },
    { curve: curves.slipNE, mesh: createBus(), speed: 0.075, u0: 0.72, bank: 0.08 },
    { curve: curves.slipSE, mesh: createSedan(PALETTE.CAR_SLATE), speed: 0.075, u0: 0.28, bank: 0.08 },
    { curve: curves.slipSE, mesh: createHeroTruck(textures), speed: 0.075, u0: 0.78, bank: 0.08 },

    { curve: curves.lvl2North, mesh: createSedan(PALETTE.CAR_SILVER), speed: 0.072, u0: 0.15, bank: 0 },
    { curve: curves.lvl2North, mesh: createHeroTruck(textures), speed: 0.072, u0: 0.62, bank: 0 },
    { curve: curves.lvl2South, mesh: createBus(), speed: 0.072, u0: 0.24, bank: 0 },
    { curve: curves.lvl2South, mesh: createSedan(PALETTE.CAR_BLUE), speed: 0.072, u0: 0.72, bank: 0 },

    { curve: curves.lvl1East, mesh: createSedan(PALETTE.CAR_SLATE), speed: 0.080, u0: 0.18, bank: 0 },
    { curve: curves.lvl1East, mesh: createHeroTruck(textures), speed: 0.080, u0: 0.65, bank: 0 },
    { curve: curves.lvl1West, mesh: createBus(), speed: 0.080, u0: 0.25, bank: 0 },
  ];
  for (const f of fleet) {
    f.len = f.curve.getLength();
    root.add(f.mesh.root);
  }

  function update(t) {
    // Wind sway on interchange trees
    treeCoords.forEach((tr, idx) => {
      const sway = Math.sin(t * 1.4 + tr.phase) * 0.04;
      _d.position.set(tr.x, 1.85 * tr.s, tr.z);
      _d.rotation.set(sway, tr.phase, sway * 0.7);
      _d.scale.set(tr.s, tr.s * 1.15, tr.s);
      _d.updateMatrix();
      crownInst.setMatrixAt(idx, _d.matrix);
    });
    crownInst.instanceMatrix.needsUpdate = true;

    // Continuous multi-level traffic locked to banked frames + wheel travel distance
    for (const f of fleet) {
      const totalU = f.u0 + t * f.speed;
      const u = totalU % 1;
      const fr = evaluateRoadFrame(f.curve, u, f.bank);
      f.mesh.root.position.copy(fr.pos);
      f.mesh.root.quaternion.copy(fr.quat);
      f.mesh.update({ dist: totalU * f.len });
    }
  }

  return { root, gantry1, update };
}
