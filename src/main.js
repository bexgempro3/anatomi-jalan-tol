import * as THREE from "three";
import { CROWN_BASE_Y, PALETTE } from "./palette.js";
import { cutawayCrownRoll, cutawaySurfaceY } from "./layout.js";
import { createProceduralTextures } from "./textures.js";
import { createLightingAndComposer } from "./lighting.js";
import { createBus, createHeroTruck, createSedan } from "./assets/vehicles.js";
import { createCutawayStage } from "./assets/pavement.js";
import { createSafetySystem } from "./assets/safety.js";
import { createViaductStage } from "./assets/viaduct.js";
import { createInterchangeStage } from "./assets/interchange.js";
import { FILM_DURATION, TIMELINE_EVENTS, evaluateTimeline } from "./timeline.js";
import { createOverlayRenderer, parseVtt } from "./overlay.js";

const WIDTH = 1280;
const HEIGHT = 720;

const webglCanvas = document.getElementById("gl");
const hudCanvas = document.getElementById("hud");

const renderer = new THREE.WebGLRenderer({
  canvas: webglCanvas,
  antialias: true,
  powerPreference: "high-performance",
});
renderer.setSize(WIDTH, HEIGHT, false);
renderer.setPixelRatio(1);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.04;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, WIDTH / HEIGHT, 0.1, 260);

const params = new URLSearchParams(location.search);
const enableGtao = params.get("gtao") !== "0";

const { composer, updateAtmosphere } = createLightingAndComposer(renderer, scene, camera, {
  width: WIDTH,
  height: HEIGHT,
  enableGtao,
});

const textures = createProceduralTextures();

// Studio floor catcher below all travertine plinths (y = -2.2m)
const studioFloor = new THREE.Mesh(
  new THREE.PlaneGeometry(360, 360),
  new THREE.MeshStandardMaterial({
    color: PALETTE.STUDIO_FLOOR,
    roughness: 0.92,
    metalness: 0.0,
  })
);
studioFloor.rotation.x = -Math.PI / 2;
studioFloor.position.set(40, -2.21, 0);
studioFloor.receiveShadow = true;
scene.add(studioFloor);

// Build Stage A, Stage B, Stage C
const stageA = new THREE.Group();
const cutaway = createCutawayStage(textures);
const safety = createSafetySystem(textures);
stageA.add(cutaway.root, safety.root);
scene.add(stageA);

// Stage A active vehicles
const aTruck = createHeroTruck(textures);
const aSedanA = createSedan(PALETTE.CAR_SILVER);
const aSedanB = createSedan(PALETTE.CAR_SLATE);
const aSedanC = createSedan(PALETTE.CAR_BLUE);
stageA.add(aTruck.root, aSedanA.root, aSedanB.root, aSedanC.root);

const stageB = new THREE.Group();
const viaduct = createViaductStage(textures);
stageB.add(viaduct.root);
const bTruck = createHeroTruck(textures);
const bSedanTop = createSedan(PALETTE.CAR_SILVER);
const bSedanCity = createSedan(PALETTE.CAR_BLUE);
stageB.add(bTruck.root, bSedanTop.root, bSedanCity.root);
scene.add(stageB);

const stageC = new THREE.Group();
const interchange = createInterchangeStage(textures);
stageC.add(interchange.root);
scene.add(stageC);

// Neutral Studio Asset QA Group (for window.renderAsset(asset, view))
const assetStage = new THREE.Group();
assetStage.visible = false;
scene.add(assetStage);

const assetPedestal = new THREE.Mesh(
  new THREE.CylinderGeometry(7.5, 7.8, 0.6, 48),
  new THREE.MeshStandardMaterial({
    color: PALETTE.PLINTH_TRAVERTINE,
    map: textures.travertineMap,
    roughness: 0.7,
  })
);
assetPedestal.position.y = -0.3;
assetPedestal.receiveShadow = true;
assetStage.add(assetPedestal);

