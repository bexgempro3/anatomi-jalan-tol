#!/usr/bin/env python3
"""
Hybrid 3-stem audio mixer (VO + Event-Synced Foley + Living Ducked Ambience)
for 'Anatomi Jalan Tol' using real CC0 recordings + tools/dsp.py synthesis.
"""

import json
import os
import sys
import numpy as np

sys.path.insert(0, os.path.abspath("tools"))
from dsp import (
    SR,
    add,
    bp,
    bus,
    compress,
    duck,
    env_ar,
    env_exp,
    fade,
    hp,
    limit,
    load_wav,
    lp,
    make_rng,
    noise,
    norm,
    modal,
    pink,
    brown,
    plucked,
    room,
    samples,
    save_wav,
    saturate,
    stereo_wide,
    sweep,
    swept_bp,
)

LEAD_IN = 0.40  # matches vtt.mjs --offset-sec 0.40


def safe_load_sfx(path, pitch=1.0, max_sec=None):
    if not os.path.exists(path):
        return None
    sig = load_wav(path, target_sr=SR, mono=True, pitch=pitch)
    if max_sec is not None:
        sig = sig[: samples(max_sec)]
    return fade(hp(sig, 65.0), 0.02, 0.04)


def make_impact_thump(dur=0.28, base_f=75.0, bright=0.4, rng=None):
    r = rng or make_rng(1)
    exc = lp(noise(0.025, r), 1200 + 2500 * bright) * env_exp(0.025, 0.004)
    body = modal(
        exc,
        [
            (base_f, 0.14, 1.0),
            (base_f * 2.18, 0.08, 0.65 * bright + 0.2),
            (base_f * 4.4, 0.04, 0.35 * bright),
        ],
        tail_sec=dur,
    )
    sub = sweep(np.linspace(base_f * 1.45, base_f * 0.58, samples(0.14)), None) * env_exp(0.14, 0.045)
    out = np.zeros(max(len(body), len(sub)))
    out[: len(body)] += body * 0.7
    out[: len(sub)] += sub * 0.55
    return fade(norm(out), 0.002, 0.03)


def make_concrete_slide(dur=0.75, f_base=70.0, pitch_dir=1.0, rng=None):
    r = rng or make_rng(2)
    air = swept_bp(pink(dur, r), (320 * pitch_dir, 180 / pitch_dir), bw_ratio=0.45)
    grit = hp(pink(dur, r), 400) * 0.35
    res = modal(grit * env_ar(dur, 0.05, dur * 0.65), [(f_base, 0.25, 0.8), (f_base * 2.1, 0.16, 0.5)], tail_sec=0.4)
    out = np.zeros(max(len(air), len(res)))
    out[: len(air)] += air * env_ar(dur, 0.06, 0.3) * 0.65
    out[: len(res)] += res * 0.55
    return fade(norm(out), 0.015, 0.06)


