import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { PALETTE } from "../palette.js";

/**
 * Lathe-sculpted rubber tire + machined steel rim + lug hub.
 * Origin at axle center; rotates around Z (travel along +X gives wheel.rotation.z = -dist / r).
 */
export function createWheel(radius = 0.5, width = 0.28) {
  const g = new THREE.Group();

  // Tire cross-section profile rotated around Y, then oriented so axle is Z
  const rimR = radius * 0.56;
  const pts = [
    new THREE.Vector2(rimR, -width * 0.42),
    new THREE.Vector2(radius * 0.92, -width * 0.48),
    new THREE.Vector2(radius, -width * 0.36),
    new THREE.Vector2(radius, width * 0.36),
    new THREE.Vector2(radius * 0.92, width * 0.48),
    new THREE.Vector2(rimR, width * 0.42),
    new THREE.Vector2(rimR, -width * 0.42),
  ];
  const tireGeo = new THREE.LatheGeometry(pts, 28);
  tireGeo.rotateX(Math.PI / 2);
  const tireMat = new THREE.MeshStandardMaterial({
    color: PALETTE.RUBBER_TIRE,
    roughness: 0.88,
    metalness: 0.04,
  });
  const tire = new THREE.Mesh(tireGeo, tireMat);
  tire.castShadow = true;
  tire.receiveShadow = true;
  g.add(tire);

  // Steel rim + dish
  const rimGeo = new THREE.CylinderGeometry(rimR * 1.02, rimR * 1.02, width * 0.68, 22);
  rimGeo.rotateX(Math.PI / 2);
  const rimMat = new THREE.MeshStandardMaterial({
    color: PALETTE.STEEL_GALV,
    roughness: 0.34,
    metalness: 0.82,
  });
  const rim = new THREE.Mesh(rimGeo, rimMat);
  g.add(rim);

  // Hub cap & lug ring (visible rotation cue)
  const hubGeo = new THREE.CylinderGeometry(rimR * 0.38, rimR * 0.42, width * 0.78, 12);
  hubGeo.rotateX(Math.PI / 2);
  const hubMat = new THREE.MeshStandardMaterial({
    color: PALETTE.STEEL_FORGED,
    roughness: 0.4,
    metalness: 0.85,
  });
  g.add(new THREE.Mesh(hubGeo, hubMat));

  // Asymmetric lug bar / spoke notch so rotation is clearly legible
  const spokeGeo = new THREE.BoxGeometry(rimR * 1.35, width * 0.14, width * 0.82);
  const spoke = new THREE.Mesh(spokeGeo, hubMat);
  g.add(spoke);

  return g;
}

/**
 * Hero 3-Axle Container Truck (~9.1m long, 2.45m wide, 3.55m high).
 * Forward direction is +X; ground contact at y = 0.
 */