const assetObjects = {
  heroTruck: (() => {
    const g = new THREE.Group();
    const t = createHeroTruck(textures);
    g.add(t.root);
    return g;
  })(),
  cutawayBlock: (() => {
    const g = new THREE.Group();
    const p = createCutawayStage(textures);
    p.update({
      t: 14.0,
      curtainDrop: 1.0,
      soilLift: 0,
      aggLift: 0.35,
      concLift: 0.78,
      aspLift: 1.24,
      dowelHighlight: 0.7,
    });
    g.add(p.root);
    g.position.set(6, 0, 0); // center Stage A (x=-6) at origin
    return g;
  })(),
  boxGirderUnit: (() => {
    const g = new THREE.Group();
    const v = createViaductStage(textures);
    v.update({ segSlide: 1.0, peelOpen: 1.0, tendonPulse: 0.7 });
    g.add(v.root);
    g.position.set(-24, 0, 0); // center cutaway pier/girder span around origin
    return g;
  })(),
  safetyBarrier: (() => {
    const g = new THREE.Group();
    const s = createSafetySystem(textures);
    s.update({ flexCenterX: -6, flexAmount: 0.16, studPulseX: -6 });
    const slabMat = new THREE.MeshStandardMaterial({ color: PALETTE.ASPHALT, map: textures.asphaltMap, roughness: 0.85 });
    for (const side of [-1, 1]) {
      const halfSlab = new THREE.Mesh(new THREE.BoxGeometry(32, 0.3, 7.6), slabMat);
      halfSlab.position.set(-6, CROWN_BASE_Y - 0.15 - 0.02 * 3.8, side * 3.8);
      halfSlab.rotation.x = side * 0.02;
      halfSlab.receiveShadow = true;
      g.add(halfSlab);

      const line = new THREE.Mesh(
        new THREE.BoxGeometry(32, 0.01, 0.14),
        new THREE.MeshStandardMaterial({ color: PALETTE.MARK_WHITE, polygonOffset: true, polygonOffsetFactor: -1 })
      );
      line.position.set(-6, CROWN_BASE_Y - 0.02 * 6.45 + 0.008, side * 6.45);
      line.rotation.x = side * 0.02;
      g.add(line);
    }
    g.add(s.root);
    g.position.set(6, -CROWN_BASE_Y + 0.02, 0);
    return g;
  })(),
};

for (const obj of Object.values(assetObjects)) {
  obj.visible = false;
  assetStage.add(obj);
}

// Overlay (loaded with subtitles.vtt before setting window.READY)
let overlay = null;

function applyVehicleState(inst, cfg, baseSurfaceYFn) {
  inst.root.visible = cfg.visible;
  if (!cfg.visible) return;
  const y = baseSurfaceYFn(cfg.z);
  inst.root.position.set(cfg.x, y, cfg.z);
  inst.root.rotation.set(cutawayCrownRoll(cfg.z) + (cfg.roll || 0), cfg.yaw || 0, cfg.pitch || 0);
  inst.update({ dist: cfg.dist || 0, bounce: cfg.bounce || 0 });
}

window.DUR = FILM_DURATION;
window.EV = TIMELINE_EVENTS;

window.render = function (t) {
  assetStage.visible = false;
  studioFloor.visible = true;

  const state = evaluateTimeline(t);
  stageA.visible = state.showStageA;
  stageB.visible = state.showStageB;
  stageC.visible = state.showStageC;

  if (state.showStageA) {
    cutaway.update({ t, ...state.cutaway });
    safety.update(state.safety);

    const roadYFn = (z) => cutawaySurfaceY(z, state.cutaway.aspLift, state.cutaway.loadDeflect);
    applyVehicleState(aTruck, state.vehicles.aTruck, roadYFn);
    applyVehicleState(aSedanA, state.vehicles.aSedanA, roadYFn);
    applyVehicleState(aSedanB, state.vehicles.aSedanB, roadYFn);
    applyVehicleState(aSedanC, state.vehicles.aSedanC, roadYFn);
  }

  if (state.showStageB) {
    viaduct.update(state.viaduct);
    const deckY = viaduct.deckTopY + 0.07;

    bTruck.root.visible = state.vehicles.bTruck.visible;
    if (bTruck.root.visible) {
      bTruck.root.position.set(state.vehicles.bTruck.x, deckY, state.vehicles.bTruck.z);
      bTruck.root.rotation.set(0, 0, 0);
      bTruck.update({ dist: state.vehicles.bTruck.dist, bounce: state.vehicles.bTruck.bounce });
    }

    bSedanTop.root.visible = state.vehicles.bSedanTop.visible;
    if (bSedanTop.root.visible) {
      bSedanTop.root.position.set(state.vehicles.bSedanTop.x, deckY, state.vehicles.bSedanTop.z);
      bSedanTop.root.rotation.set(0, 0, 0);
      bSedanTop.update({ dist: state.vehicles.bSedanTop.dist, bounce: state.vehicles.bSedanTop.bounce });
    }

    bSedanCity.root.visible = state.vehicles.bSedanCity.visible;
    if (bSedanCity.root.visible) {
      bSedanCity.root.position.set(state.vehicles.bSedanCity.x, 0.12, state.vehicles.bSedanCity.z);
      bSedanCity.root.rotation.set(0, state.vehicles.bSedanCity.yaw, 0);
      bSedanCity.update({ dist: state.vehicles.bSedanCity.dist });
    }
  }

  if (state.showStageC) {
    interchange.update(t);
  }

  camera.fov = state.camera.fov;
  camera.position.set(state.camera.pos[0], state.camera.pos[1], state.camera.pos[2]);
  camera.lookAt(state.camera.look[0], state.camera.look[1], state.camera.look[2]);
  camera.updateProjectionMatrix();

  updateAtmosphere(state.atmosphere);
  composer.render();

  if (overlay) {
    overlay.renderOverlay(t, state, camera);
  }
};

