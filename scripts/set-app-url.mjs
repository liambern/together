// Points the Android app at the hosted website, so website updates reach the app instantly.
// Usage: node scripts/set-app-url.mjs https://you.github.io/together/
import fs from 'fs';

const url = process.argv[2];
if (!/^https:\/\//.test(url || '')) {
  console.error('Usage: node scripts/set-app-url.mjs https://…/');
  process.exit(1);
}
const appUrl = url.endsWith('/') ? url : url + '/';
const host = new URL(appUrl).host;

const cfgPath = 'capacitor.config.json';
const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
cfg.server = { ...cfg.server, url: appUrl, allowNavigation: [host] };
fs.writeFileSync(cfgPath, JSON.stringify(cfg, null, 2) + '\n');

const offline = 'dist/offline.html';
if (fs.existsSync(offline)) {
  fs.writeFileSync(offline, fs.readFileSync(offline, 'utf8').replaceAll('__APP_URL__', appUrl));
}
console.log('App will load', appUrl);
