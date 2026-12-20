import { cp, mkdir, rm } from 'node:fs/promises';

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

console.log('Prepared Punnukaran web assets in www/');