export function createHeroTruck(textures) {
  const root = new THREE.Group();
  const body = new THREE.Group(); // suspended cab + cargo chassis
  root.add(body);

  const wheelR = 0.5;
  const wheelW = 0.3;

  // 1. Steel Chassis Frame Rails
  const railMat = new THREE.MeshStandardMaterial({
    color: 0x2a2f36,
    roughness: 0.55,
    metalness: 0.7,
  });
  for (const rz of [-0.52, 0.52]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.22, 0.12), railMat);
    rail.position.set(0.05, 0.78, rz);
    rail.castShadow = true;
    body.add(rail);
  }
  // Fuel tank + mudguards
  const tankGeo = new THREE.CylinderGeometry(0.28, 0.28, 1.35, 16);
  tankGeo.rotateZ(Math.PI / 2);
  const tank = new THREE.Mesh(
    tankGeo,
    new THREE.MeshStandardMaterial({ color: PALETTE.STEEL_GALV, roughness: 0.32, metalness: 0.85 })
  );
  tank.position.set(1.25, 0.68, 0.88);
  tank.castShadow = true;
  body.add(tank);

  // 2. Sculpted Tractor Cab (ExtrudeGeometry side profile in XY, centered on Z)
  const cabShape = new THREE.Shape();
  cabShape.moveTo(2.25, 0.88);
  cabShape.lineTo(4.35, 0.88);
  cabShape.lineTo(4.42, 1.48);
  cabShape.lineTo(4.34, 2.02);
  cabShape.lineTo(3.92, 2.98); // sloped windshield
  cabShape.lineTo(2.42, 3.05);
  cabShape.lineTo(2.25, 2.85);
  cabShape.closePath();

  const cabGeo = new THREE.ExtrudeGeometry(cabShape, {
    depth: 2.26,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.05,
    bevelSegments: 3,
  });
  cabGeo.translate(0, 0, -1.13);
  const cabMat = new THREE.MeshPhysicalMaterial({
    color: PALETTE.TRUCK_ORANGE,
    roughness: 0.34,
    metalness: 0.12,
    clearcoat: 0.55,
    clearcoatRoughness: 0.22,
  });
  const cab = new THREE.Mesh(cabGeo, cabMat);
  cab.castShadow = true;
  cab.receiveShadow = true;
  body.add(cab);

  // Roof wind deflector fairing
  const fairShape = new THREE.Shape();
  fairShape.moveTo(2.3, 3.04);
  fairShape.lineTo(3.55, 3.04);
  fairShape.lineTo(2.35, 3.55);
  fairShape.closePath();
  const fairGeo = new THREE.ExtrudeGeometry(fairShape, {
    depth: 2.1,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.03,
    bevelSegments: 2,
  });
  fairGeo.translate(0, 0, -1.05);
  const fair = new THREE.Mesh(fairGeo, cabMat);
  fair.castShadow = true;
  body.add(fair);

  // Recessed dark windshield & side windows (protruding cleanly proud of cab bevel to eliminate Z-fighting)
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x1a232e,
    roughness: 0.1,
    metalness: 0.15,
    clearcoat: 0.95,
    clearcoatRoughness: 0.06,
  });
  const windShield = new THREE.Mesh(new RoundedBoxGeometry(0.14, 0.78, 1.98, 2, 0.02), glassMat);
  windShield.position.set(4.18, 2.50, 0);
  windShield.rotation.z = 0.42;
  body.add(windShield);

  // Windshield trim frame & twin wipers
  for (const wz of [-0.45, 0.45]) {
    const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.42, 0.04), railMat);
    wiper.position.set(4.28, 2.34, wz);
    wiper.rotation.z = 0.42;
    wiper.rotation.x = 0.25;
    body.add(wiper);
  }

  for (const side of [-1, 1]) {
    // Cab outer bevel surface is at z = +/- 1.18m; place window cleanly proud at +/- 1.195m
    const sideWin = new THREE.Mesh(new RoundedBoxGeometry(0.88, 0.62, 0.06, 2, 0.015), glassMat);
    sideWin.position.set(3.26, 2.46, side * 1.195);
    body.add(sideWin);

    // Door handle detail
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.05, 0.04), railMat);
    handle.position.set(2.78, 1.85, side * 1.20);
    body.add(handle);

    // Dual exterior mirrors on tubular brackets
    const mirror = new THREE.Mesh(new RoundedBoxGeometry(0.1, 0.44, 0.14, 2, 0.015), railMat);
    mirror.position.set(4.15, 2.28, side * 1.34);
    body.add(mirror);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.25, 8), railMat);
    arm.rotation.x = Math.PI / 2;
    arm.position.set(4.08, 2.42, side * 1.22);
    body.add(arm);
  }

  // Front grille & bumper + headlights
  const bumper = new THREE.Mesh(new RoundedBoxGeometry(0.28, 0.34, 2.42, 2, 0.03), railMat);
  bumper.position.set(4.38, 0.92, 0);
  body.add(bumper);

  const grille = new THREE.Mesh(new RoundedBoxGeometry(0.12, 0.56, 1.72, 2, 0.02), railMat);
  grille.position.set(4.42, 1.48, 0);
  body.add(grille);

  const lampMat = new THREE.MeshStandardMaterial({
    color: 0xfff3d1,
    emissive: 0xffe4a8,
    emissiveIntensity: 0.65,
    roughness: 0.2,
  });
  for (const lz of [-0.95, 0.95]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 0.28), lampMat);
    hl.position.set(4.46, 0.98, lz);
    body.add(hl);
  }

  // 3. Corrugated Shipping Container Cargo Box (6.2m x 2.55m x 2.42m)
  const contGroup = new THREE.Group();
  contGroup.position.set(-1.1, 2.24, 0);
  body.add(contGroup);

  const cargoMat = new THREE.MeshStandardMaterial({
    color: PALETTE.CARGO_CREAM,
    map: textures?.concreteMap || null,
    roughness: 0.62,
    metalness: 0.14,
  });
  const contCore = new THREE.Mesh(new RoundedBoxGeometry(6.2, 2.52, 2.38, 2, 0.04), cargoMat);
  contCore.castShadow = true;
  contCore.receiveShadow = true;
  contGroup.add(contCore);

  // Structural corner frame & vertical side corrugations
  const ribMat = new THREE.MeshStandardMaterial({
    color: 0xd4cfc5,
    roughness: 0.58,
    metalness: 0.18,
  });
  const ribGeo = new THREE.BoxGeometry(0.11, 2.34, 2.44);
  for (let rx = -2.8; rx <= 2.81; rx += 0.36) {
    const rib = new THREE.Mesh(ribGeo, ribMat);
    rib.position.set(rx, 0, 0);
    rib.castShadow = true;
    contGroup.add(rib);
  }
  // Terracotta accent stripe on container matching cab
  const stripeMat = new THREE.MeshStandardMaterial({ color: PALETTE.TRUCK_ORANGE, roughness: 0.48 });
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(6.22, 0.24, 2.46), stripeMat);
  stripe.position.set(0, -0.78, 0);
  contGroup.add(stripe);

  // Rear lock bars
  for (const lz of [-0.36, 0.36]) {
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.36, 8), railMat);
    bar.position.set(-3.12, 0, lz);
    contGroup.add(bar);
  }

  // 4. 3 Axles (front steer x = +3.35, drive x = +0.85, rear tandem x = -2.95)
  const axleXs = [3.35, 0.85, -2.95];
  const wheels = [];
  for (const ax of axleXs) {
    for (const side of [-1, 1]) {
      const w = createWheel(wheelR, wheelW);
      w.position.set(ax, wheelR, side * 1.04);
      root.add(w);
      wheels.push(w);
    }
  }

  function update({ dist = 0, bounce = 0, pitch = 0 } = {}) {
    const rot = -dist / wheelR;
    for (const w of wheels) w.rotation.z = rot;
    body.position.y = bounce;
    body.rotation.z = pitch;
  }

  return { root, body, wheels, axleXs, wheelR, update };
}

