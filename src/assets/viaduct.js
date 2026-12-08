import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { DIM, PALETTE } from "../palette.js";

/**
 * Builds hollow trapezoidal box-girder geometry extruded along X,
 * with option to omit the front web/wing half for an architectural cutaway view of internal tendons.
 */
function createBoxGirderSegmentGeo(length, { cutawayFront = false } = {}) {
  const shape = new THREE.Shape();
  // Cross-section in (z, y) relative to girder bottom y = 0, top deck y = 2.00
  // Outer profile: wide cantilevered deck top (-5.3 .. +5.3), sloped webs to soffit (-2.6 .. +2.6)
  if (!cutawayFront) {
    shape.moveTo(-2.6, 0.0);
    shape.lineTo(2.6, 0.0);
    shape.lineTo(3.25, 1.58);
    shape.lineTo(5.3, 1.72);
    shape.lineTo(5.3, 2.0);
    shape.lineTo(-5.3, 2.0);
    shape.lineTo(-5.3, 1.72);
    shape.lineTo(-3.25, 1.58);
    shape.closePath();

    const hole = new THREE.Path();
    hole.moveTo(-2.05, 0.28);
    hole.lineTo(2.05, 0.28);
    hole.lineTo(2.65, 1.66);
    hole.lineTo(-2.65, 1.66);
    hole.closePath();
    shape.holes.push(hole);
  } else {
    // Cutaway half-shell: rear web + rear cantilever + bottom soffit, leaving +Z side (sx < -0.6) wide open!
    // Note: rotateY(+PI/2) maps shape X -> world -Z, so sx > 0 is BACK (-Z) and sx < 0 is FRONT (+Z).
    shape.moveTo(-2.6, 0.0);
    shape.lineTo(2.6, 0.0);
    shape.lineTo(3.25, 1.58);
    shape.lineTo(5.3, 1.72);
    shape.lineTo(5.3, 2.0);
    shape.lineTo(-0.8, 2.0);
    shape.lineTo(-0.8, 1.66);
    shape.lineTo(2.65, 1.66);
    shape.lineTo(2.05, 0.28);
    shape.lineTo(-2.6, 0.28);
    shape.closePath();
  }

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: length,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.015,
    bevelSegments: 2,
  });
  geo.rotateY(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds Stage B: Elevated Box-Girder Viaduct spanning over a city street,
 * octagonal piers + hammerhead pier caps + elastomer bearings, precast hollow segments,
 * internal parabolic prestress tendons, and macro finger expansion joint at x = 32.
 */
export function createViaductStage(textures) {
  const root = new THREE.Group();
  const xMin = 11.5;
  const xMax = 52.5;
  const cx = (xMin + xMax) * 0.5; // 32.0
  const deckBottomY = 7.25;
  const deckTopY = 9.25; // girder height = 2.0m

  // 1. Travertine Plinth + Underpass City Street (x: 10..54, z: -14..+14)
  const plinthMat = new THREE.MeshStandardMaterial({
    color: PALETTE.PLINTH_TRAVERTINE,
    map: textures.travertineMap,
    bumpMap: textures.travertineBump,
    bumpScale: 0.012,
    roughness: 0.68,
  });
  const plinth = new THREE.Mesh(
    new RoundedBoxGeometry(44.0, DIM.PLINTH_HEIGHT, 28.0, 2, 0.08),
    plinthMat
  );
  plinth.position.set(cx, -DIM.PLINTH_HEIGHT * 0.5, 0);
  plinth.receiveShadow = true;
  root.add(plinth);

  // Underpass city avenue crossing along Z under the viaduct (x = 24..40)
  const cityStreetMat = new THREE.MeshStandardMaterial({
    color: 0x383d44,
    map: textures.asphaltMap,
    roughness: 0.85,
  });
  const cityStreet = new THREE.Mesh(new THREE.BoxGeometry(14.0, 0.12, 27.6), cityStreetMat);
  cityStreet.position.set(cx, 0.06, 0);
  cityStreet.receiveShadow = true;
  root.add(cityStreet);

  // Subtle sidewalks flanking the underpass avenue
  const walkMat = new THREE.MeshStandardMaterial({ color: PALETTE.CONCRETE_LIGHT, roughness: 0.85 });
  for (const sx of [23.6, 40.4]) {
    const walk = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.22, 27.6), walkMat);
    walk.position.set(sx, 0.11, 0);
    walk.receiveShadow = true;
    root.add(walk);
  }
  // Crosswalk zebra stripes on underpass road
  const zebraMat = new THREE.MeshStandardMaterial({
    color: PALETTE.MARK_WHITE,
    roughness: 0.72,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  for (let x = 26.5; x <= 37.5; x += 1.6) {
    const z1 = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.012, 2.2), zebraMat);
    z1.position.set(x, 0.128, 7.5);
    root.add(z1);
  }

  // 2. Sculpted Concrete Piers (x = 19.5 and x = 44.5)
  const concMat = new THREE.MeshStandardMaterial({
    color: PALETTE.CONCRETE_LIGHT,
    map: textures.concreteMap,
    roughnessMap: textures.concreteRough,
    bumpMap: textures.concreteBump,
    bumpScale: 0.015,
    roughness: 0.84,
  });
  const elastomerMat = new THREE.MeshStandardMaterial({
    color: PALETTE.ELASTOMER,
    roughness: 0.9,
    metalness: 0.05,
  });

  const bearingPads = [];
  const pierXs = [19.5, 44.5];

  // Hammerhead cap shape in (z, y) extruded along X
  const capShape = new THREE.Shape();
  capShape.moveTo(-2.75, 0.0);
  capShape.lineTo(2.75, 0.0);
  capShape.lineTo(3.45, 0.75);
  capShape.lineTo(3.45, 1.32);
  capShape.lineTo(-3.45, 1.32);
  capShape.lineTo(-3.45, 0.75);
  capShape.closePath();
  const capGeo = new THREE.ExtrudeGeometry(capShape, {
    depth: 2.1,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.03,
    bevelSegments: 2,
  });
  capGeo.rotateY(Math.PI / 2);
  capGeo.translate(-1.05, 0, 0);

  const colGeo = new THREE.CylinderGeometry(0.68, 0.78, 5.25, 8);
  colGeo.rotateY(Math.PI / 8);

  for (const px of pierXs) {
    const pier = new THREE.Group();
    pier.position.set(px, 0, 0);

    // Pile cap footing anchored into plinth
    const footing = new THREE.Mesh(new RoundedBoxGeometry(3.2, 0.5, 7.6, 2, 0.05), concMat);
    footing.position.set(0, 0.25, 0);
    footing.castShadow = true;
    footing.receiveShadow = true;
    pier.add(footing);

    // Twin octagonal columns
    for (const cz of [-1.85, 1.85]) {
      const col = new THREE.Mesh(colGeo, concMat);
      col.position.set(0, 0.5 + 2.625, cz);
      col.castShadow = true;
      col.receiveShadow = true;
      pier.add(col);
    }

    // Hammerhead pier cap (y = 5.75 .. 7.07)
    const cap = new THREE.Mesh(capGeo, concMat);
    cap.position.set(0, 5.75, 0);
    cap.castShadow = true;
    cap.receiveShadow = true;
    pier.add(cap);

    // 4 Elastomeric bearing pads (y = 7.07 .. 7.25)
    for (const bz of [-2.1, 2.1]) {
      const pad = new THREE.Mesh(new RoundedBoxGeometry(1.15, 0.18, 0.85, 2, 0.02), elastomerMat);
      pad.position.set(0, 7.16, bz);
      pier.add(pad);
      bearingPads.push(pad);
    }

    root.add(pier);
  }

  // 3. Left & Right Box Girder Decks meeting at Expansion Joint (x = 32.0)
  const leftDeck = new THREE.Group();
  const rightDeck = new THREE.Group();
  root.add(leftDeck);
  root.add(rightDeck);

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
  const yellowMat = new THREE.MeshStandardMaterial({
    color: PALETTE.MARK_YELLOW,
    roughness: 0.65,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });

  function addDeckTopDressing(targetGroup, x0, x1, { cutawayFront = false, trimJoint = false } = {}) {
    const l = x1 - x0;
    const midX = (x0 + x1) * 0.5;
    // Asphalt ribbon
    const w = cutawayFront ? 5.6 : 9.4;
    const zOff = cutawayFront ? -2.2 : 0;
    const asp = new THREE.Mesh(new THREE.BoxGeometry(l - 0.03, 0.08, w), aspMat);
    asp.position.set(midX, deckTopY + 0.03, zOff);
    asp.receiveShadow = true;
    targetGroup.add(asp);

    // Parapet barriers (skip front parapet on cutaway segment so inside tendons stay unobstructed)
    const parGeo = new THREE.BoxGeometry(l - 0.02, 0.78, 0.36);
    const backPar = new THREE.Mesh(parGeo, concMat);
    backPar.position.set(midX, deckTopY + 0.39, -5.05);
    backPar.castShadow = true;
    targetGroup.add(backPar);
    if (!cutawayFront) {
      const frontPar = new THREE.Mesh(parGeo, concMat);
      frontPar.position.set(midX, deckTopY + 0.39, 5.05);
      frontPar.castShadow = true;
      targetGroup.add(frontPar);
    }

    // Center double yellow markings (keep cleanly clear of finger joint steel plates!)
    const lineLen = trimJoint ? Math.max(0.5, l - 0.65) : l - 0.05;
    const lineX = trimJoint ? (x0 < 32 ? midX - 0.25 : midX + 0.25) : midX;
    const cLine = new THREE.Mesh(new THREE.BoxGeometry(lineLen, 0.01, 0.14), yellowMat);
    cLine.position.set(lineX, deckTopY + 0.078, 0);
    targetGroup.add(cLine);
  }

  // Left Span Precast Segments (x: 12..32 in 5 segments of 4m; segments 3 & 4 around x=20..28 support cutaway & assembly!)
  const fullSegGeo = createBoxGirderSegmentGeo(3.96, { cutawayFront: false });
  const cutSegGeo = createBoxGirderSegmentGeo(7.96, { cutawayFront: true });
  const coverShellGeo = createBoxGirderSegmentGeo(7.96, { cutawayFront: false });

  // Static entry segments x = 12..20
  for (const sx of [12.0, 16.0]) {
    const seg = new THREE.Mesh(fullSegGeo, concMat);
    seg.position.set(sx, deckBottomY, 0);
    seg.castShadow = true;
    seg.receiveShadow = true;
    leftDeck.add(seg);
    addDeckTopDressing(leftDeck, sx, sx + 4.0);
  }

  // Cutaway prestress showcase span (x = 20..28): inner hollow cutaway ALWAYS shows tendons when front shell peels
  const cutawayCore = new THREE.Group();
  const cutMesh = new THREE.Mesh(cutSegGeo, concMat);
  cutMesh.position.set(20.0, deckBottomY, 0);
  cutMesh.castShadow = true;
  cutMesh.receiveShadow = true;
  cutawayCore.add(cutMesh);
  addDeckTopDressing(cutawayCore, 20.0, 28.0, { cutawayFront: true });
  leftDeck.add(cutawayCore);

  // Movable front enclosure shell over x = 20..28 (slides away in S5 to reveal hollow interior & tendons)
  const frontPeelGroup = new THREE.Group();
  const frontPeelMesh = new THREE.Mesh(coverShellGeo, concMat);
  frontPeelMesh.position.set(20.0, deckBottomY, 0);
  frontPeelMesh.castShadow = true;
  frontPeelGroup.add(frontPeelMesh);
  addDeckTopDressing(frontPeelGroup, 20.0, 28.0, { cutawayFront: false });
  leftDeck.add(frontPeelGroup);

  // Assembleable precast segment (x = 28..31.86) that slides cleanly into lock against the joint in S5!
  const slidingSegGroup = new THREE.Group();
  const slidingSeg = new THREE.Mesh(fullSegGeo, concMat);
  slidingSeg.position.set(27.9, deckBottomY, 0);
  slidingSeg.castShadow = true;
  slidingSeg.receiveShadow = true;
  slidingSegGroup.add(slidingSeg);
  addDeckTopDressing(slidingSegGroup, 27.9, 31.86, { trimJoint: true });
  leftDeck.add(slidingSegGroup);

  // Internal Parabolic Post-Tensioned Steel Tendon Ducts inside hollow girder (x = 18..31)
  const tendonMat = new THREE.MeshStandardMaterial({
    color: 0xd8dee4,
    emissive: PALETTE.TENDON_GLOW,
    emissiveIntensity: 0.0,
    roughness: 0.25,
    metalness: 0.9,
  });
  const tendonGroup = new THREE.Group();
  leftDeck.add(tendonGroup);

  const tendonCurves = [];
  for (const tz of [1.85, 2.15, 2.45]) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(18.5, deckBottomY + 1.52, tz),
      new THREE.Vector3(21.5, deckBottomY + 0.85, tz),
      new THREE.Vector3(24.5, deckBottomY + 0.42, tz),
      new THREE.Vector3(27.5, deckBottomY + 0.72, tz),
      new THREE.Vector3(30.5, deckBottomY + 1.42, tz),
    ]);
    const tubeGeo = new THREE.TubeGeometry(curve, 36, 0.055, 10, false);
    const tube = new THREE.Mesh(tubeGeo, tendonMat);
    tendonGroup.add(tube);
    tendonCurves.push(tube);

    // Anchor stressing blocks at ends
    const anchor = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.24, 0.22), elastomerMat);
    anchor.position.set(27.8, deckBottomY + 0.76, tz);
    tendonGroup.add(anchor);
  }

  // Right Span (x = 32.14 .. 52.0 in 5 segments)
  for (let i = 0; i < 5; i++) {
    const sx = 32.14 + i * 3.98;
    const seg = new THREE.Mesh(fullSegGeo, concMat);
    seg.position.set(sx, deckBottomY, 0);
    seg.castShadow = true;
    seg.receiveShadow = true;
    rightDeck.add(seg);
    addDeckTopDressing(rightDeck, sx, sx + 3.98, { trimJoint: i === 0 });
  }

  // 4. Macro Steel Finger Expansion Joint at x = 32.0 (attached symmetrically to Left & Right decks!)
  const forgedMat = new THREE.MeshStandardMaterial({
    color: PALETTE.STEEL_FORGED,
    map: textures.steelMap,
    roughnessMap: textures.steelRough,
    roughness: 0.28,
    metalness: 0.88,
  });

  // Tapered finger tooth profile in (x, y) extruded along Z
  function createFingerTooth(dirX) {
    const s = new THREE.Shape();
    s.moveTo(0, 0.0);
    s.lineTo(dirX * 0.36, 0.0);
    s.lineTo(dirX * 0.34, 0.045);
    s.lineTo(0, 0.068);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, {
      depth: 0.14,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.008,
      bevelSegments: 2,
    });
    g.translate(0, 0, -0.07);
    return g;
  }
  const toothLeftGeo = createFingerTooth(1);
  const toothRightGeo = createFingerTooth(-1);

  // Anchor plates on deck ends
  const leftAnchorPlate = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 9.2), forgedMat);
  leftAnchorPlate.position.set(31.78, deckTopY + 0.045, 0);
  leftAnchorPlate.receiveShadow = true;
  leftDeck.add(leftAnchorPlate);

  const rightAnchorPlate = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 9.2), forgedMat);
  rightAnchorPlate.position.set(32.22, deckTopY + 0.045, 0);
  rightAnchorPlate.receiveShadow = true;
  rightDeck.add(rightAnchorPlate);

  // Interlocking fingers staggered in Z so they never clip each other!
  for (let z = -4.2; z <= 4.21; z += 0.44) {
    const tl = new THREE.Mesh(toothLeftGeo, forgedMat);
    tl.position.set(31.88, deckTopY + 0.018, z - 0.11);
    tl.castShadow = true;
    leftDeck.add(tl);

    const tr = new THREE.Mesh(toothRightGeo, forgedMat);
    tr.position.set(32.12, deckTopY + 0.018, z + 0.11);
    tr.castShadow = true;
    rightDeck.add(tr);
  }

  // Deep dark shadow plate directly under interlocking steel teeth so gap reads sharply
  const shadowPlate = new THREE.Mesh(
    new THREE.BoxGeometry(0.65, 0.04, 9.2),
    new THREE.MeshBasicMaterial({ color: 0x16191e })
  );
  shadowPlate.position.set(32.0, deckTopY + 0.004, 0);
  root.add(shadowPlate);

  // Elastomeric under-joint drainage trough fixed centered at x = 32.0
  const trough = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.18, 9.4), elastomerMat);
  trough.position.set(32.0, deckTopY - 0.18, 0);
  root.add(trough);

  function update({
    segSlide = 0,       // 0 = detached slightly left/up, 1 = seated & locked
    peelOpen = 0,       // 0 = closed shell, 1 = front shell peeled away showing tendons
    tendonPulse = 0,    // 0..1 tension glow/vibration
    thermalExpand = 0,  // 0..1 decks expand inward toward x=32 closing finger joint gap
    bearingSquash = 0,  // 0..1 micro compression on elastomer pads
  } = {}) {
    // Assembly slide for segment x=28..32 (slides smoothly along X + small vertical drop into seat)
    slidingSegGroup.position.x = -(1 - segSlide) * 1.4;
    slidingSegGroup.position.y = (1 - segSlide) * 1.15;

    // Front shell peel opens up & back (or hides smoothly) to reveal hollow interior + tendons
    frontPeelGroup.visible = peelOpen < 0.98;
    frontPeelGroup.position.y = peelOpen * 3.8;
    frontPeelGroup.position.z = peelOpen * 2.2;

    // Prestress tendon tension highlight
    tendonMat.emissiveIntensity = tendonPulse * 0.85;

    // Thermal expansion narrows gap at x = 32 cleanly without teeth colliding
    // Max inward shift: +/-0.055m (total gap closes by 0.11m, from 0.24m to 0.13m)
    const expShift = thermalExpand * 0.055;
    leftDeck.position.x = expShift;
    rightDeck.position.x = -expShift;

    // Bearing pad micro-squash under traffic load
    const sy = 1.0 - bearingSquash * 0.14;
    for (const p of bearingPads) {
      p.scale.set(1 + bearingSquash * 0.04, sy, 1 + bearingSquash * 0.04);
    }
  }

  return { root, leftDeck, rightDeck, deckTopY, update };
}
