/* Gera os ícones PNG do aplicativo no celular (uma casinha), sem depender de arquivos de imagem. */
const zlib = require('zlib');

const TAB = (() => { const t = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc(buf) { let c = 0xFFFFFFFF; for (let i = 0; i < buf.length; i++) c = TAB[(c ^ buf[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
function bloco(tipo, dados) {
  const len = Buffer.alloc(4); len.writeUInt32BE(dados.length);
  const corpo = Buffer.concat([Buffer.from(tipo, 'ascii'), dados]);
  const c = Buffer.alloc(4); c.writeUInt32BE(crc(corpo));
  return Buffer.concat([len, corpo, c]);
}
function dentro(poly, x, y) {
  let r = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) r = !r;
  }
  return r;
}
function icone(tam) {
  const casa = [[50, 18], [84, 46], [84, 80], [16, 80], [16, 46]];
  const telhado = [[50, 12], [92, 47], [88, 52], [50, 21], [12, 52], [8, 47]];
  const porta = [[42, 52], [58, 52], [58, 80], [42, 80]];
  const raw = Buffer.alloc((tam * 4 + 1) * tam);
  for (let py = 0; py < tam; py++) {
    raw[py * (tam * 4 + 1)] = 0;
    for (let px = 0; px < tam; px++) {
      const x = (px + 0.5) * 100 / tam, y = (py + 0.5) * 100 / tam;
      let cor = [0x12, 0x26, 0x3f];
      if (dentro(casa, x, y)) cor = [255, 255, 255];
      if (dentro(telhado, x, y) || dentro(porta, x, y)) cor = [0x0f, 0x6c, 0xbd];
      const o = py * (tam * 4 + 1) + 1 + px * 4;
      raw[o] = cor[0]; raw[o + 1] = cor[1]; raw[o + 2] = cor[2]; raw[o + 3] = 255;
    }
  }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(tam, 0); ihdr.writeUInt32BE(tam, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), bloco('IHDR', ihdr), bloco('IDAT', zlib.deflateSync(raw)), bloco('IEND', Buffer.alloc(0))]);
}
module.exports = { 'icone-192.png': icone(192), 'icone-512.png': icone(512) };