/**
 * Sculpted Sedan Car (~4.35m x 1.82m x 1.42m), forward = +X, ground contact at y = 0.
 */
export function createSedan(colorHex = PALETTE.CAR_SILVER) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const wheelR = 0.33;

  // Fastback side profile extruded along Z
  const shape = new THREE.Shape();
  shape.moveTo(-2.12, 0.28);
  shape.lineTo(2.14, 0.28);
  shape.lineTo(2.18, 0.62);
  shape.lineTo(1.98, 0.82);
  shape.lineTo(0.95, 0.92); // hood
  shape.lineTo(0.25, 1.38); // windshield
  shape.lineTo(-0.98, 1.38); // roof
  shape.lineTo(-1.82, 0.96); // fastback rear
  shape.lineTo(-2.15, 0.84);
  shape.closePath();

  const carGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 1.72,
    bevelEnabled: true,
    bevelThickness: 0.07,
    bevelSize: 0.05,
    bevelSegments: 3,
  });
  carGeo.translate(0, 0, -0.86);

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: colorHex,
    roughness: 0.28,
    metalness: 0.35,
    clearcoat: 0.72,
    clearcoatRoughness: 0.14,
  });
  const shell = new THREE.Mesh(carGeo, paintMat);
  shell.castShadow = true;
  shell.receiveShadow = true;
  body.add(shell);

  // Flush-profiled greenhouse windows matching exact fastback roofline (zero roof protrusion)
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x1a232e,
    roughness: 0.08,
    metalness: 0.15,
    clearcoat: 0.95,
  });
  const glassShape = new THREE.Shape();
  glassShape.moveTo(0.84, 0.95);
  glassShape.lineTo(0.24, 1.34);
  glassShape.lineTo(-0.92, 1.34);
  glassShape.lineTo(-1.62, 0.97);
  glassShape.lineTo(-1.55, 0.90);
  glassShape.lineTo(0.80, 0.90);
  glassShape.closePath();

  const sideGlassGeo = new THREE.ExtrudeGeometry(glassShape, {
    depth: 1.90,
    bevelEnabled: false,
  });
  sideGlassGeo.translate(0, 0, -0.95);
  body.add(new THREE.Mesh(sideGlassGeo, glassMat));

  // Front & rear sloped windshields slightly proud along X
  const frontGlass = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.56, 1.48), glassMat);
  frontGlass.position.set(0.60, 1.15, 0);
  frontGlass.rotation.z = 0.98;
  body.add(frontGlass);

  const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.62, 1.44), glassMat);
  rearGlass.position.set(-1.38, 1.15, 0);
  rearGlass.rotation.z = -1.06;
  body.add(rearGlass);

  // Headlights & taillights
  const hlMat = new THREE.MeshStandardMaterial({
    color: 0xfff6dc,
    emissive: 0xffebb8,
    emissiveIntensity: 0.5,
  });
  const tlMat = new THREE.MeshStandardMaterial({
    color: 0xc9382e,
    emissive: 0xa82820,
    emissiveIntensity: 0.55,
  });
  for (const sz of [-0.66, 0.66]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 0.26), hlMat);
    hl.position.set(2.16, 0.64, sz);
    body.add(hl);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 0.3), tlMat);
    tl.position.set(-2.14, 0.72, sz);
    body.add(tl);
  }

  const wheels = [];
  for (const ax of [1.34, -1.32]) {
    for (const side of [-1, 1]) {
      const w = createWheel(wheelR, 0.22);
      w.position.set(ax, wheelR, side * 0.84);
      root.add(w);
      wheels.push(w);
    }
  }

  function update({ dist = 0, bounce = 0, bodyRoll = 0 } = {}) {
    const rot = -dist / wheelR;
    for (const w of wheels) w.rotation.z = rot;
    body.position.y = bounce;
    body.rotation.x = bodyRoll;
  }

  return { root, body, wheels, wheelR, update };
}