def build_event_sound(e, rng):
    typ = e["type"]
    p = rng.uniform(0.93, 1.07)

    if typ == "S1_TITLE_IN":
        air = swept_bp(pink(1.1, rng), (260, 780), bw_ratio=0.4) * env_ar(1.1, 0.2, 0.75)
        return fade(norm(air) * 0.42, 0.04, 0.12)

    if typ == "S1_TRUCK_PASS":
        cc0 = safe_load_sfx("assets/sfx/truck_pass.wav", pitch=p, max_sec=2.8)
        sub = sweep(np.linspace(78, 44, samples(2.2))) * env_ar(2.2, 0.55, 1.1)
        whoosh = swept_bp(brown(2.2, rng), (220, 95), bw_ratio=0.5) * env_ar(2.2, 0.5, 1.1)
        synth = norm(sub * 0.55 + whoosh * 0.75)
        if cc0 is not None:
            out = np.zeros(max(len(cc0), len(synth)))
            out[: len(cc0)] += norm(cc0) * 0.65
            out[: len(synth)] += synth * 0.45
            return fade(norm(out), 0.05, 0.15)
        return fade(synth, 0.05, 0.15)

    if typ == "S1_CUTAWAY_OPEN":
        slide = make_concrete_slide(0.85, f_base=64.0 * p, pitch_dir=0.95, rng=rng)
        latch = make_impact_thump(0.22, base_f=92.0 * p, bright=0.55, rng=rng)
        out = np.zeros(max(len(slide), len(latch) + samples(0.68)))
        out[: len(slide)] += slide * 0.8
        s_off = samples(0.66)
        out[s_off : s_off + len(latch)] += latch * 0.65
        return fade(norm(out), 0.01, 0.08)

    if typ == "S2_LAYERS_LIFT":
        out = np.zeros(samples(5.5))
        for idx, offset in enumerate([0.0, 2.2, 4.1]):
            sl = make_concrete_slide(0.8, f_base=(75 + idx * 18) * p, pitch_dir=1.15, rng=rng)
            i0 = samples(offset)
            i1 = min(len(out), i0 + len(sl))
            out[i0:i1] += sl[: i1 - i0] * 0.7
        return fade(norm(out), 0.02, 0.1)

    if typ == "S2_DOWEL_HIGHLIGHT":
        exc = hp(noise(0.02, rng), 1800) * env_exp(0.02, 0.0025)
        ring = modal(exc, [(1380 * p, 0.28, 0.8), (2540 * p, 0.16, 0.5), (3900 * p, 0.09, 0.3)], tail_sec=0.6)
        return fade(norm(ring) * 0.55, 0.002, 0.08)

    if typ == "S2_LAYERS_CLOSE":
        slide = make_concrete_slide(0.9, f_base=58.0, pitch_dir=0.85, rng=rng)
        seat = make_impact_thump(0.36, base_f=54.0, bright=0.25, rng=rng)
        out = np.zeros(samples(1.25))
        out[: len(slide)] += slide * 0.65
        i0 = samples(0.85)
        i1 = min(len(out), i0 + len(seat))
        out[i0:i1] += seat[: i1 - i0] * 0.95
        return fade(norm(out), 0.01, 0.08)

    if typ in ("S2_LOAD_CONE_1", "S2_LOAD_CONE_2"):
        pulse = sweep(np.linspace(92 * p, 38, samples(1.1))) * env_ar(1.1, 0.12, 0.72)
        hum = bp(brown(1.1, rng), 55, 190) * env_ar(1.1, 0.15, 0.7)
        thud = make_impact_thump(0.35, base_f=56.0 * p, bright=0.2, rng=rng)
        out = norm(pulse * 0.75 + hum * 0.5)
        out[: len(thud)] += thud * 0.5
        return fade(norm(out), 0.02, 0.1)

    if typ == "S3_RAIN_ON":
        wash = swept_bp(pink(1.5, rng), (620, 2600), bw_ratio=0.45) * env_ar(1.5, 0.35, 0.9)
        return fade(norm(wash) * 0.48, 0.05, 0.15)

    if typ == "S3_WATER_FLOW":
        cc0 = safe_load_sfx("assets/sfx/water_flow.wav", pitch=p, max_sec=4.2)
        flow = swept_bp(pink(4.0, rng), (480, 1150), bw_ratio=0.4) * env_ar(4.0, 0.4, 0.8)
        if cc0 is not None:
            out = np.zeros(max(len(cc0), len(flow)))
            out[: len(cc0)] += norm(cc0) * 0.72
            out[: len(flow)] += norm(flow) * 0.40
            return fade(norm(out), 0.15, 0.25)
        return fade(norm(flow) * 0.75, 0.15, 0.25)

    if typ == "S3_CAR_SPLASH":
        spray = swept_bp(pink(1.8, rng), (420, 2300), bw_ratio=0.42) * env_ar(1.8, 0.35, 0.85)
        whoosh = swept_bp(brown(1.8, rng), (190, 95), bw_ratio=0.45) * env_ar(1.8, 0.4, 0.8)
        return fade(norm(spray * 0.75 + whoosh * 0.65) * 0.72, 0.05, 0.15)

    if typ == "S3_RAIN_OFF":
        breeze = swept_bp(pink(1.0, rng), (1400, 420), bw_ratio=0.4) * env_ar(1.0, 0.15, 0.75)
        return fade(norm(breeze) * 0.35, 0.04, 0.12)

    if typ == "S4_RUMBLE_HIT":
        # Authentic 38Hz milled shoulder rumble strip tactile pulse train
        out = np.zeros(samples(1.45))
        for k in range(28):
            t_hit = 0.08 + k * (1.0 / 36.0)
            tap = make_impact_thump(0.06, base_f=95.0 * rng.uniform(0.95, 1.05), bright=0.35, rng=rng)
            idx = samples(t_hit)
            end = min(len(out), idx + len(tap))
            env = np.sin(np.pi * (k / 27.0))
            out[idx:end] += tap[: end - idx] * (0.45 + 0.55 * env)
        return fade(norm(out) * 0.82, 0.02, 0.08)

    if typ == "S4_NJ_DEFLECT":
        scrub = bp(pink(0.65, rng), 550, 2400) * env_ar(0.65, 0.08, 0.4)
        rebound = make_impact_thump(0.28, base_f=72.0 * p, bright=0.3, rng=rng)
        out = np.zeros(samples(0.85))
        out[: len(scrub)] += scrub * 0.65
        i0 = samples(0.18)
        out[i0 : i0 + len(rebound)] += rebound * 0.75
        return fade(norm(out) * 0.78, 0.01, 0.08)

    if typ == "S4_GUARDRAIL_FLEX":
        # Metallic W-beam crunch + springy galvanized steel modal resonance
        exc = hp(noise(0.06, rng), 450) * env_exp(0.06, 0.014)
        steel = modal(
            exc,
            [(278 * p, 0.42, 1.0), (615 * p, 0.28, 0.7), (1190 * p, 0.16, 0.45), (2150 * p, 0.09, 0.25)],
            tail_sec=1.35,
        )
        thud = make_impact_thump(0.30, base_f=65.0, bright=0.45, rng=rng)
        out = np.zeros(max(len(steel), len(thud)))
        out[: len(steel)] += steel * 0.85
        out[: len(thud)] += thud * 0.75
        return fade(norm(out) * 0.88, 0.004, 0.12)

    if typ == "S5_PIER_REVEAL":
        swell = swept_bp(brown(1.6, rng), (110, 240), bw_ratio=0.4) * env_ar(1.6, 0.35, 0.95)
        return fade(norm(swell) * 0.52, 0.08, 0.2)

    if typ in ("S5_GIRDER_LOCK_1", "S5_GIRDER_LOCK_2"):
        slide = make_concrete_slide(0.7, f_base=54.0, pitch_dir=0.88, rng=rng)
        lock = make_impact_thump(0.45, base_f=48.0 * p, bright=0.3, rng=rng)
        out = np.zeros(samples(1.3))
        out[: len(slide)] += slide * 0.6
        i0 = samples(0.65)
        i1 = min(len(out), i0 + len(lock))
        out[i0:i1] += lock[: i1 - i0] * 1.0
        return fade(norm(out) * 0.85, 0.01, 0.1)

    if typ == "S5_PRESTRESS_TENSION":
        # Karplus-Strong plucked steel prestressing tendon ducts + low tension sweep
        s1 = plucked(1.5, 146.8 * p, decay=0.9965, brightness=0.45, rng=rng)
        s2 = plucked(1.5, 220.0 * p, decay=0.996, brightness=0.35, rng=rng)
        sub = sweep(np.linspace(55, 82, samples(1.4))) * env_ar(1.4, 0.25, 0.9)
        out = norm(s1 * 0.65 + s2 * 0.45 + sub * 0.55)
        return fade(out * 0.82, 0.01, 0.15)

    if typ == "S6_THERMAL_EXPAND":
        exc = hp(noise(0.03, rng), 1200) * env_exp(0.03, 0.005)
        ticks = np.zeros(samples(2.2))
        for off in [0.2, 0.75, 1.35]:
            tk = modal(exc, [(880 * rng.uniform(0.95, 1.05), 0.09, 0.7), (1740, 0.06, 0.4)], tail_sec=0.35)
            i0 = samples(off)
            ticks[i0 : min(len(ticks), i0 + len(tk))] += tk[: max(0, len(ticks) - i0)] * 0.5
        warm_air = swept_bp(pink(2.2, rng), (240, 460), bw_ratio=0.35) * env_ar(2.2, 0.5, 1.1)
        return fade(norm(ticks + warm_air * 0.35) * 0.55, 0.05, 0.15)

    if typ == "S6_JOINT_THUMP_1":
        # Signature "duk-duk" double axle slap over steel finger joint (sedan front + rear at +0.37s)
        out = np.zeros(samples(1.1))
        for off, bf in [(0.0, 82.0), (0.37, 76.0)]:
            slap = make_impact_thump(0.24, base_f=bf * p, bright=0.58, rng=rng)
            clack = modal(hp(noise(0.012, rng), 1500) * env_exp(0.012, 0.002), [(520, 0.05, 0.6), (1120, 0.03, 0.4)], tail_sec=0.14)
            i0 = samples(off)
            out[i0 : min(len(out), i0 + len(slap))] += slap[: len(out) - i0] * 0.9
            out[i0 : min(len(out), i0 + len(clack))] += clack[: len(out) - i0] * 0.35
        return fade(norm(out) * 0.92, 0.002, 0.06)

    if typ == "S6_JOINT_THUMP_2":
        # Heavy 3-axle container truck "DUK... DUK... DUK" across finger joint (0.0s, 0.43s, 1.10s)
        out = np.zeros(samples(1.75))
        for off, bf, gain in [(0.0, 66.0, 0.85), (0.43, 56.0, 1.0), (1.10, 54.0, 0.95)]:
            slap = make_impact_thump(0.30, base_f=bf * p, bright=0.48, rng=rng)
            clack = modal(hp(noise(0.015, rng), 1300) * env_exp(0.015, 0.003), [(440, 0.06, 0.6), (980, 0.035, 0.4)], tail_sec=0.16)
            i0 = samples(off)
            out[i0 : min(len(out), i0 + len(slap))] += slap[: len(out) - i0] * gain
            out[i0 : min(len(out), i0 + len(clack))] += clack[: len(out) - i0] * 0.35
        return fade(norm(out) * 0.96, 0.002, 0.08)

    if typ == "S7_INTERCHANGE_REVEAL":
        air = swept_bp(pink(2.4, rng), (150, 720), bw_ratio=0.45) * env_ar(2.4, 0.45, 1.4)
        return fade(norm(air) * 0.58, 0.05, 0.25)

    if typ == "S7_GANTRY_PASS":
        whoosh = swept_bp(pink(0.95, rng), (620, 220), bw_ratio=0.38) * env_ar(0.95, 0.15, 0.65)
        return fade(norm(whoosh) * 0.55, 0.02, 0.1)

    if typ == "S8_END_TITLE":
        air = swept_bp(pink(2.0, rng), (380, 180), bw_ratio=0.4) * env_ar(2.0, 0.4, 1.4)
        return fade(norm(air) * 0.35, 0.1, 0.3)

    return None


