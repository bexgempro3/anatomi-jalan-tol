import * as THREE from "three";
import { CROWN_BASE_Y, DIM } from "./palette.js";

/**
 * Shared parametric elevation & curve layout so no vehicles, piers, barriers,
 * or cutaway strata ever float, clip, or Z-fight.
 */

export const STAGE_BOUNDS = {
  CUTAWAY_X_MIN: -22,
  CUTAWAY_X_MAX: 10,
  VIADUCT_X_MIN: 10,
  VIADUCT_X_MAX: 54,
  EXPANSION_X: 32.0,
  INTERCHANGE_CX: 86.0,
  INTERCHANGE_CZ: 0.0,
};

/**
 * Lateral cross-slope drop (-2% from center z=0 to outer road edge).
 */
export function roadCrownDrop(z) {
  return -Math.abs(z) * DIM.CROSS_SLOPE;
}

/**
 * Top Y of Stage A asphalt surface at lateral offset z, accounting for
 * exploded layer lift and micro-compression under heavy axle load.
 */
export function cutawaySurfaceY(z, asphaltLift = 0, loadDeflect = 0) {
  return CROWN_BASE_Y + roadCrownDrop(z) + asphaltLift - loadDeflect;
}

/**
 * Cross-slope roll angle around X axis so tires sit flush on the 2% crown.
 * On +Z side, road slopes down toward +Z => positive roll around X? Wait:
 * Right-hand rule around +X: +Y rotates toward +Z when angle > 0.
 * If road height drops as z increases, surface normal leans toward +Z => +rotation.x!
 */
export function cutawayCrownRoll(z) {
  if (Math.abs(z) < 0.05) return 0;
  return z > 0 ? Math.atan(DIM.CROSS_SLOPE) : -Math.atan(DIM.CROSS_SLOPE);
}

/**
 * Builds deterministic 3D spline paths and banking profiles for Stage C (3-level interchange).
 * Centered around (INTERCHANGE_CX, 0, INTERCHANGE_CZ).
 */
export function createInterchangeCurves() {
  const cx = STAGE_BOUNDS.INTERCHANGE_CX;

  // Level 1 (ground highway eastbound & westbound, y = 2.45m)
  const lvl1East = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(cx - 34, CROWN_BASE_Y, 3.2),
      new THREE.Vector3(cx - 14, CROWN_BASE_Y, 3.2),
      new THREE.Vector3(cx + 14, CROWN_BASE_Y, 3.2),
      new THREE.Vector3(cx + 34, CROWN_BASE_Y, 3.2),
    ],
    false,
    "catmullrom",
    0.25
  );

  const lvl1West = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(cx + 34, CROWN_BASE_Y, -3.2),
      new THREE.Vector3(cx + 14, CROWN_BASE_Y, -3.2),
      new THREE.Vector3(cx - 14, CROWN_BASE_Y, -3.2),
      new THREE.Vector3(cx - 34, CROWN_BASE_Y, -3.2),
    ],
    false,
    "catmullrom",
    0.25
  );

  // Level 2 (elevated north-south overpass crossing over Level 1 at y = 7.60m -> 4.25m clear headroom)
  const lvl2North = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(cx - 2.8, 2.35, 34),
      new THREE.Vector3(cx - 2.8, 4.55, 20),
      new THREE.Vector3(cx - 2.8, 7.60, 0),
      new THREE.Vector3(cx - 2.8, 4.55, -20),
      new THREE.Vector3(cx - 2.8, 2.35, -34),
    ],
    false,
    "catmullrom",
    0.3
  );

  const lvl2South = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(cx + 2.8, 2.35, -34),
      new THREE.Vector3(cx + 2.8, 4.55, -20),
      new THREE.Vector3(cx + 2.8, 7.60, 0),
      new THREE.Vector3(cx + 2.8, 4.55, 20),
      new THREE.Vector3(cx + 2.8, 2.35, 34),
    ],
    false,
    "catmullrom",
    0.3
  );

  // Level 3 (sweeping directional superelevated spiral flyover ramp, peaking at y = 12.6m)
  // Crosses over lvl2South at z=+21.5 (y=11.4 vs 4.3 -> 5.95m clearance) & lvl2North at z=-21.5 (y=10.8 vs 4.3)
  const lvl3FlyoverA = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(cx - 32, CROWN_BASE_Y, 6.4),
      new THREE.Vector3(cx - 14, 6.2, 18.5),
      new THREE.Vector3(cx + 3.0, 11.4, 21.5),
      new THREE.Vector3(cx + 22.0, 12.6, 9.5),
      new THREE.Vector3(cx + 22.0, 12.3, -9.5),
      new THREE.Vector3(cx + 3.5, 10.8, -21.5),
      new THREE.Vector3(cx - 11.5, 5.6, -25.5),
      new THREE.Vector3(cx - 11.5, 2.35, -34.5),
    ],
    false,
    "catmullrom",
    0.45
  );

  // Clean outer low-elevation directional slip ramps (NE and SE quadrants, zero crossing conflicts)
  const slipNE = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(cx + 32, CROWN_BASE_Y, -6.4),
      new THREE.Vector3(cx + 16, 2.85, -16.0),
      new THREE.Vector3(cx + 10, 2.35, -34.5),
    ],
    false,
    "catmullrom",
    0.45
  );

  const slipSE = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(cx + 10, 2.35, 34.5),
      new THREE.Vector3(cx + 16, 2.85, 16.0),
      new THREE.Vector3(cx + 32, CROWN_BASE_Y, 6.4),
    ],
    false,
    "catmullrom",
    0.45
  );

  return {
    lvl1East,
    lvl1West,
    lvl2North,
    lvl2South,
    lvl3FlyoverA,
    slipNE,
    slipSE,
  };
}

const _tmpNext = new THREE.Vector3();
const _tmpPrev = new THREE.Vector3();
const _tmpHoriz = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);

/**
 * Evaluate spline position, orthonormal road frame, and inward superelevation bank angle.
 */
export function evaluateRoadFrame(curve, u, maxBankRad = 0.115) {
  const uc = Math.max(0.0001, Math.min(0.9999, u));
  const pos = curve.getPointAt(uc);
  const tan = curve.getTangentAt(uc).normalize();

  // Compute horizontal curvature direction to apply authentic inward superelevation banking
  const du = 0.015;
  curve.getTangentAt(Math.min(0.9999, uc + du), _tmpNext);
  curve.getTangentAt(Math.max(0.0001, uc - du), _tmpPrev);
  _tmpHoriz.subVectors(_tmpNext, _tmpPrev);
  _tmpHoriz.y = 0;

  // Signed lateral turn rate (cross(tan, dTan).y)
  const turnSign = tan.x * _tmpHoriz.z - tan.z * _tmpHoriz.x;
  const curvature = Math.min(1, _tmpHoriz.length() * 6.5);
  // Bank inward toward center of turn
  const bankRad = Math.sign(-turnSign) * curvature * maxBankRad;

  const right = new THREE.Vector3().crossVectors(tan, _up).normalize();
  const normal = new THREE.Vector3().crossVectors(right, tan).normalize();

  // Rotate right & normal around tangent by bankRad for superelevation
  if (Math.abs(bankRad) > 1e-4) {
    right.applyAxisAngle(tan, bankRad);
    normal.applyAxisAngle(tan, bankRad);
  }

  const mat = new THREE.Matrix4().makeBasis(tan, normal, right);
  const quat = new THREE.Quaternion().setFromRotationMatrix(mat);

  return { pos, tan, normal, right, bankRad, quat };
}
