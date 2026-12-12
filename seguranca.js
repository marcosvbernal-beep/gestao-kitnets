/* Código de acesso do celular e senha do programa. */
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

function criar({ app, ipcMain, dataDir }) {
  const cfgFile = () => path.join(dataDir(), 'config.json');
  const ALFA = [...Array(26).keys()].map(i => String.fromCharCode(65 + i)).filter(c => c !== 'I' && c !== 'O').concat([2, 3, 4, 5, 6, 7, 8, 9].map(String)).join('');
  function novoToken() { let t = ''; for (let i = 0; i < 8; i++) t += ALFA[crypto.randomInt(ALFA.length)]; return t; }
  let CFG = null;
  function cfg() {
    if (CFG) return CFG;
    let c = {};
    try { c = JSON.parse(fs.readFileSync(cfgFile(), 'utf8')) || {}; } catch (e) { /* primeira vez */ }
    CFG = Object.assign({ servidorAtivo: false, porta: 8765, token: '', backupExtra: '', ultimoEspelho: '', erroEspelho: '', ultimaSyncCel: '', senhaHash: '', senhaSalt: '', tsHttps: false }, c);
    if (!/^[A-Z0-9]{8}$/.test(CFG.token)) { CFG.token = novoToken(); salvarCfg(); }
    return CFG;
  }
  function salvarCfg() {
    try { fs.mkdirSync(dataDir(), { recursive: true }); fs.writeFileSync(cfgFile(), JSON.stringify(CFG, null, 1), 'utf8'); } catch (e) { /* ignora */ }
  }
  const fmtToken = t => t.slice(0, 4) + '-' + t.slice(4);

  // senha do programa: trava a tela; os arquivos continuam no disco
  let destravado = false;
  const travado = () => !!cfg().senhaHash && !destravado;
  const hashSenha = (s, salt) => crypto.scryptSync(String(s), salt, 32).toString('hex');
  function senhaConfere(s) {
    const c = cfg(); if (!c.senhaHash) return true;
    const a = Buffer.from(hashSenha(s, c.senhaSalt), 'hex'), b = Buffer.from(c.senhaHash, 'hex');
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }
  let falhasSenha = 0;
  ipcMain.on('senha:travado', (e) => { e.returnValue = travado(); });
  ipcMain.handle('senha:destravar', async (e, s) => {
    if (senhaConfere(s)) { destravado = true; falhasSenha = 0; return true; }
    falhasSenha++;
    await new Promise(r => setTimeout(r, Math.min(5000, 500 * falhasSenha)));
    return false;
  });
  ipcMain.handle('senha:tem', async () => !!cfg().senhaHash);
  ipcMain.handle('senha:definir', async (e, { atual, nova }) => {
    const c = cfg();
    if (c.senhaHash && !senhaConfere(atual)) return { ok: false, erro: 'A senha atual está incorreta.' };
    if (!nova) { c.senhaHash = ''; c.senhaSalt = ''; }
    else {
      if (String(nova).length < 4) return { ok: false, erro: 'Use pelo menos 4 caracteres.' };
      c.senhaSalt = crypto.randomBytes(16).toString('hex'); c.senhaHash = hashSenha(nova, c.senhaSalt);
    }
    destravado = true; salvarCfg();
    return { ok: true, tem: !!c.senhaHash };
  });
  const codigo = fmt => fmt ? fmtToken(cfg().token) : cfg().token;
  const trocarCodigo = () => { cfg().token = novoToken(); salvarCfg(); return fmtToken(cfg().token); };
  return { cfg, salvarCfg, travado, codigo, trocarCodigo };
}
module.exports = { criar };