/**
 * Neutral studio Asset QA renderer for Look-Dev inspection:
 * window.renderAsset(asset, view) with views: front, three-quarter, side, detail
 */
window.renderAsset = function (assetName, view = "three-quarter") {
  stageA.visible = false;
  stageB.visible = false;
  stageC.visible = false;
  studioFloor.visible = true;
  assetStage.visible = true;

  for (const [k, obj] of Object.entries(assetObjects)) {
    obj.visible = k === assetName;
  }

  const presets = {
    heroTruck: {
      radius: 10,
      center: [0, 1.8, 0],
      views: {
        front: { pos: [11.5, 2.2, 0.0], look: [0, 1.7, 0], fov: 35 },
        "three-quarter": { pos: [8.8, 4.2, 8.6], look: [0.3, 1.7, 0], fov: 36 },
        side: { pos: [0.0, 2.0, 12.2], look: [0.0, 1.8, 0], fov: 34 },
        detail: { pos: [5.4, 2.2, 3.6], look: [3.2, 1.75, 0.4], fov: 32 },
      },
    },
    cutawayBlock: {
      radius: 20,
      center: [-5, 2.0, 2],
      views: {
        front: { pos: [-5, 4.4, 18.5], look: [-5, 2.1, 3.0], fov: 44 },
        "three-quarter": { pos: [7.5, 6.8, 17.5], look: [-5, 2.1, 1.5], fov: 42 },
        side: { pos: [12.5, 3.6, 8.8], look: [-5, 2.0, 2.5], fov: 42 },
        detail: { pos: [-1.5, 3.1, 12.2], look: [-5.5, 2.0, 7.2], fov: 36 },
      },
    },
    boxGirderUnit: {
      radius: 22,
      center: [0, 5.5, 0],
      views: {
        front: { pos: [0, 6.2, 18.0], look: [0, 5.2, 0], fov: 42 },
        "three-quarter": { pos: [-15.5, 9.8, 16.5], look: [0, 5.2, 0], fov: 42 },
        side: { pos: [20.5, 5.8, 8.5], look: [0, 5.2, 0], fov: 40 },
        detail: { pos: [8.0, 10.6, 5.5], look: [8.0, 9.25, 0.8], fov: 28 },
      },
    },
    safetyBarrier: {
      radius: 16,
      center: [0, 0.6, 2],
      views: {
        front: { pos: [0, 2.4, 15.0], look: [0, 0.5, 3.5], fov: 40 },
        "three-quarter": { pos: [11.5, 3.8, 13.5], look: [0, 0.6, 3.5], fov: 38 },
        side: { pos: [16.5, 1.8, 3.6], look: [0, 0.5, 3.5], fov: 35 },
        detail: { pos: [-4.5, 1.5, 10.5], look: [0, 0.6, 6.8], fov: 30 },
      },
    },
  };

  const spec = presets[assetName] || presets.heroTruck;
  const v = spec.views[view] || spec.views["three-quarter"];
  assetPedestal.visible = assetName === "heroTruck";

  camera.fov = v.fov;
  camera.position.set(v.pos[0], v.pos[1], v.pos[2]);
  camera.lookAt(v.look[0], v.look[1], v.look[2]);
  camera.updateProjectionMatrix();

  updateAtmosphere({
    rain: 0,
    warmth: 0,
    focusX: spec.center[0],
    focusY: spec.center[1],
    focusZ: spec.center[2],
    shadowRadius: spec.radius,
  });
  composer.render();

  if (overlay) {
    overlay.renderOverlay(10, { callouts: [], showSubtitles: false }, camera);
  }
};

async function init() {
  await document.fonts.ready;
  let cues = [];
  try {
    const res = await fetch("audio/subtitles.vtt");
    if (res.ok) cues = parseVtt(await res.text());
  } catch (e) {
    console.warn("VTT load warning:", e);
  }
  overlay = createOverlayRenderer(hudCanvas, cues);
  window.render(0);
  window.READY = true;
}

init();
