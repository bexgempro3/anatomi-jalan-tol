import {
  clamp,
  easeInOutCubic,
  easeOutCubic,
  invLerp,
  lerp,
  smoothstep,
  springImpulse,
  springStep,
} from "./prng.js";
import { CROWN_BASE_Y } from "./palette.js";
import { roadCrownDrop } from "./layout.js";

export const FILM_DURATION = 90.0;

/**
 * Complete action & sound-cue timeline synced to audio/subtitles.vtt.
 * Exported to window.EV via events.mjs for audio/mix.py.
 */
export const TIMELINE_EVENTS = [
  { t: 0.40, type: "S1_TITLE_IN", v: 0.55, pan: 0.0 },
  { t: 1.35, type: "S1_TRUCK_PASS", v: 0.90, pan: -0.15 },
  { t: 4.35, type: "S1_CUTAWAY_OPEN", v: 0.95, pan: 0.0 },

  { t: 5.45, type: "S2_LAYERS_LIFT", v: 0.85, pan: 0.0 },
  { t: 12.40, type: "S2_DOWEL_HIGHLIGHT", v: 0.75, pan: 0.1 },
  { t: 15.30, type: "S2_LAYERS_CLOSE", v: 0.92, pan: 0.0 },
  { t: 17.10, type: "S2_LOAD_CONE_1", v: 1.0, pan: -0.2 },
  { t: 19.35, type: "S2_LOAD_CONE_2", v: 0.95, pan: 0.2 },

  { t: 22.35, type: "S3_RAIN_ON", v: 0.85, pan: 0.0 },
  { t: 25.85, type: "S3_WATER_FLOW", v: 0.90, pan: 0.25 },
  { t: 28.60, type: "S3_CAR_SPLASH", v: 0.95, pan: 0.15 },
  { t: 32.35, type: "S3_RAIN_OFF", v: 0.65, pan: 0.0 },

  { t: 34.10, type: "S4_RUMBLE_HIT", v: 0.95, pan: 0.3 },
  { t: 38.40, type: "S4_NJ_DEFLECT", v: 0.92, pan: -0.25 },
  { t: 41.35, type: "S4_GUARDRAIL_FLEX", v: 1.0, pan: 0.35 },

  { t: 45.45, type: "S5_PIER_REVEAL", v: 0.75, pan: 0.0 },
  { t: 50.40, type: "S5_GIRDER_LOCK_1", v: 0.95, pan: 0.1 },
  { t: 52.55, type: "S5_GIRDER_LOCK_2", v: 0.85, pan: -0.1 },
  { t: 54.85, type: "S5_PRESTRESS_TENSION", v: 0.95, pan: 0.0 },

  { t: 59.35, type: "S6_THERMAL_EXPAND", v: 0.80, pan: 0.0 },
  { t: 65.85, type: "S6_JOINT_THUMP_1", v: 0.95, pan: 0.05 },
  { t: 67.65, type: "S6_JOINT_THUMP_2", v: 1.0, pan: -0.05 },

  { t: 70.45, type: "S7_INTERCHANGE_REVEAL", v: 0.92, pan: 0.0 },
  { t: 76.20, type: "S7_GANTRY_PASS", v: 0.85, pan: 0.15 },

  { t: 83.65, type: "S8_END_TITLE", v: 0.65, pan: 0.0 },
];

