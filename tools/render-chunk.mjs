#!/usr/bin/env node
/**
 * Render an inclusive-exclusive frame range [startFrame, endFrame) from index.html
 * into an H.264 MP4 chunk using Playwright + FFmpeg image2pipe.
 */

import * as fs from "node:fs";
import * as path from "node:path";
import { spawn } from "node:child_process";
import { loadPlaywright, openFilmPage, parseSize, startServer } from "./_page.mjs";

function parseArgs(argv) {
  const flags = {};
  const pos = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith("--")) {
      const k = a.slice(2);
      const next = argv[i + 1];
      const isBool = !next || next.startsWith("--");
      flags[k] = isBool ? true : next;
      if (!isBool) i++;
    } else {
      pos.push(a);
    }
  }
  return { flags, pos };
}

async function main() {
  const { flags, pos } = parseArgs(process.argv.slice(2));
  if (flags.help || !pos.length) {
    console.log(
      "Usage: node render-chunk.mjs <filmDir> --start-frame <S> --end-frame <E> --out <chunk.mp4> [--fps 24] [--size 1280x720] [--crf 22] [--preset fast] [--angle swangle]"
    );
    process.exit(flags.help ? 0 : 2);
  }

  const filmDir = path.resolve(pos[0]);
  const startFrame = Number(flags["start-frame"] ?? 0);
  const endFrame = Number(flags["end-frame"]);
  const fps = Number(flags.fps || 24);
  const crf = String(flags.crf ?? 22);
  const preset = String(flags.preset || "fast");
  const outPath = path.resolve(flags.out || path.join(filmDir, `out/chunks/chunk_${startFrame}.mp4`));
  const { width, height } = parseSize(flags.size || "1280x720");

  if (!Number.isInteger(startFrame) || !Number.isInteger(endFrame) || startFrame < 0 || endFrame <= startFrame) {
    throw new Error(`Invalid frame range [${startFrame}, ${endFrame})`);
  }

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  const playwright = loadPlaywright(filmDir);
  const srv = await startServer(filmDir);
  const ctx = await openFilmPage(playwright, srv.url, {
    width,
    height,
    angle: flags.angle,
    query: flags.q || "",
  });

  const ff = spawn(
    "ffmpeg",
    [
      "-y",
      "-loglevel",
      "error",
      "-f",
      "image2pipe",
      "-framerate",
      String(fps),
      "-c:v",
      "mjpeg",
      "-i",
      "-",
      "-c:v",
      "libx264",
      "-preset",
      preset,
      "-crf",
      crf,
      "-pix_fmt",
      "yuv420p",
      "-movflags",
      "+faststart",
      outPath,
    ],
    { stdio: ["pipe", "inherit", "inherit"] }
  );

  let ffErr = null;
  const closed = new Promise((resolve) => {
    ff.on("error", (e) => {
      ffErr = e;
      resolve(-1);
    });
    ff.on("close", (code) => resolve(code));
  });
  ff.stdin.on("error", () => {
    ffErr ??= new Error("ffmpeg stdin closed early");
  });

  const total = endFrame - startFrame;
  const t0 = Date.now();
  try {
    for (let f = startFrame; f < endFrame && !ffErr; f++) {
      await ctx.page.evaluate(async (sec) => {
        await window.render(sec);
      }, f / fps);
      if (ctx.getFatal()) throw ctx.getFatal();
      const buf = await ctx.page.screenshot({ type: "jpeg", quality: 95 });
      if (ffErr) break;
      if (!ff.stdin.write(buf)) {
        await Promise.race([new Promise((r) => ff.stdin.once("drain", r)), closed]);
      }
      const done = f - startFrame + 1;
      if (done % 40 === 0 || f === endFrame - 1) {
        const lost = await ctx.glLost();
        if (lost) throw new Error(`WebGL context lost (${lost}) near frame ${f}`);
        const sec = ((Date.now() - t0) / 1000).toFixed(1);
        console.log(`[chunk ${startFrame}-${endFrame}] ${done}/${total} (${sec}s)`);
      }
    }
  } finally {
    ff.stdin.end();
    const code = await closed;
    await ctx.close();
    await srv.close();
    if (!ffErr && code !== 0) {
      throw new Error(`ffmpeg exited with code ${code}`);
    }
    if (ffErr) throw ffErr;
  }
  const kb = (fs.statSync(outPath).size / 1024).toFixed(1);
  console.log(`Saved ${path.relative(process.cwd(), outPath)} (${kb} KB)`);
}

main().catch((err) => {
  console.error(`Error: ${err.message}`);
  process.exit(1);
});
