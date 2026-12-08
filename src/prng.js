export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const invLerp = (a, b, v) => (b === a ? 0 : clamp((v - a) / (b - a), 0, 1));
export const smoothstep = (e0, e1, x) => {
  const t = invLerp(e0, e1, x);
  return t * t * (3 - 2 * t);
};
export const smootherstep = (e0, e1, x) => {
  const t = invLerp(e0, e1, x);
  return t * t * t * (t * (t * 6 - 15) + 10);
};

export function easeInOutCubic(t) {
  const x = clamp(t, 0, 1);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

export function easeOutCubic(t) {
  return 1 - Math.pow(1 - clamp(t, 0, 1), 3);
}

export function easeInCubic(t) {
  const x = clamp(t, 0, 1);
  return x * x * x;
}

/**
 * Closed-form critically/under-damped spring step response (0 -> 1)
 * for pure order-independent window.render(t).
 */
export function springStep(tau, omega = 14, zeta = 0.76) {
  if (tau <= 0) return 0;
  const w0 = omega;
  if (zeta < 0.999) {
    const wd = w0 * Math.sqrt(1 - zeta * zeta);
    const decay = Math.exp(-zeta * w0 * tau);
    return 1 - decay * (Math.cos(wd * tau) + (zeta / Math.sqrt(1 - zeta * zeta)) * Math.sin(wd * tau));
  }
  const decay = Math.exp(-w0 * tau);
  return 1 - decay * (1 + w0 * tau);
}

/**
 * Closed-form impulse displacement (starts 0, peaks quickly, oscillates/settles to 0).
 */
export function springImpulse(tau, omega = 18, zeta = 0.48) {
  if (tau <= 0) return 0;
  const wd = omega * Math.sqrt(Math.max(0.01, 1 - zeta * zeta));
  return Math.exp(-zeta * omega * tau) * Math.sin(wd * tau);
}