/**
 * Intercity Highway Coach Bus (~9.6m x 2.48m x 3.15m).
 */
export function createBus() {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const wheelR = 0.48;

  const hullMat = new THREE.MeshPhysicalMaterial({
    color: PALETTE.BUS_CREAM,
    roughness: 0.36,
    metalness: 0.1,
    clearcoat: 0.5,
  });
  const hull = new THREE.Mesh(new RoundedBoxGeometry(9.5, 2.6, 2.42, 3, 0.14), hullMat);
  hull.position.set(0, 1.75, 0);
  hull.castShadow = true;
  hull.receiveShadow = true;
  body.add(hull);

  // Navy stripe + panoramic glass band
  const stripe = new THREE.Mesh(
    new RoundedBoxGeometry(9.54, 0.42, 2.46, 2, 0.04),
    new THREE.MeshStandardMaterial({ color: PALETTE.BUS_STRIPE, roughness: 0.4 })
  );
  stripe.position.set(0, 1.25, 0);
  body.add(stripe);

  const glass = new THREE.Mesh(
    new RoundedBoxGeometry(9.1, 0.92, 2.46, 2, 0.05),
    new THREE.MeshPhysicalMaterial({ color: 0x1b242d, roughness: 0.1, clearcoat: 0.9 })
  );
  glass.position.set(0.15, 2.25, 0);
  body.add(glass);

  // Roof AC pod
  const acPod = new THREE.Mesh(
    new RoundedBoxGeometry(3.2, 0.24, 1.55, 2, 0.06),
    new THREE.MeshStandardMaterial({ color: 0xd4cfc6, roughness: 0.55 })
  );
  acPod.position.set(-0.4, 3.14, 0);
  body.add(acPod);

  const wheels = [];
  for (const ax of [2.75, -2.55]) {
    for (const side of [-1, 1]) {
      const w = createWheel(wheelR, 0.28);
      w.position.set(ax, wheelR, side * 1.12);
      root.add(w);
      wheels.push(w);
    }
  }

  function update({ dist = 0, bounce = 0 } = {}) {
    const rot = -dist / wheelR;
    for (const w of wheels) w.rotation.z = rot;
    body.position.y = bounce;
  }

  return { root, body, wheels, wheelR, update };
}
