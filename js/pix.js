/* ---------- PIX: "copia e cola" com o valor certo (BR Code do Banco Central) ---------- */
function pixCrc(s) {
  let crc = 0xFFFF;
  for (let i = 0; i < s.length; i++) {
    crc ^= s.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) crc = (crc & 0x8000) ? ((crc << 1) ^ 0x1021) & 0xFFFF : (crc << 1) & 0xFFFF;
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}
function pixSemAcento(s, max) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9 ]/g, '').trim().toUpperCase().slice(0, max); }
function pixChave() {
  const c = DB.config, k = String(c.pix || '').trim(); if (!k) return '';
  const d = k.replace(/\D/g, ''); let t = c.pixTipo || 'auto';
  if (t === 'auto') t = k.includes('@') ? 'email' : k.startsWith('+') ? 'tel' : /^\d{3}\.\d{3}\.\d{3}-\d{2}$/.test(k) ? 'cpf' : /^\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}$/.test(k) ? 'cnpj' : (d.length === 10 || d.length === 11) && !/[a-f]/i.test(k) ? 'tel' : 'aleatoria';
  if (t === 'email') return k.toLowerCase();
  if (t === 'cpf' || t === 'cnpj') return d;
  if (t === 'tel') return d.startsWith('55') && d.length >= 12 ? '+' + d : '+55' + d;
  return k;
}
function pixTLV(id, v) { v = String(v); return id + String(v.length).padStart(2, '0') + v; }
function pixPayload(valor, ident) {
  const chave = pixChave(); if (!chave) return '';
  const c = DB.config;
  const nome = pixSemAcento(c.pixNome || c.locNome || 'RECEBEDOR', 25) || 'RECEBEDOR';
  const cidade = pixSemAcento(String(c.cidade || 'SAO PAULO').split('/')[0], 15) || 'SAO PAULO';
  const conta = pixTLV('00', 'br.gov.bcb.pix') + pixTLV('01', chave);
  let p = pixTLV('00', '01') + pixTLV('01', '11') + pixTLV('26', conta) + pixTLV('52', '0000') + pixTLV('53', '986');
  const v = Number(valor) || 0; if (v > 0) p += pixTLV('54', v.toFixed(2));
  p += pixTLV('58', 'BR') + pixTLV('59', nome) + pixTLV('60', cidade) + pixTLV('62', pixTLV('05', (pixSemAcento(ident, 25).replace(/ /g, '') || '***')));
  p += '6304';
  return p + pixCrc(p);
}
// bloco que vai no fim das mensagens de cobrança (só se tiver chave cadastrada)
function pixBloco(total, ident) {
  if (!pixChave()) return '';
  const c = DB.config; let t = '\n\n💸 Para pagar por Pix:\nChave: ' + String(c.pix).trim() + (c.pixNome || c.locNome ? ' (' + (c.pixNome || c.locNome) + ')' : '');
  if (c.pixCopia !== false && total > 0) t += '\n\nPix copia e cola (já com o valor de ' + fmtM(total) + '):\n' + pixPayload(total, ident);
  return t;
}
