import * as THREE from "three";
import { PALETTE, CROWN_BASE_Y } from "../palette.js";
import { roadCrownDrop } from "../layout.js";

/**
 * Builds Stage A Highway Safety Geometry:
 * 1. Dual-slope New Jersey concrete median barrier along z = 0
 * 2. Corrugated galvanized W-beam guardrail + spacer blocks + I-posts along z = +7.05
 *    (with localized elastic flex deformation for S4 impact demo)
 * 3. Milled shoulder rumble strips + reflective bi-directional cat's-eye road studs
 */
export function createSafetySystem(textures) {
  const root = new THREE.Group();
  const xMin = -22;
  const xMax = 10;
  const len = xMax - xMin;

  // 1. New Jersey Dual-Slope Concrete Median Barrier (z = 0, height = 0.88m)
  const njShape = new THREE.Shape();
  // Cross-section in (z, y) centered at z = 0
  njShape.moveTo(-0.34, 0.0);
  njShape.lineTo(0.34, 0.0);
  njShape.lineTo(0.34, 0.09);  // vertical toe
  njShape.lineTo(0.14, 0.34);  // 55-deg lower redirection slope
  njShape.lineTo(0.09, 0.88);  // 84-deg upper face
  njShape.lineTo(-0.09, 0.88);
  njShape.lineTo(-0.14, 0.34);
  njShape.lineTo(-0.34, 0.09);
  njShape.closePath();

  const njGeo = new THREE.ExtrudeGeometry(njShape, { depth: len, bevelEnabled: false });
  njGeo.rotateY(Math.PI / 2);
  njGeo.translate(xMin, CROWN_BASE_Y - 0.015, 0);
  njGeo.computeVertexNormals();

  const njMat = new THREE.MeshStandardMaterial({
    color: PALETTE.CONCRETE_LIGHT,
    map: textures.concreteMap,
    bumpMap: textures.concreteBump,
    bumpScale: 0.014,
    roughness: 0.84,
  });
  const njMesh = new THREE.Mesh(njGeo, njMat);
  njMesh.castShadow = true;
  njMesh.receiveShadow = true;
  root.add(njMesh);

  // Subtle yellow reflective cap markers along top of NJ median
  const njMarkGeo = new THREE.BoxGeometry(0.35, 0.03, 0.08);
  const njMarkMat = new THREE.MeshStandardMaterial({
    color: PALETTE.CATSEYE_AMBER,
    emissive: PALETTE.CATSEYE_AMBER,
    emissiveIntensity: 0.25,
    roughness: 0.3,
  });
  for (let x = xMin + 2; x <= xMax - 2; x += 4.0) {
    const mk = new THREE.Mesh(njMarkGeo, njMarkMat);
    mk.position.set(x, CROWN_BASE_Y + 0.865, 0);
    root.add(mk);
  }

  // 2. Galvanized Corrugated W-Beam Guardrail (z = +7.02m)
  const railZ = 7.02;
  const railBaseY = CROWN_BASE_Y + roadCrownDrop(railZ);

  const steelMat = new THREE.MeshStandardMaterial({
    color: PALETTE.STEEL_GALV,
    map: textures.steelMap,
    roughnessMap: textures.steelRough,
    roughness: 0.32,
    metalness: 0.84,
  });

  // W-beam profile (cross-section in ZY extruded along X in 2m segments so it can flex elastically!)
  const wShape = new THREE.Shape();
  wShape.moveTo(0.0, -0.155);
  wShape.lineTo(0.075, -0.09);
  wShape.lineTo(0.015, -0.03);
  wShape.lineTo(0.015, 0.03);
  wShape.lineTo(0.075, 0.09);
  wShape.lineTo(0.0, 0.155);
  wShape.lineTo(-0.025, 0.155);
  wShape.lineTo(0.045, 0.09);
  wShape.lineTo(-0.01, 0.03);
  wShape.lineTo(-0.01, -0.03);
  wShape.lineTo(0.045, -0.09);
  wShape.lineTo(-0.025, -0.155);
  wShape.closePath();

  const segLen = 2.0;
  const segCount = Math.round(len / segLen); // 16 segments
  const beamSegGeo = new THREE.ExtrudeGeometry(wShape, { depth: segLen + 0.04, bevelEnabled: false });
  beamSegGeo.rotateY(Math.PI / 2);
  beamSegGeo.translate(-segLen * 0.5, 0, 0);
  beamSegGeo.computeVertexNormals();

  const postGeo = new THREE.BoxGeometry(0.11, 0.82, 0.09);
  const spacerGeo = new THREE.BoxGeometry(0.12, 0.24, 0.14);

  const railSegments = [];
  for (let i = 0; i < segCount; i++) {
    const sx = xMin + (i + 0.5) * segLen;
    const segGroup = new THREE.Group();
    segGroup.position.set(sx, railBaseY, railZ);

    const beam = new THREE.Mesh(beamSegGeo, steelMat);
    beam.position.set(0, 0.62, -0.11);
    beam.castShadow = true;
    beam.receiveShadow = true;
    segGroup.add(beam);

    // Post + spacer block anchored into concrete shoulder edge
    const post = new THREE.Mesh(postGeo, steelMat);
    post.position.set(-segLen * 0.5 + 0.06, 0.4, 0.05);
    post.castShadow = true;
    segGroup.add(post);

    const spacer = new THREE.Mesh(spacerGeo, steelMat);
    spacer.position.set(-segLen * 0.5 + 0.06, 0.62, -0.04);
    segGroup.add(spacer);

    root.add(segGroup);
    railSegments.push({ group: segGroup, x: sx, baseZ: railZ });
  }

  // Far-side guardrail (-Z) static batch mirrored cleanly via rotateY(-PI/2)
  const farBeamGeo = new THREE.ExtrudeGeometry(wShape, { depth: len, bevelEnabled: false });
  farBeamGeo.rotateY(-Math.PI / 2);
  farBeamGeo.translate(xMax, railBaseY + 0.62, -railZ + 0.11);
  farBeamGeo.computeVertexNormals();
  // Mirror profile inward toward road
  const farBeam = new THREE.Mesh(farBeamGeo, steelMat);
  farBeam.castShadow = true;
  root.add(farBeam);
  const farPostInst = new THREE.InstancedMesh(postGeo, steelMat, segCount + 1);
  const _d = new THREE.Object3D();
  for (let i = 0; i <= segCount; i++) {
    _d.position.set(xMin + i * segLen, railBaseY + 0.4, -railZ);
    _d.updateMatrix();
    farPostInst.setMatrixAt(i, _d.matrix);
  }
  farPostInst.instanceMatrix.needsUpdate = true;
  root.add(farPostInst);

  // 3. Milled Shoulder Rumble Strips (z = +6.18m, along outer white line)
  const rumbleZ = 6.18;
  const rumbleCount = 64;
  const rumbleGeo = new THREE.BoxGeometry(0.18, 0.016, 0.38);
  const rumbleMat = new THREE.MeshStandardMaterial({
    color: 0x202429,
    roughness: 0.92,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const rumbleInst = new THREE.InstancedMesh(rumbleGeo, rumbleMat, rumbleCount);
  const rY = CROWN_BASE_Y + roadCrownDrop(rumbleZ) + 0.008;
  for (let i = 0; i < rumbleCount; i++) {
    _d.position.set(xMin + 0.6 + i * 0.49, rY, rumbleZ);
    _d.rotation.set(0.02, 0, 0);
    _d.updateMatrix();
    rumbleInst.setMatrixAt(i, _d.matrix);
  }
  rumbleInst.instanceMatrix.needsUpdate = true;
  root.add(rumbleInst);

  // 4. Reflective Cat's-Eye Studs (along lane edge z = +6.45 & median edge z = +0.78)
  const studCount = 24;
  const studGeo = new THREE.BoxGeometry(0.12, 0.024, 0.12);
  const studMat = new THREE.MeshStandardMaterial({
    color: PALETTE.CATSEYE_AMBER,
    emissive: PALETTE.CATSEYE_AMBER,
    emissiveIntensity: 0.35,
    roughness: 0.2,
    metalness: 0.4,
  });
  const studInst = new THREE.InstancedMesh(studGeo, studMat, studCount);
  const studXs = [];
  for (let i = 0; i < studCount; i++) {
    const sx = xMin + 1.2 + (i % 12) * 2.6;
    const sz = i < 12 ? 6.45 : 0.78;
    const sy = CROWN_BASE_Y + roadCrownDrop(sz) + 0.012;
    _d.position.set(sx, sy, sz);
    _d.rotation.set(0.02, 0, 0);
    _d.updateMatrix();
    studInst.setMatrixAt(i, _d.matrix);
    studXs.push(sx);
  }
  studInst.instanceMatrix.needsUpdate = true;
  root.add(studInst);

  function update({
    layerLift = 0,
    flexCenterX = -5,
    flexAmount = 0,
    studPulseX = -999,
  } = {}) {
    root.position.y = layerLift;

    // Localized elastic W-beam guardrail bend (bell curve across +/-4.5m around impact)
    for (const seg of railSegments) {
      const dx = seg.x - flexCenterX;
      const w = Math.exp(-(dx * dx) / 7.5);
      seg.group.position.z = seg.baseZ + flexAmount * w;
      // Rotate adjacent segments slightly toward/away from impact peak
      seg.group.rotation.y = (dx * 0.055) * flexAmount * w;
    }

    // Cat's-eye glint surge as car passes near studs
    const dist = Math.min(...studXs.map((sx) => Math.abs(sx - studPulseX)));
    const glint = Math.max(0, 1 - dist / 3.2);
    studMat.emissiveIntensity = 0.35 + glint * 1.45;
  }

  return { root, railSegments, update };
}
