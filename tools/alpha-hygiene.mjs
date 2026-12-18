#!/usr/bin/env node
/**
 * [REVIEW FIX F-03-class prevention / U10] alpha-hygiene — scans the compiled
 * engine for alpha expressions that can render differently between Chromium
 * and node-canvas: e-notation alphas (node-canvas parses them fully opaque,
 * Chromium parses them transparent) and rgba() calls whose final argument is
 * an unguarded subtraction (negative alpha = the F-03 flash mechanism).
 * Exit 1 on any hit.
 */
import fs from 'fs';
import path from 'path';
import url from 'url';

const REPO = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..');
const BUILD = path.join(REPO, '.qa-build');
const files = fs.readdirSync(BUILD).filter((f) => f.endsWith('.js'));

const hits = [];
const eNotation = /rgba\([^)]*[0-9]e[-+][0-9][^)]*\)/g;
const negativeAlpha = /rgba\([^)]*,\s*-\s*[\d.]+\s*\)/g;
const nakedSub = /rgba\([^)]*,\s*[^()]*[0-9)\]]\s*-\s*[0-9$][^()]*\)/g;

for (const f of files) {
  const src = fs.readFileSync(path.join(BUILD, f), 'utf8');
  const lines = src.split('\n');
  lines.forEach((ln, i) => {
    const push = (m) => hits.push(`${f}:${i + 1}: ${ln.trim().slice(0, 140)}`);
    if (eNotation.test(ln)) { eNotation.lastIndex = 0; push(); }
    if (negativeAlpha.test(ln)) { negativeAlpha.lastIndex = 0; push(); }
    if (nakedSub.test(ln) && !/Math\.max\(/.test(ln)) { nakedSub.lastIndex = 0; push(); }
  });
}
if (hits.length) {
  console.error(`alpha-hygiene: ${hits.length} risky alpha expression(s):`);
  hits.slice(0, 30).forEach((h) => console.error('  ' + h));
  process.exit(1);
}
console.log(`alpha-hygiene: ${files.length} compiled modules clean (no e-notation / negative / unguarded-subtraction alphas)`);