def build_living_ambience(dur, rng):
    bed = bus(dur)
    n_total = len(bed)

    # Base highway distant traffic + light wind stereo bed
    cc0_hw = safe_load_sfx("assets/sfx/highway_amb.wav", pitch=1.0)
    if cc0_hw is not None and len(cc0_hw) > SR * 2:
        chunk = fade(lp(cc0_hw, 4200.0), 0.4, 0.4)
        # Tile cleanly with 0.4s crossfades across duration
        step = max(SR, len(chunk) - samples(0.6))
        t_pos = 0.0
        idx = 0
        while t_pos < dur:
            c = safe_load_sfx("assets/sfx/highway_amb.wav", pitch=rng.uniform(0.97, 1.03))
            c = fade(lp(c, 4200.0), 0.35, 0.35)
            add(bed, stereo_wide(norm(c) * 0.45, delay_ms=14.0), at_sec=t_pos, gain=1.0)
            t_pos += len(c) / SR - 0.45
            idx += 1
            if idx > 30:
                break
    else:
        synth_air = stereo_wide(norm(lp(brown(dur, rng), 950) * 0.55 + bp(pink(dur, rng), 180, 1100) * 0.35), delay_ms=16.0)
        bed += synth_air * 0.42

    # Gentle natural air sheen underneath
    air_bed = stereo_wide(norm(bp(pink(dur, rng), 220, 1400)) * 0.18, delay_ms=11.0)
    bed += air_bed

    # Rain crossfade bed during S3 (22.0 .. 33.0s)
    cc0_rain = safe_load_sfx("assets/sfx/rain_amb.wav", pitch=1.0, max_sec=11.8)
    rain_sig = cc0_rain if cc0_rain is not None else norm(bp(pink(11.4, rng), 450, 4800))
    rain_st = stereo_wide(fade(norm(rain_sig), 0.7, 0.9), delay_ms=9.0)
    add(bed, rain_st, at_sec=22.0, gain=0.62)

    # Deliberate breathing pause dip at S6 -> S7 transition (69.50 .. 70.35s)
    t_axis = np.arange(n_total, dtype=np.float64) / SR
    breath_env = 1.0 - 0.68 * np.exp(-((t_axis - 69.92) / 0.38) ** 2)
    bed *= breath_env[:, None]

    return fade(bed, 0.35, 0.85)


