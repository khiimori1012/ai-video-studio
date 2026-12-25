#!/usr/bin/env node
/**
 * Generates first-frame/preview posters (`remotion/lab/public/posters/<id>.png`)
 * for all components registered in `library/components.json` using M5 Pro ANGLE rendering.
 */

import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const remotionRoot = path.resolve(__dirname, '..');
const repoRoot = path.resolve(remotionRoot, '..');
const manifestPath = path.join(repoRoot, 'library', 'components.json');
const posterDir = path.join(remotionRoot, 'lab', 'public', 'posters');
const remotionBin = path.join(remotionRoot, 'node_modules', '.bin', 'remotion');
const chromePath = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

function toCompositionId(id) {
  return id
    .split('-')
    .map((p) => (p ? p[0].toUpperCase() + p.slice(1) : ''))
    .join('');
}

const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
fs.mkdirSync(posterDir, {recursive: true});

for (const item of manifest.components) {
  const compId = toCompositionId(item.id);
  const outPng = path.join(posterDir, `${item.id}.png`);
  // Fall back to the original cover frame for existing entries.
  const args = [
    'still',
    'src/index.ts',
    compId,
    outPng,
    `--frame=${item.posterFrame ?? 48}`,
    '--scale=0.5',
    '--gl=angle',
    '--log=error',
  ];
  if (fs.existsSync(chromePath)) {
    args.push(`--browser-executable=${chromePath}`);
  }
  execFileSync(remotionBin, args, {cwd: remotionRoot, stdio: 'inherit'});
  console.log(`Generated poster: ${path.relative(repoRoot, outPng)}`);
}
