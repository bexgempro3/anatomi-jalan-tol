import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { CROWN_BASE_Y, DIM, PALETTE } from "../palette.js";
import { roadCrownDrop } from "../layout.js";
import { lerp, mulberry32 } from "../prng.js";

/**
 * Helper to extrude a crowned cross-section along X so every pavement layer
 * naturally follows the 2% lateral cross-slope without floating or Z-fighting.
 */
function makeCrownedSlabGeometry(xStart, xEnd, halfW, yBottomFn, yTopFn) {
  const shape = new THREE.Shape();
  // Cross section in (z, y) coordinates; extruded along +Z then rotated so extrusion is along X
  const zs = [-halfW, 0, halfW];
  shape.moveTo(zs[0], yBottomFn(zs[0]));
  shape.lineTo(zs[1], yBottomFn(zs[1]));
  shape.lineTo(zs[2], yBottomFn(zs[2]));
  shape.lineTo(zs[2], yTopFn(zs[2]));
  shape.lineTo(zs[1], yTopFn(zs[1]));
  shape.lineTo(zs[0], yTopFn(zs[0]));
  shape.closePath();

  const len = xEnd - xStart;
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: len,
    bevelEnabled: false,
    steps: 1,
  });
  // Rotate so shape's X becomes world +Z, shape's Y stays world +Y, extrusion +Z becomes world +X
  geo.rotateY(Math.PI / 2);
  //Wait: rotateY(+90deg): (sx, sy, sz) -> (sz, sy, -sx).
  // So sx = -halfW..+halfW maps to world Z = +halfW..-halfW (symmetric!).
  // Extrude depth sz = 0..len maps to world X = 0..len, then translate X by xStart!
  geo.translate(xStart, 0, 0);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds Stage A: Travertine plinth, 4 separable highway strata, steel dowel bars,
 * front cutaway curtain, 45-degree load cones, U-ditch drainage + culvert pipe, and instanced rain/spray.
 */