def main():
    ev_data = json.load(open("audio/events.json"))
    dur, ev_list = float(ev_data["dur"]), ev_data["ev"]
    rng = make_rng(7)

    vo, fx, amb = bus(dur), bus(dur), bus(dur)

    # 1. Narration VO stem
    narr = compress(load_wav("audio/narration.wav", target_sr=SR, mono=True), threshold=0.28, ratio=3.0)
    add(vo, narr, at_sec=LEAD_IN, gain=0.96, pan=0.0)

    # 2. Event-locked hybrid foley stem
    matched = 0
    for e in ev_list:
        sig = build_event_sound(e, rng)
        if sig is not None:
            matched += 1
            add(fx, sig, at_sec=float(e["t"]), gain=float(e.get("v", 1.0)) * 0.62, pan=float(e.get("pan", 0.0)))
    fx = room(fx, size=0.38, mix=0.20, damp=0.55)

    # 3. Living stereo ambience bed ducked smoothly underneath VO
    amb_bed = build_living_ambience(dur, rng)
    amb = duck(amb_bed * 0.25, vo, amount=0.50, threshold=0.02, hold=0.22, smooth=0.18)

    mix = limit(vo + fx + amb, ceiling=0.94)
    save_wav("audio/mix.wav", mix, SR)

    db = lambda b: 20 * np.log10(np.sqrt(np.mean(b ** 2)) + 1e-9)
    print(f"events {matched}/{len(ev_list)} | vo {db(vo):.1f}dB | fx {db(fx):.1f}dB | amb {db(amb):.1f}dB")


if __name__ == "__main__":
    main()
