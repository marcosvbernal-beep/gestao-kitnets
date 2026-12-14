// Copia a tela do programa (a mesma do computador) para a pasta www, que o Capacitor empacota no APK.
const fs = require('fs'), path = require('path');
const raiz = path.join(__dirname, '..'), dest = path.join(__dirname, 'www');
fs.rmSync(dest, { recursive: true, force: true });
fs.mkdirSync(path.join(dest, 'js'), { recursive: true });
['index.html', 'estilo.css'].forEach(f => fs.copyFileSync(path.join(raiz, f), path.join(dest, f)));
fs.readdirSync(path.join(raiz, 'js')).filter(f => f.endsWith('.js')).forEach(f => fs.copyFileSync(path.join(raiz, 'js', f), path.join(dest, 'js', f)));
// no aplicativo não há service worker nem manifest do navegador
let h = fs.readFileSync(path.join(dest, 'index.html'), 'utf8');
h = h.replace(/<link rel="manifest"[^>]*>\s*/i, '');
fs.writeFileSync(path.join(dest, 'index.html'), h);
console.log('www pronto:', fs.readdirSync(dest).join(', '));