export function createCutawayStage(textures) {
  const root = new THREE.Group();
  const xMin = -22;
  const xMax = 10;
  const halfW = DIM.ROAD_HALF_W; // 7.4m
  const cx = (xMin + xMax) * 0.5; // -6

  // 1. Travertine Architectural Plinth (x: -24..+11.5, z: -12.5..+12.5, y: -2.2..0.0)
  const plinthMat = new THREE.MeshStandardMaterial({
    color: PALETTE.PLINTH_TRAVERTINE,
    map: textures.travertineMap,
    bumpMap: textures.travertineBump,
    bumpScale: 0.012,
    roughness: 0.68,
    metalness: 0.02,
  });
  const plinth = new THREE.Mesh(
    new RoundedBoxGeometry(35.5, DIM.PLINTH_HEIGHT, 25.0, 2, 0.08),
    plinthMat
  );
  plinth.position.set(cx - 0.25, -DIM.PLINTH_HEIGHT * 0.5, 0);
  plinth.receiveShadow = true;
  plinth.castShadow = true;
  root.add(plinth);

  // Subtle grass shoulder apron on north & south sides of road
  const grassMat = new THREE.MeshStandardMaterial({
    color: PALETTE.GRASS_MAT,
    roughness: 0.92,
  });
  const backLawn = new THREE.Mesh(new RoundedBoxGeometry(33.2, 0.26, 3.8, 2, 0.04), grassMat);
  backLawn.position.set(cx, 0.13, -10.1);
  backLawn.receiveShadow = true;
  root.add(backLawn);

  // 2. Layer 1: Compacted Subgrade Soil
  const soilGroup = new THREE.Group();
  root.add(soilGroup);

  const soilMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.soilMap,
    bumpMap: textures.soilBump,
    bumpScale: 0.032,
    roughness: 0.94,
    metalness: 0.0,
  });
  const soilGeo = makeCrownedSlabGeometry(
    xMin,
    xMax,
    halfW,
    () => 0.0,
    (z) => DIM.SOIL_H + roadCrownDrop(z)
  );
  const soilMesh = new THREE.Mesh(soilGeo, soilMat);
  soilMesh.castShadow = true;
  soilMesh.receiveShadow = true;
  soilGroup.add(soilMesh);

  // Front Cutaway Soil/Plinth Curtain (conceals pure cutaway cross-section x: -22..-3.5 during S1, flush with U-ditch outer face)
  const frontCurtain = new THREE.Group();
  const curtainMesh = new THREE.Mesh(
    new RoundedBoxGeometry(18.6, 2.26, 1.12, 2, 0.04),
    new THREE.MeshStandardMaterial({
      color: PALETTE.PLINTH_TRIM,
      map: textures.travertineMap,
      roughness: 0.72,
    })
  );
  curtainMesh.position.set(-12.75, 1.13, halfW + 0.62);
  curtainMesh.castShadow = true;
  curtainMesh.receiveShadow = true;
  frontCurtain.add(curtainMesh);
  root.add(frontCurtain);

  // 3. Layer 2: Crushed Aggregate Base
  const aggGroup = new THREE.Group();
  root.add(aggGroup);
  const aggMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.aggMap,
    bumpMap: textures.aggBump,
    bumpScale: 0.04,
    roughness: 0.93,
    metalness: 0.02,
  });
  const yAggBot = (z) => DIM.SOIL_H + roadCrownDrop(z);
  const yAggTop = (z) => DIM.SOIL_H + DIM.AGGREGATE_H + roadCrownDrop(z);
  const aggMesh = new THREE.Mesh(makeCrownedSlabGeometry(xMin, xMax, halfW, yAggBot, yAggTop), aggMat);
  aggMesh.castShadow = true;
  aggMesh.receiveShadow = true;
  aggGroup.add(aggMesh);

  // 4. Layer 3: Rigid Concrete Slab + Steel Dowel Bars at expansion joints
  const concreteGroup = new THREE.Group();
  root.add(concreteGroup);
  const concMat = new THREE.MeshStandardMaterial({
    color: PALETTE.CONCRETE_LIGHT,
    map: textures.concreteMap,
    roughnessMap: textures.concreteRough,
    bumpMap: textures.concreteBump,
    bumpScale: 0.016,
    roughness: 0.85,
  });
  const yConcBot = (z) => DIM.SOIL_H + DIM.AGGREGATE_H + roadCrownDrop(z);
  const yConcTop = (z) => DIM.SOIL_H + DIM.AGGREGATE_H + DIM.CONCRETE_H + roadCrownDrop(z);

  // 4 rigid slabs separated by 2.5cm expansion gaps so dowel bars are clearly visible
  for (let i = 0; i < 4; i++) {
    const sx = xMin + i * 8.0 + (i > 0 ? 0.025 : 0);
    const ex = xMin + (i + 1) * 8.0 - (i < 3 ? 0.025 : 0);
    const slab = new THREE.Mesh(makeCrownedSlabGeometry(sx, ex, halfW, yConcBot, yConcTop), concMat);
    slab.castShadow = true;
    slab.receiveShadow = true;
    concreteGroup.add(slab);
  }

  // Glossy steel dowel bars bridging the transverse concrete joints + visible along cutaway edge
  const dowelMat = new THREE.MeshStandardMaterial({
    color: 0xd0d7de,
    roughness: 0.24,
    metalness: 0.9,
  });
  const dowelGeo = new THREE.CylinderGeometry(0.026, 0.026, 0.72, 12);
  dowelGeo.rotateZ(Math.PI / 2);
  for (const jx of [-14, -6, 2]) {
    for (let z = -6.5; z <= 7.25; z += 1.25) {
      const dowel = new THREE.Mesh(dowelGeo, dowelMat);
      dowel.position.set(jx, yConcBot(z) + DIM.CONCRETE_H * 0.5, z);
      dowel.castShadow = true;
      concreteGroup.add(dowel);
    }
    // Exposed front dowel cap right at the cutaway face z = 7.39
    const edgeDowel = new THREE.Mesh(dowelGeo, dowelMat);
    edgeDowel.position.set(jx, yConcBot(halfW) + DIM.CONCRETE_H * 0.5, halfW - 0.04);
    concreteGroup.add(edgeDowel);
  }

  // 5. Layer 4: Asphalt Wearing Course (dynamic roughness/clearcoat for rain transition!)
  const asphaltGroup = new THREE.Group();
  root.add(asphaltGroup);
  const asphaltMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: textures.asphaltMap,
    roughnessMap: textures.asphaltRough,
    bumpMap: textures.asphaltBump,
    bumpScale: 0.015,
    roughness: 0.86,
    metalness: 0.04,
    clearcoat: 0.0,
    clearcoatRoughness: 0.16,
  });
  const yAspBot = yConcTop;
  const yAspTop = (z) => CROWN_BASE_Y + roadCrownDrop(z);
  const aspMesh = new THREE.Mesh(makeCrownedSlabGeometry(xMin, xMax, halfW, yAspBot, yAspTop), asphaltMat);
  aspMesh.castShadow = true;
  aspMesh.receiveShadow = true;
  asphaltGroup.add(aspMesh);

  // Road Markings (offset +0.01m above crown surface with polygonOffset to avoid Z-fighting)
  const markWhiteMat = new THREE.MeshStandardMaterial({
    color: PALETTE.MARK_WHITE,
    roughness: 0.72,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const markYellowMat = new THREE.MeshStandardMaterial({
    color: PALETTE.MARK_YELLOW,
    roughness: 0.65,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  function addRoadStrip(x0, x1, zPos, width, mat) {
    const g = new THREE.BoxGeometry(x1 - x0, 0.01, width);
    const m = new THREE.Mesh(g, mat);
    m.position.set((x0 + x1) * 0.5, CROWN_BASE_Y + roadCrownDrop(zPos) + 0.008, zPos);
    m.rotation.x = zPos > 0 ? 0.02 : zPos < 0 ? -0.02 : 0;
    m.receiveShadow = true;
    asphaltGroup.add(m);
  }
  // Center median edge yellow lines (adjacent to NJ median)
  addRoadStrip(xMin, xMax, -0.78, 0.14, markYellowMat);
  addRoadStrip(xMin, xMax, 0.78, 0.14, markYellowMat);
  // Outer shoulder solid white lines
  addRoadStrip(xMin, xMax, -6.45, 0.16, markWhiteMat);
  addRoadStrip(xMin, xMax, 6.45, 0.16, markWhiteMat);
  // Dashed lane lines at z = ±3.6
  for (let x = xMin + 0.8; x < xMax - 1.2; x += 3.6) {
    addRoadStrip(x, x + 1.8, -3.62, 0.14, markWhiteMat);
    addRoadStrip(x, x + 1.8, 3.62, 0.14, markWhiteMat);
  }

  // 6. 45-Degree Load Dispersion Force Cones (3D interior cones + front-cutaway 45° stress wedges at z=+7.43)
  const loadConeGroup = new THREE.Group();
  root.add(loadConeGroup);
  const coneMat = new THREE.MeshPhysicalMaterial({
    color: PALETTE.TRUCK_ORANGE,
    emissive: PALETTE.TRUCK_ORANGE,
    emissiveIntensity: 0.35,
    transparent: true,
    opacity: 0.0,
    roughness: 0.3,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xffb366,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
  });
  const wedgeMat = new THREE.MeshBasicMaterial({
    color: PALETTE.TRUCK_ORANGE,
    transparent: true,
    opacity: 0.0,
    side: THREE.DoubleSide,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });

  // Front cutaway 45-degree trapezoidal pressure slice (visible right on the exposed strata wall!)
  const coneH = 2.02;
  const wedgeShape = new THREE.Shape();
  wedgeShape.moveTo(-0.28, 0.0);
  wedgeShape.lineTo(0.28, 0.0);
  wedgeShape.lineTo(2.15, -coneH);
  wedgeShape.lineTo(-2.15, -coneH);
  wedgeShape.closePath();
  const wedgeGeo = new THREE.ShapeGeometry(wedgeShape);

  // Build 3 axle cones + cutaway wedges (front steer, drive, rear tandem)
  const axleOffsets = [3.35, 0.85, -2.95];
  const cones = axleOffsets.map((ax) => {
    const cg = new THREE.Group();
    const frustumGeo = new THREE.CylinderGeometry(0.24, 2.05, coneH, 28, 1, true);
    const frustum = new THREE.Mesh(frustumGeo, coneMat);
    frustum.position.y = -coneH * 0.5;
    cg.add(frustum);

    // Front cutaway 45° stress projection slice pinned flush on z = +7.425m
    const wedge = new THREE.Mesh(wedgeGeo, wedgeMat);
    wedge.position.set(0, 0, 0);
    cg.add(wedge);

    // 4 concentric stress-contour bars & rings
    const rings = [];
    const bars = [];
    for (let r = 0; r < 4; r++) {
      const frac = (r + 1) / 4.3;
      const rad = lerp(0.28, 1.96, frac);
      const rg = new THREE.TorusGeometry(rad, 0.024, 8, 28);
      rg.rotateX(Math.PI / 2);
      const rm = new THREE.Mesh(rg, ringMat);
      rm.position.y = -frac * coneH;
      cg.add(rm);
      rings.push(rm);

      const barW = lerp(0.65, 3.85, frac);
      const bar = new THREE.Mesh(new THREE.BoxGeometry(barW, 0.045, 0.04), ringMat);
      bar.position.set(0, -frac * coneH, 0);
      cg.add(bar);
      bars.push(bar);
    }
    cg.position.set(ax, CROWN_BASE_Y + roadCrownDrop(3.6), 3.6);
    loadConeGroup.add(cg);
    return { group: cg, axleOffset: ax, wedge, rings, bars };
  });

  // 7. 2% Cross-Slope Drainage: U-Ditch Channels along x: -3.5..+10 (leaving x: -22..-3.5 clear for full strata cutaway!)
  const drainageGroup = new THREE.Group();
  root.add(drainageGroup);

  const uditchConcMat = new THREE.MeshStandardMaterial({
    color: PALETTE.CONCRETE,
    map: textures.concreteMap,
    roughness: 0.82,
  });
  const udXMin = -3.5;
  const udLen = xMax - udXMin; // 13.5m
  const udCx = (udXMin + xMax) * 0.5;

  const udBase = new THREE.Mesh(new THREE.BoxGeometry(udLen, 0.14, 1.1), uditchConcMat);
  udBase.position.set(udCx, 1.25, 8.02);
  udBase.receiveShadow = true;
  drainageGroup.add(udBase);

  // Solid architectural support plinth directly beneath the U-ditch so it never overhangs in mid-air
  const udPlinth = new THREE.Mesh(new THREE.BoxGeometry(udLen, 1.20, 1.16), plinthMat);
  udPlinth.position.set(udCx, 0.60, 8.02);
  udPlinth.castShadow = true;
  udPlinth.receiveShadow = true;
  drainageGroup.add(udPlinth);

  for (const dz of [7.54, 8.50]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(udLen, 0.88, 0.14), uditchConcMat);
    wall.position.set(udCx, 1.72, dz);
    wall.castShadow = true;
    wall.receiveShadow = true;
    drainageGroup.add(wall);
  }

  // Cast-iron catch-basin grates + cross culvert pipes in drainage zone
  const grateMat = new THREE.MeshStandardMaterial({
    color: 0x3b4046,
    roughness: 0.48,
    metalness: 0.78,
  });
  for (const gx of [-1.5, 3.0, 7.5]) {
    const grateFrame = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.04, 0.56), grateMat);
    grateFrame.position.set(gx, CROWN_BASE_Y + roadCrownDrop(7.15) + 0.008, 7.15);
    grateFrame.rotation.x = 0.02;
    drainageGroup.add(grateFrame);

    for (let b = -0.36; b <= 0.37; b += 0.12) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.05, 0.5), grateMat);
      bar.position.set(gx + b, CROWN_BASE_Y + roadCrownDrop(7.15) + 0.015, 7.15);
      drainageGroup.add(bar);
    }

    // Cross-culvert pipe discharging into U-ditch
    const pipeGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.65, 16, 1, true);
    pipeGeo.rotateX(Math.PI / 2);
    const pipe = new THREE.Mesh(pipeGeo, uditchConcMat);
    pipe.position.set(gx, 1.78, 7.45);
    drainageGroup.add(pipe);
  }

  // Water surfaces (subtle dark wet sheen on road + vivid cerulean U-ditch stream & slope flow ribbons)
  const wetFilmMat = new THREE.MeshPhysicalMaterial({
    color: 0x1a3852,
    roughness: 0.06,
    metalness: 0.12,
    clearcoat: 0.95,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
  });
  const waterMat = new THREE.MeshPhysicalMaterial({
    color: PALETTE.WATER_BLUE,
    emissive: 0x1a4e73,
    emissiveIntensity: 0.24,
    roughness: 0.08,
    metalness: 0.08,
    clearcoat: 0.9,
    transparent: true,
    opacity: 0.0,
  });

  // Subtle translucent wet film over road slope (lets dark asphalt texture shine through!)
  const sheetGeo = new THREE.PlaneGeometry(31.6, 6.4, 24, 8);
  sheetGeo.rotateX(-Math.PI / 2);
  const sheetMesh = new THREE.Mesh(sheetGeo, wetFilmMat);
  sheetMesh.position.set(cx, CROWN_BASE_Y + roadCrownDrop(4.15) + 0.018, 4.15);
  sheetMesh.rotation.x = 0.02;
  drainageGroup.add(sheetMesh);

  // U-ditch flowing water volume (vivid cerulean inside open channel x = -3.5 .. +10)
  const udWater = new THREE.Mesh(new THREE.BoxGeometry(udLen - 0.1, 0.48, 0.82), waterMat);
  udWater.position.set(udCx, 1.56, 8.02);
  drainageGroup.add(udWater);

  // Flowing water ribbon arrows along 2% cross-slope (instanced droplets/ribbons sliding +Z)
  const flowCount = 72;
  const flowGeo = new THREE.BoxGeometry(0.12, 0.025, 0.72);
  const flowMat = new THREE.MeshStandardMaterial({
    color: 0x62b6eb,
    emissive: 0x3e92cc,
    emissiveIntensity: 0.45,
    transparent: true,
    opacity: 0.0,
    roughness: 0.15,
  });
  const flowInst = new THREE.InstancedMesh(flowGeo, flowMat, flowCount);
  drainageGroup.add(flowInst);
  const flowSeeds = [];
  const fRng = mulberry32(991);
  for (let i = 0; i < flowCount; i++) {
    flowSeeds.push({
      x: lerp(xMin + 1, xMax - 1, fRng()),
      phase: fRng(),
      speed: 0.55 + fRng() * 0.35,
    });
  }

  // Instanced rain streaks (active only during S3)
  const rainCount = 360;
  const rainGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.72, 5);
  const rainMat = new THREE.MeshBasicMaterial({
    color: 0xcbe3f5,
    transparent: true,
    opacity: 0.0,
  });
  const rainInst = new THREE.InstancedMesh(rainGeo, rainMat, rainCount);
  drainageGroup.add(rainInst);
  const rainSeeds = [];
  const rRng = mulberry32(3177);
  for (let i = 0; i < rainCount; i++) {
    rainSeeds.push({
      x: lerp(-23, 11, rRng()),
      z: lerp(-8, 10, rRng()),
      phase: rRng(),
      speed: 14 + rRng() * 4,
    });
  }

  // Instanced tire spray mist behind sedan in S3
  const sprayCount = 48;
  const sprayGeo = new THREE.SphereGeometry(0.085, 6, 6);
  const sprayMat = new THREE.MeshBasicMaterial({
    color: 0xe3f1fa,
    transparent: true,
    opacity: 0.0,
  });
  const sprayInst = new THREE.InstancedMesh(sprayGeo, sprayMat, sprayCount);
  drainageGroup.add(sprayInst);

  const _dummy = new THREE.Object3D();

  function update({
    t = 0,
    curtainDrop = 0,
    soilLift = 0,
    aggLift = 0,
    concLift = 0,
    aspLift = 0,
    dowelHighlight = 0,
    loadDeflect = 0,
    loadX = -6,
    loadZ = 4.75,
    loadAlpha = 0,
    rainAlpha = 0,
    wetness = 0,
    waterFlowAlpha = 0,
    sprayOrigin = null, // { x, y, z }
  } = {}) {
    // Curtain drops down cleanly below plinth slot
    frontCurtain.position.y = -curtainDrop * 2.45;
    frontCurtain.visible = curtainDrop < 0.99;

    // Layer lifts + downward micro deflection on load
    soilGroup.position.y = soilLift - loadDeflect * 0.25;
    aggGroup.position.y = aggLift - loadDeflect * 0.55;
    concreteGroup.position.y = concLift - loadDeflect * 0.85;
    asphaltGroup.position.y = aspLift - loadDeflect;

    // Highlight dowel bars subtly during layer reveal
    dowelMat.emissive.setHex(0xe07a2e);
    dowelMat.emissiveIntensity = dowelHighlight * 0.65;

    // Wet asphalt transition (matte 0.86 -> glistening dark wet 0.14 + clearcoat 0.92)
    asphaltMat.roughness = lerp(0.86, 0.14, wetness);
    asphaltMat.clearcoat = lerp(0.0, 0.92, wetness);
    asphaltMat.color.setHex(0xffffff).lerp(new THREE.Color(0x98a2ac), wetness * 0.55);

    // 45-degree load dispersion cones + cutaway wall stress wedges
    loadConeGroup.visible = loadAlpha > 0.01;
    if (loadConeGroup.visible) {
      coneMat.opacity = loadAlpha * 0.32;
      ringMat.opacity = loadAlpha * 0.88;
      wedgeMat.opacity = loadAlpha * 0.44;
      const wallDZ = halfW + 0.03 - loadZ;
      cones.forEach((c, idx) => {
        c.group.position.x = loadX + c.axleOffset;
        c.group.position.y = CROWN_BASE_Y + roadCrownDrop(loadZ) + aspLift - loadDeflect;
        c.group.position.z = loadZ;
        c.wedge.position.z = wallDZ;
        c.rings.forEach((ring, ri) => {
          const pulse = ((t * 1.4 - ri * 0.22 - idx * 0.1) % 1 + 1) % 1;
          const s = 0.88 + pulse * 0.18;
          ring.scale.set(s, 1, s);
          c.bars[ri].position.z = wallDZ;
          c.bars[ri].scale.set(0.92 + pulse * 0.12, 1, 1);
        });
      });
    }

    // Drainage water & rain
    const hasWater = waterFlowAlpha > 0.01;
    wetFilmMat.opacity = waterFlowAlpha * 0.16;
    waterMat.opacity = waterFlowAlpha * 0.84;
    flowMat.opacity = waterFlowAlpha * 0.88;
    sheetMesh.visible = hasWater;
    udWater.visible = hasWater;
    flowInst.visible = hasWater;

    if (hasWater) {
      const levelScale = 0.35 + waterFlowAlpha * 0.65;
      udWater.scale.y = levelScale;
      udWater.position.y = 1.32 + 0.24 * levelScale;

      for (let i = 0; i < flowCount; i++) {
        const fs = flowSeeds[i];
        const prog = (fs.phase + t * fs.speed) % 1;
        const z = lerp(0.95, 7.35, prog);
        const y = CROWN_BASE_Y + roadCrownDrop(z) + aspLift + 0.028;
        _dummy.position.set(fs.x, y, z);
        _dummy.rotation.set(0.02, 0, 0);
        const s = Math.sin(prog * Math.PI);
        _dummy.scale.set(1, 1, 0.6 + s * 0.7);
        _dummy.updateMatrix();
        flowInst.setMatrixAt(i, _dummy.matrix);
      }
      flowInst.instanceMatrix.needsUpdate = true;
    }

    rainInst.visible = rainAlpha > 0.01;
    rainMat.opacity = rainAlpha * 0.45;
    if (rainInst.visible) {
      for (let i = 0; i < rainCount; i++) {
        const rs = rainSeeds[i];
        const fall = ((rs.phase + t * (rs.speed / 12)) % 1);
        const y = lerp(12.5, 1.5, fall);
        _dummy.position.set(rs.x - fall * 0.9, y, rs.z);
        _dummy.rotation.set(0, 0, 0.08);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();
        rainInst.setMatrixAt(i, _dummy.matrix);
      }
      rainInst.instanceMatrix.needsUpdate = true;
    }

    sprayInst.visible = Boolean(sprayOrigin) && rainAlpha > 0.05;
    sprayMat.opacity = rainAlpha * 0.55;
    if (sprayInst.visible && sprayOrigin) {
      for (let i = 0; i < sprayCount; i++) {
        const age = ((t * 3.8 + i / sprayCount) % 1);
        const side = i % 2 === 0 ? -0.82 : 0.82;
        const sx = sprayOrigin.x - 1.5 - age * 2.2;
        const sy = sprayOrigin.y + 0.08 + Math.sin(age * Math.PI) * 0.42;
        const sz = sprayOrigin.z + side + (i % 3 - 1) * 0.14 * age;
        const sc = 0.4 + age * 1.3;
        _dummy.position.set(sx, sy, sz);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.setScalar(sc * (1 - age * 0.6));
        _dummy.updateMatrix();
        sprayInst.setMatrixAt(i, _dummy.matrix);
      }
      sprayInst.instanceMatrix.needsUpdate = true;
    }
  }

  return {
    root,
    soilGroup,
    aggGroup,
    concreteGroup,
    asphaltGroup,
    drainageGroup,
    update,
  };
}
