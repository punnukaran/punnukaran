import { cp, mkdir, rm, readFile, writeFile } from 'node:fs/promises';
import { build, transform } from 'esbuild';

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

// Keep the source readable in GitHub, but ship a minified runtime to Android.
const appSource = await readFile('app.js', 'utf8');
const appRuntime = await transform(appSource, {
  loader: 'js',
  target: 'es2022',
  minify: true
});
await writeFile('www/app.js', appRuntime.code, 'utf8');

await cp('assets', 'www/assets', { recursive: true });

console.log('Prepared optimized Punnukaran web assets in www/');

await build({ entryPoints: ['scripts/push-notifications-entry.js'], bundle: true, outfile: 'www/push-notifications.js', format: 'esm', platform: 'browser', target: 'es2022' });