function lerpVec(a, b, u) {
  return [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
}

/**
 * Pure deterministic choreographer: maps timestamp t (seconds) to camera pose,
 * stage visibility, vehicle transforms, physics deformations, lighting params, and callouts.
 */
export function evaluateTimeline(t) {
  // Default Stage Visibility
  const showStageA = t < 46.2;
  const showStageB = t >= 44.0 && t < 70.35;
  const showStageC = t >= 70.35;

  // Defaults for Stage A Cutaway
  let curtainDrop = 0;
  let soilLift = 0;
  let aggLift = 0;
  let concLift = 0;
  let aspLift = 0;
  let dowelHighlight = 0;
  let loadDeflect = 0;
  let loadX = -6;
  let loadAlpha = 0;
  let rainAlpha = 0;
  let wetness = 0;
  let waterFlowAlpha = 0;
  let sprayOrigin = null;

  // Stage A Safety
  let flexCenterX = -4;
  let flexAmount = 0;
  let studPulseX = -999;

  // Stage B Viaduct & Joint
  let segSlide = 1;
  let peelOpen = 0;
  let tendonPulse = 0;
  let thermalExpand = 0;
  let bearingSquash = 0;

  // Atmosphere
  let rain = 0;
  let warmth = 0;
  let sunAzimuthShift = 0;
  let focus = [-5, 2, 0];
  let shadowRadius = 24;

  // Camera
  let camPos = [-13, 6.8, 17.5];
  let camLook = [-5, 2.1, 0];
  let fov = 40;

  // Vehicles (Stage A & B)
  // aTruck, aSedanFast (inner +Z), aSedanOuter (outer +Z), aSedanOpp (far -Z)
  const aTruck = { visible: false, x: -25, z: 4.75, yaw: 0, roll: 0, pitch: 0, bounce: 0, dist: 0 };
  const aSedanA = { visible: false, x: -25, z: 2.15, yaw: 0, roll: 0, pitch: 0, bounce: 0, dist: 0 };
  const aSedanB = { visible: false, x: 12, z: -2.15, yaw: Math.PI, roll: 0, pitch: 0, bounce: 0, dist: 0 };
  const aSedanC = { visible: false, x: -25, z: 4.95, yaw: 0, roll: 0, pitch: 0, bounce: 0, dist: 0 };

  const bTruck = { visible: false, x: 10, z: 2.2, yaw: 0, roll: 0, pitch: 0, bounce: 0, dist: 0 };
  const bSedanTop = { visible: false, x: 10, z: 2.2, yaw: 0, roll: 0, pitch: 0, bounce: 0, dist: 0 };
  const bSedanCity = { visible: false, x: 32, z: -12, yaw: -Math.PI / 2, roll: 0, pitch: 0, bounce: 0, dist: 0 };

  const callouts = [];

  // =========================================================================
  // S1: 0.00 - 5.15s | Hook: Wide diorama + Truck pass + Curtain drops open
  // =========================================================================
  if (t < 5.15) {
    const u = invLerp(0, 5.15, t);
    const dropU = easeInOutCubic(invLerp(4.25, 5.10, t));
    curtainDrop = dropU;

    // Dolly smoothly from 3/4 wide along road toward cutaway center while pitching slightly down
    camPos = lerpVec([-14.5, 6.9, 17.0], [-4.5, 5.2, 16.2], easeInOutCubic(u));
    camLook = lerpVec([-6.0, 2.2, 0.0], [-5.2, 1.5, 1.8], easeInOutCubic(u));
    fov = lerp(42, 46, u);
    focus = [-5, 2, 0];
    shadowRadius = 24;

    // Hero truck drives smoothly past from x=-15 to +9.5
    aTruck.visible = true;
    aTruck.x = lerp(-15.0, 9.5, invLerp(0, 5.15, t));
    aTruck.z = 4.75;
    aTruck.dist = aTruck.x + 25;

    // Opposite sedan cruising westbound
    aSedanB.visible = true;
    aSedanB.x = lerp(9.0, -19.0, invLerp(0, 5.15, t));
    aSedanB.z = -2.25;
    aSedanB.dist = 20 - aSedanB.x;

    // Fast lane silver sedan overtaking gently
    aSedanA.visible = true;
    aSedanA.x = lerp(-20.0, 6.0, invLerp(0.3, 5.15, t));
    aSedanA.z = 2.15;
    aSedanA.dist = aSedanA.x + 25;
  }

  // =========================================================================
  // S2: 5.15 - 22.00s | 4-Layer Lift + Dowel Bars + 45° Load Dispersion Cone
  // =========================================================================
  else if (t < 22.0) {
    curtainDrop = 1.0;
    const uCam = easeInOutCubic(invLerp(5.15, 21.5, t));
    // Side-oblique cutaway framing centered on pure cutaway showcase zone (x: -20 .. -4)
    camPos = lerpVec([-4.5, 5.2, 16.2], [-10.8, 4.1, 15.6], smoothstep(5.15, 12.0, t));
    camLook = lerpVec([-5.2, 1.5, 1.8], [-11.5, 2.05, 3.2], smoothstep(5.15, 12.0, t));
    if (t > 15.5) {
      const pu = smoothstep(15.5, 21.8, t);
      camPos = lerpVec([-10.8, 4.1, 15.6], [-8.8, 3.45, 13.8], pu);
      camLook = lerpVec([-11.5, 2.05, 3.2], [-9.2, 1.45, 4.4], pu);
    }
    fov = lerp(46, 48, uCam);
    focus = [-11, 1.8, 2];
    shadowRadius = 21;

    // Staggered architectural layer lift (5.4s .. 14.8s), then lock shut (15.1s .. 16.4s)
    const liftEnvelope = (t0, t1) => {
      const up = springStep(t - t0, 10, 0.85);
      const down = t > 15.1 ? easeInOutCubic(invLerp(15.1, 16.35, t)) : 0;
      return clamp(up * (1 - down), 0, 1);
    };

    soilLift = 0.0; // subgrade anchored on plinth
    aggLift = 0.55 * liftEnvelope(8.6, 15.1);
    concLift = 1.18 * liftEnvelope(10.6, 15.1);
    aspLift = 1.84 * liftEnvelope(13.0, 15.1);
    dowelHighlight = smoothstep(11.6, 12.6, t) * (1 - smoothstep(14.8, 15.6, t));

    // Callouts pinned well inside safe horizontal margins on the open cutaway face (x: -17..-6)
    if (t >= 6.0 && t <= 15.4) {
      const cA = (t0, t1) => smoothstep(t0, t0 + 0.4, t) * (1 - smoothstep(t1 - 0.35, t1, t));
      callouts.push(
        { world: [-15.2, 0.62 + soilLift, 7.35], dx: 42, dy: 18, label: "TANAH DASAR", alpha: cA(6.0, 15.2) },
        { world: [-12.5, 1.48 + aggLift, 7.35], dx: 44, dy: 14, label: "AGREGAT BATU PECAH", alpha: cA(9.2, 15.2) },
        { world: [-10.0, 1.94 + concLift, 7.35], dx: -44, dy: -18, label: "BETON + DOWEL", alpha: cA(11.4, 15.3) },
        { world: [-7.5, 2.22 + aspLift, 7.35], dx: 42, dy: -22, label: "LAPIS AUS ASPAL", alpha: cA(13.4, 15.3) }
      );
    }

    // Hero truck crosses right after layers lock back down (16.4 .. 22.0s)
    if (t >= 16.0) {
      aTruck.visible = true;
      aTruck.x = lerp(-16.0, 5.5, invLerp(16.0, 22.0, t));
      aTruck.z = 4.75;
      aTruck.dist = 30 + aTruck.x;

      loadX = aTruck.x;
      loadAlpha = smoothstep(16.6, 17.5, t) * (1 - smoothstep(21.2, 22.0, t));
      // Subtle elastic compression under heavy axles
      const p1 = springImpulse(t - 17.15, 16, 0.65);
      const p2 = springImpulse(t - 19.35, 16, 0.65);
      loadDeflect = Math.max(0, (p1 + p2) * 0.045) + loadAlpha * 0.018;
      aTruck.bounce = -loadDeflect * 0.5;

      if (loadAlpha > 0.15) {
        callouts.push({
          world: [loadX + 0.85, 1.25, 4.75],
          dx: 54,
          dy: -24,
          label: "SEBARAN BEBAN 45°",
          alpha: loadAlpha,
        });
      }
    }

    // Distant background car in far lane so world stays alive even while foreground layers lift
    aSedanB.visible = true;
    aSedanB.x = lerp(11.0, -21.0, ((t - 5.15) / 8.0) % 1);
    aSedanB.z = -4.2;
    aSedanB.dist = 40 - aSedanB.x;
  }

  // =========================================================================
  // S3: 22.00 - 33.00s | 2% Cross-Slope & Rain Drainage to U-Ditch
  // =========================================================================
  else if (t < 33.0) {
    curtainDrop = 1.0;
    const u = invLerp(22.0, 33.0, t);

    // Phase 1 (22.0..25.8): low crown-level shot revealing 2% lateral tilt
    // Phase 2 (25.8..33.0): crane high enough to look straight down into rushing U-ditch water!
    const panP = smoothstep(25.6, 29.0, t);
    camPos = lerpVec([-16.8, 3.15, 3.6], [5.4, 5.15, 13.0], panP);
    camLook = lerpVec([1.5, 2.35, 2.8], [2.2, 1.72, 7.95], panP);
    fov = lerp(62, 48, panP);

    rain = smoothstep(22.2, 23.6, t) * (1 - smoothstep(32.0, 33.0, t));
    rainAlpha = rain;
    wetness = smoothstep(22.5, 24.4, t) * (1 - smoothstep(32.4, 33.0, t) * 0.4);
    waterFlowAlpha = smoothstep(24.6, 26.2, t) * (1 - smoothstep(32.2, 33.0, t));

    focus = [2, 2, 4];
    shadowRadius = 20;

    // Silver sedan starts cleanly ahead of camPos (-16.8) and sweeps through wet spray
    aSedanA.visible = true;
    aSedanA.x = lerp(-12.2, 11.5, invLerp(22.0, 32.4, t));
    aSedanA.z = 4.65;
    aSedanA.dist = 60 + aSedanA.x;
    sprayOrigin = {
      x: aSedanA.x,
      y: CROWN_BASE_Y + roadCrownDrop(aSedanA.z),
      z: aSedanA.z,
    };

    // Counter-lane blue sedan
    aSedanB.visible = true;
    aSedanB.x = lerp(11.0, -21.0, invLerp(22.2, 31.8, t));
    aSedanB.z = -2.4;
    aSedanB.dist = 80 - aSedanB.x;

    if (t >= 25.4 && t <= 32.0) {
      const ca = smoothstep(25.4, 26.0, t) * (1 - smoothstep(31.4, 32.0, t));
      callouts.push(
        { world: [1.5, CROWN_BASE_Y - 0.06, 4.2], dx: -44, dy: -36, label: "KEMIRINGAN 2.0%", color: "#3E92CC", alpha: ca },
        { world: [3.2, 1.68, 8.05], dx: 46, dy: 14, label: "SALURAN U-DITCH", color: "#3E92CC", alpha: ca * smoothstep(26.5, 27.5, t) }
      );
    }
  }

  // =========================================================================
  // S4: 33.00 - 45.00s | Safety Geometry: Rumble Strip, NJ Median, W-Beam
  // =========================================================================
  else if (t < 45.0) {
    curtainDrop = 1.0;
    wetness = Math.max(0, 0.55 * (1 - smoothstep(33.0, 35.5, t)));
    focus = [-5, 2.5, 2];
    shadowRadius = 20;

    // Beat 4A (33.0..37.8): Rumble strip tracking at z=+6.18
    // Beat 4B (37.8..41.0): NJ concrete median deflection at z=0..+1.3
    // Beat 4C (41.0..45.0): W-beam guardrail flex at z=+7.02
    if (t < 37.8) {
      const u = invLerp(33.0, 37.8, t);
      aSedanA.visible = true;
      aSedanA.x = lerp(-15.5, 3.5, u);
      // Drifts onto rumble strip (z = 5.34 -> right tires at 6.18) around u=0.25..0.65 then recovers
      const drift = Math.sin(clamp(invLerp(0.15, 0.85, u), 0, 1) * Math.PI);
      aSedanA.z = 4.85 + drift * 0.52;
      aSedanA.yaw = -Math.cos(clamp(invLerp(0.15, 0.85, u), 0, 1) * Math.PI) * 0.045 * (drift > 0.05 ? 1 : 0);
      // Rumble micro vibration
      const rumbleVibe = drift > 0.45 ? Math.sin(t * 72) * 0.018 : 0;
      aSedanA.bounce = rumbleVibe;
      aSedanA.dist = 90 + aSedanA.x;
      studPulseX = aSedanA.x;

      camPos = [aSedanA.x - 5.8, 3.45, 9.6];
      camLook = [aSedanA.x + 1.5, 2.55, 5.6];
      fov = 38;

      if (t >= 34.0 && t <= 37.4) {
        callouts.push({
          world: [aSedanA.x + 1.4, CROWN_BASE_Y - 0.1, 6.18],
          dx: 38,
          dy: -34,
          label: "RUMBLE STRIP",
          alpha: smoothstep(34.0, 34.4, t) * (1 - smoothstep(37.0, 37.4, t)),
        });
      }
    } else if (t < 41.0) {
      const u = invLerp(37.8, 41.0, t);
      aSedanC.visible = true;
      aSedanC.x = lerp(-12.5, 4.5, u);
      // Inner lane sedan drifts left toward NJ median (center z=2.0 -> 1.24 so left tire rides lower 55° toe at z=0.40)
      const graze = Math.sin(clamp(invLerp(0.1, 0.9, u), 0, 1) * Math.PI);
      aSedanC.z = 2.05 - graze * 0.80;
      aSedanC.roll = -graze * 0.055; // inner wheel climbs slightly onto NJ lower slope
      aSedanC.bounce = graze * 0.04;
      aSedanC.dist = 100 + aSedanC.x;
      studPulseX = aSedanC.x;

      camPos = [aSedanC.x + 6.5, 3.65, 3.8];
      camLook = [aSedanC.x + 0.5, 2.75, 0.3];
      fov = 38;

      if (t >= 38.2 && t <= 40.7) {
        callouts.push({
          world: [aSedanC.x - 0.5, CROWN_BASE_Y + 0.72, 0.0],
          dx: -48,
          dy: -32,
          label: "MEDIAN NEW JERSEY",
          alpha: smoothstep(38.2, 38.5, t) * (1 - smoothstep(40.4, 40.7, t)),
        });
      }
    } else {
      const u = invLerp(41.0, 45.0, t);
      aSedanA.visible = true;
      aSedanA.x = lerp(-17.0, -2.0, u);
      // Outer sedan grazes W-beam guardrail cleanly around x = -11.0 without rail penetration
      const hitCenter = 0.36;
      const graze = Math.exp(-Math.pow((u - hitCenter) / 0.24, 2));
      aSedanA.z = 4.92 + graze * 0.72; // right bumper cleanly meets inner rail face
      aSedanA.yaw = u < hitCenter ? -0.048 * graze : 0.058 * graze;
      aSedanA.dist = 120 + aSedanA.x;

      // Guardrail elastic spring flex & rebound at x = -11.2 (clear of U-ditch zone!)
      flexCenterX = -11.2;
      flexAmount = Math.max(-0.04, springImpulse(t - 41.95, 16, 0.42) * 0.34);
      studPulseX = aSedanA.x;

      camPos = [-17.5, 4.1, 11.8];
      camLook = [-10.5, 2.8, 6.4];
      fov = 40;

      if (t >= 41.3 && t <= 44.5) {
        callouts.push({
          world: [-11.2, CROWN_BASE_Y + 0.65, 7.02],
          dx: 42,
          dy: -38,
          label: "GUARDRAIL W-BEAM",
          alpha: smoothstep(41.3, 41.7, t) * (1 - smoothstep(44.1, 44.5, t)),
        });
      }
    }

    // Background truck on opposite side
    aTruck.visible = true;
    aTruck.x = lerp(10.0, -21.0, invLerp(33.0, 45.0, t));
    aTruck.z = -3.6;
    aTruck.yaw = Math.PI;
    aTruck.dist = 140 - aTruck.x;
  }

  // =========================================================================
  // S5: 45.00 - 58.85s | Elevated Box Girder Viaduct, Piers & Prestress Tendons
  // =========================================================================
  else if (t < 58.85) {
    focus = [25, 6.5, 0];
    shadowRadius = 24;

    // 45.0..50.2: Low-angle crane-up from pile cap up octagonal columns to hammerhead pier cap
    // 50.2..58.85: Frame hollow box girder assembly + front peel + parabolic tendon cables
    if (t < 50.2) {
      const u = easeInOutCubic(invLerp(45.0, 50.2, t));
      camPos = lerpVec([13.2, 1.85, 11.5], [16.8, 7.35, 12.2], u);
      camLook = lerpVec([19.5, 2.8, 0.0], [23.8, 7.65, 0.5], u);
      fov = lerp(34, 38, u);
      segSlide = 0.0;
      peelOpen = 0.0;
    } else {
      const u = easeInOutCubic(invLerp(50.2, 58.85, t));
      camPos = lerpVec([16.8, 7.35, 12.2], [24.2, 8.65, 15.8], smoothstep(50.2, 54.5, t));
      camLook = lerpVec([23.8, 7.65, 0.5], [24.4, 8.65, 0.8], smoothstep(50.2, 54.5, t));
      fov = 42;

      // Segment slides cleanly into lock (50.35 .. 52.3s)
      segSlide = springStep(t - 50.35, 9.5, 0.82);
      // Front web peels smoothly upward to expose parabolic prestress cables (52.4 .. 54.2s)
      peelOpen = easeInOutCubic(invLerp(52.4, 54.2, t));
      // Tendons pulse taut as heavy truck passes overhead (54.8 .. 58.6s)
      tendonPulse = smoothstep(54.5, 55.3, t) * (0.65 + 0.35 * Math.sin((t - 54.8) * 6.5));
    }

    // Hero truck drives overhead on intact rear viaduct lane (z = -1.75m, solidly supported!)
    if (t >= 53.8) {
      bTruck.visible = true;
      bTruck.x = lerp(11.0, 38.0, invLerp(53.8, 58.85, t));
      bTruck.z = -1.75;
      bTruck.dist = 160 + bTruck.x;
      bearingSquash = Math.exp(-Math.pow((bTruck.x - 24) / 8, 2)) * 0.65;
    }

    // City avenue sedan below viaduct keeps underpass alive
    bSedanCity.visible = true;
    bSedanCity.x = 32.0;
    bSedanCity.z = lerp(-13.5, 13.5, invLerp(45.0, 58.85, t));
    bSedanCity.yaw = -Math.PI / 2;
    bSedanCity.dist = 40 + bSedanCity.z;

    if (t >= 46.2 && t <= 49.8) {
      callouts.push({
        world: [19.5, 6.2, 2.2],
        dx: 48,
        dy: -24,
        label: "PIER & HAMMERHEAD",
        alpha: smoothstep(46.2, 46.6, t) * (1 - smoothstep(49.4, 49.8, t)),
      });
    }
    if (t >= 54.6 && t <= 58.4) {
      callouts.push({
        world: [24.5, 7.75, 2.3],
        dx: 48,
        dy: 28,
        label: "KABEL PRATEGANG",
        alpha: smoothstep(54.6, 55.0, t) * (1 - smoothstep(58.0, 58.4, t)),
      });
    }
  }

  // =========================================================================
  // S6: 58.85 - 70.35s | Macro Finger Expansion Joint & Rhythmic "Duk-Duk"
  // =========================================================================
  else if (t < 70.35) {
    segSlide = 1.0;
    peelOpen = 0.0;
    focus = [32, 9.2, 1.5];
    shadowRadius = 11;

    // Macro telephoto framing cleanly capturing wheel + interlocking steel teeth
    const glide = smoothstep(58.85, 69.5, t);
    camPos = lerpVec([28.4, 10.75, 5.9], [28.8, 10.25, 5.4], glide);
    camLook = lerpVec([32.0, 9.26, 0.8], [32.05, 9.40, 1.65], glide);
    fov = 28; // crisp ~75mm telephoto macro

    // Thermal expansion cycle: warms up smoothly (59.3..63.2) then cools slightly
    const heatCycle = Math.sin(clamp(invLerp(59.3, 64.5, t), 0, 1) * Math.PI);
    warmth = heatCycle * 0.92;
    sunAzimuthShift = heatCycle * 0.65;
    thermalExpand = heatCycle * 0.95;

    // Sedan crosses finger joint at t = 65.85s -> front & rear axle thumps!
    if (t >= 63.6 && t <= 67.2) {
      bSedanTop.visible = true;
      bSedanTop.x = lerp(22.0, 44.0, invLerp(63.6, 67.2, t));
      bSedanTop.z = 2.0;
      bSedanTop.dist = 200 + bSedanTop.x;
      // Front axle at +1.34 hits x=32 -> t~65.85; rear axle -1.32 hits ~66.22
      const j1 = springImpulse(t - 65.85, 28, 0.55);
      const j2 = springImpulse(t - 66.22, 28, 0.55);
      bSedanTop.bounce = -(j1 + j2) * 0.06;
    }

    // Hero truck crosses finger joint at t = 67.65s -> heavy multi-axle thumps!
    if (t >= 66.2 && t <= 70.2) {
      bTruck.visible = true;
      bTruck.x = lerp(21.0, 44.0, invLerp(66.2, 70.2, t));
      bTruck.z = 2.15;
      bTruck.dist = 240 + bTruck.x;
      const t1 = springImpulse(t - 67.65, 24, 0.52);
      const t2 = springImpulse(t - 68.08, 24, 0.52);
      const t3 = springImpulse(t - 68.75, 24, 0.52);
      const comp = t1 + t2 + t3;
      bTruck.bounce = -comp * 0.075;
      bearingSquash = clamp(Math.abs(comp) * 0.85, 0, 1);
    }

    if (t >= 60.0 && t <= 68.8) {
      callouts.push({
        world: [32.0, 9.32, 2.2],
        dx: -44,
        dy: -36,
        label: "SAMBUNGAN EKSPANSI",
        alpha: smoothstep(60.0, 60.5, t) * (1 - smoothstep(68.2, 68.8, t)),
      });
    }
  }

  // =========================================================================
  // S7: 70.35 - 81.90s | SIGNATURE SHOT: 3-Level Interchange Crane-Out Arc
  // =========================================================================
  else if (t < 81.9) {
    const u = easeInOutCubic(invLerp(70.35, 81.9, t));
    focus = [86, 6, 0];
    shadowRadius = 48;

    // Continuous 28mm wide crane-out & 70-degree sweeping orbital arc from gantry approach up to overview
    const ang = lerp(0.88, -0.35, u); // ~70 degrees smooth arc
    const dist = lerp(34.0, 56.0, u);
    const height = lerp(11.5, 31.0, u);
    camPos = [
      86.0 - Math.cos(ang) * dist,
      height,
      Math.sin(ang) * dist,
    ];
    camLook = lerpVec([84.0, 7.2, 1.5], [86.0, 6.2, 0.0], u);
    fov = lerp(34, 30, u); // architectural 28-34mm equivalent feel

    if (t >= 74.0 && t <= 80.5) {
      callouts.push({
        world: [107.0, 12.1, 10.5],
        dx: 42,
        dy: -28,
        label: "SUPERELEVASI RAMP",
        alpha: smoothstep(74.0, 74.5, t) * (1 - smoothstep(80.0, 80.5, t)),
      });
    }
  }

  // =========================================================================
  // S8: 81.90 - 90.00s | Closing Wide Architectural Lock-Off & Hold
  // =========================================================================
  else {
    const u = easeOutCubic(invLerp(81.9, 90.0, t));
    focus = [86, 6, 0];
    shadowRadius = 52;
    warmth = lerp(0.05, 0.32, u);
    sunAzimuthShift = lerp(0.0, 0.45, u);

    camPos = lerpVec([86.0 - Math.cos(-0.35) * 56.0, 31.0, Math.sin(-0.35) * 56.0], [38.0, 33.0, -34.0], u);
    camLook = lerpVec([86.0, 6.2, 0.0], [85.0, 5.5, 0.0], u);
    fov = 30;
  }

  return {
    showStageA,
    showStageB,
    showStageC,
    cutaway: {
      curtainDrop,
      soilLift,
      aggLift,
      concLift,
      aspLift,
      dowelHighlight,
      loadDeflect,
      loadX,
      loadZ: aTruck.z,
      loadAlpha,
      rainAlpha,
      wetness,
      waterFlowAlpha,
      sprayOrigin,
    },
    safety: {
      layerLift: aspLift,
      flexCenterX,
      flexAmount,
      studPulseX,
    },
    viaduct: {
      segSlide,
      peelOpen,
      tendonPulse,
      thermalExpand,
      bearingSquash,
    },
    atmosphere: {
      rain,
      warmth,
      sunAzimuthShift,
      focusX: focus[0],
      focusY: focus[1],
      focusZ: focus[2],
      shadowRadius,
    },
    camera: { pos: camPos, look: camLook, fov },
    vehicles: { aTruck, aSedanA, aSedanB, aSedanC, bTruck, bSedanTop, bSedanCity },
    callouts,
    showSubtitles: true,
  };
}
