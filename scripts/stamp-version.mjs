import { readFileSync, writeFileSync } from 'node:fs';

const [path, build] = process.argv.slice(2);
if (!path || !/^\d+$/.test(build ?? ''))
  throw new Error('Usage: stamp-version.mjs <manifest.json> <build number>');

const manifest = JSON.parse(readFileSync(path, 'utf8'));
const [major = '0', minor = '0'] = String(manifest.version).split('.');
manifest.version = `${major}.${minor}.${build}`;
writeFileSync(path, JSON.stringify(manifest, null, 2) + '\n');
console.log(manifest.version);
