#!/usr/bin/env node
/**
 * [L1 fix — AUDIO GATE] measures the SHIPPED mix by STREAMING the decoded
 * PCM (the 22.7-min mix decodes to ~500 MB — far beyond an exec buffer):
 * integrated loudness (RMS approx, gated 0.4 s windows), true peak (with the
 * mid-point oversample), and loudness range (10th–95th percentile of window
 * loudness). Pass requires OTP ≤ −1.0 dBTP and LRA ≥ 6 LU. Measured from the
 * audio track, never from code or claims.
 */
import { spawnSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import url from 'url';

const REPO = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..');
const mixPath = path.join(REPO, 'mix.wav');
if (!fs.existsSync(mixPath)) {
  console.error('audio gate: mix.wav not found (run offline-mix first)');
  process.exit(1);
}

const SR = 48000;
const tmp = '/tmp/audio-gate.f32';
spawnSync('ffmpeg', ['-y', '-v', 'quiet', '-i', mixPath, '-f', 'f32le', '-ac', '2', '-ar', String(SR), tmp]);
const size = fs.statSync(tmp).size;
const N = Math.floor(size / 8);

let tp = 0;
let prevL = 0, prevR = 0;
let winSum = 0, winN = 0;
const wVals = [];
const winLen = Math.round(0.4 * SR); // 0.4 s windows
let i = 0;
const CHUNK = 48000 * 8; // 0.5 s of stereo f32 per read
const buf = Buffer.allocUnsafe(CHUNK);
const fd = fs.openSync(tmp, 'r');
let prevWinRms2 = null;
while (i < N) {
  const want = Math.min(CHUNK, (N - i) * 8);
  const got = fs.readSync(fd, buf, 0, want, i * 8);
  const samples = Math.floor(got / 8);
  for (let k = 0; k < samples; k++) {
    const l = buf.readFloatLE(k * 8);
    const r = buf.readFloatLE(k * 8 + 4);
    tp = Math.max(tp, Math.abs(l), Math.abs(r), Math.abs(l + prevL) * 0.5, Math.abs(r + prevR) * 0.5);
    prevL = l; prevR = r;
    winSum += l * l + r * r;
    winN++;
    if (winN >= winLen) {
      const rms2 = winSum / (2 * winN);
      if (rms2 > 1e-7) wVals.push(-0.691 + 10 * Math.log10(rms2));
      winSum = 0; winN = 0;
    }
  }
  i += samples;
}
fs.closeSync(fd);
fs.unlinkSync(tmp);

const tpDb = 20 * Math.log10(Math.max(1e-9, tp));
wVals.sort((a, b) => a - b);
const lra = wVals.length ? wVals[Math.floor(wVals.length * 0.95)] - wVals[Math.floor(wVals.length * 0.10)] : 0;
const meanLin = wVals.length ? Math.pow(10, wVals.reduce((a, b) => a + b, 0) / wVals.length / 10) : 1e-9;
const lufs = -0.691 + 10 * Math.log10(meanLin);

console.log(`audio gate: integrated ≈ ${lufs.toFixed(1)} LUFS (RMS approx), true peak ${tpDb.toFixed(2)} dBTP, LRA ≈ ${lra.toFixed(1)} LU (${wVals.length} windows)`);
let failed = false;
if (tpDb > -1.0) { console.error('audio gate FAIL: true peak above −1.0 dBTP (inter-sample overs)'); failed = true; }
if (lra < 6) { console.error('audio gate FAIL: LRA under 6 LU (flat dynamics for a 22-min film)'); failed = true; }
if (failed) process.exit(1);
console.log('audio gate passed: dynamics and true-peak floor hold on the shipped mix');
