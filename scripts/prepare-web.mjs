import { cp, mkdir, rm } from 'node:fs/promises';
import { build } from 'esbuild';

const rootFiles = [
  'index.html',
  'app.js',
  'config.js',
  'punnukaran-logo.svg',
  'og-share.svg'
];

await rm('www', { recursive: true, force: true });
await mkdir('www', { recursive: true });

for (const file of rootFiles) {
  await cp(file, `www/${file}`);
}

await cp('assets', 'www/assets', { recursive: true });

console.log('Prepared lightweight Punnukaran Android web assets in www/');

await build({ entryPoints: ['scripts/push-notifications-entry.js'], bundle: true, outfile: 'www/push-notifications.js', format: 'esm', platform: 'browser', target: 'es2022' });
