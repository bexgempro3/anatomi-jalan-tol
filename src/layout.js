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

  // Level 2 (elevated north-south overpass crossing over Level 1 at y = 7.45m)
  const lvl2North = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(cx - 2.8, 3.0, 34),
      new THREE.Vector3(cx - 2.8, 5.8, 18),
      new THREE.Vector3(cx - 2.8, 7.45, 0),
      new THREE.Vector3(cx - 2.8, 5.8, -18),
      new THREE.Vector3(cx - 2.8, 3.0, -34),
    ],
    false,
    "catmullrom",
    0.3
  );

  const lvl2South = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(cx + 2.8, 3.0, -34),
      new THREE.Vector3(cx + 2.8, 5.8, -18),
      new THREE.Vector3(cx + 2.8, 7.45, 0),
      new THREE.Vector3(cx + 2.8, 5.8, 18),
      new THREE.Vector3(cx + 2.8, 3.0, 34),
    ],
    false,
    "catmullrom",
    0.3
  );

  // Level 3 (sweeping directional superelevated spiral flyover ramp, peaking at y = 12.1m)
  // Leaves Level 1 eastbound on the south side, climbs smoothly in a wide sweeping curve over Level 2,
  // and merges northwards cleanly without clipping any deck.
  const lvl3FlyoverA = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(cx - 32, CROWN_BASE_Y, 6.2),
      new THREE.Vector3(cx - 16, 4.4, 15.5),
      new THREE.Vector3(cx + 4, 8.6, 20.5),
      new THREE.Vector3(cx + 21, 12.1, 10.5),
      new THREE.Vector3(cx + 21, 11.7, -9.5),
      new THREE.Vector3(cx + 6.5, 8.8, -22.5),
      new THREE.Vector3(cx - 7.5, 5.4, -27.5),
      new THREE.Vector3(cx - 10.5, 3.1, -35.0),
    ],
    false,
    "catmullrom",
    0.45
  );

  // Counter directional semi-directional ramp on opposite quadrant (Level 2.5 at y = 9.8m)
  const lvl3FlyoverB = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(cx + 32, CROWN_BASE_Y, -6.2),
      new THREE.Vector3(cx + 16, 4.5, -15.2),
      new THREE.Vector3(cx - 6, 8.2, -19.2),
      new THREE.Vector3(cx - 21.5, 9.8, -8.0),
      new THREE.Vector3(cx - 21.0, 9.1, 11.5),
      new THREE.Vector3(cx - 9.0, 5.8, 25.0),
      new THREE.Vector3(cx + 8.5, 3.2, 34.5),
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
    lvl3FlyoverB,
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
