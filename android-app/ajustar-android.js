// Ajustes no projeto Android gerado pelo Capacitor (roda depois de "npx cap add android").
const fs = require('fs'), path = require('path');
const man = path.join(__dirname, 'android', 'app', 'src', 'main', 'AndroidManifest.xml');
let x = fs.readFileSync(man, 'utf8');
if (!/usesCleartextTraffic/.test(x)) x = x.replace('<application', '<application\n        android:usesCleartextTraffic="true"');
fs.writeFileSync(man, x);
// nome que aparece embaixo do ícone
const str = path.join(__dirname, 'android', 'app', 'src', 'main', 'res', 'values', 'strings.xml');
if (fs.existsSync(str)) { let s = fs.readFileSync(str, 'utf8'); s = s.replace(/(<string name="app_name">)[^<]*/, '$1Kitnets').replace(/(<string name="title_activity_main">)[^<]*/, '$1Kitnets'); fs.writeFileSync(str, s); }
console.log('AndroidManifest ajustado');
