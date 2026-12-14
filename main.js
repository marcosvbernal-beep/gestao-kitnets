const { app, BrowserWindow, ipcMain, shell, dialog, clipboard, Menu, nativeImage } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { execFile } = require('child_process');
const crypto = require('crypto');
const Seg = require('./seguranca.js');
const Merge = require('./js/merge.js');
const Servidor = require('./servidor.js');
const { cfg, salvarCfg, travado, codigo, trocarCodigo } = Seg.criar({ app, ipcMain, dataDir: () => app.getPath('userData') });
let QRCode = null;
try { QRCode = require('qrcode'); } catch (e) { /* sem QR: o programa mostra so o endereco */ }

let win = null;

const dataDir = () => app.getPath('userData');
const dataFile = () => path.join(dataDir(), 'dados.json');
const backupDir = () => path.join(dataDir(), 'backups');
const hoje = () => {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
};

function valido(txt) {
  try { const d = JSON.parse(txt); return !!(d && d.kitnets); } catch (e) { return false; }
}

function listarBackups() {
  try {
    return fs.readdirSync(backupDir()).filter(f => /^dados-\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort();
  } catch (e) { return []; }
}

function lerBackupMaisRecente() {
  const arqs = listarBackups().reverse();
  for (const f of arqs) {
    try {
      const t = fs.readFileSync(path.join(backupDir(), f), 'utf8');
      if (valido(t)) return t;
    } catch (e) { /* tenta o proximo */ }
  }
  return null;
}

function podarBackups() {
  try {
    const arqs = listarBackups();
    while (arqs.length > 60) fs.unlinkSync(path.join(backupDir(), arqs.shift()));
  } catch (e) { /* ignora */ }
}


function lerDbArquivo() {
  try { const t = fs.readFileSync(dataFile(), 'utf8'); if (valido(t)) return JSON.parse(t); } catch (e) { /* sem arquivo */ }
  return null;
}
function gravarDb(txt) {
  fs.mkdirSync(backupDir(), { recursive: true });
  const bk = path.join(backupDir(), 'dados-' + hoje() + '.json');
  // primeira gravacao do dia: guarda o estado anterior como backup
  if (fs.existsSync(dataFile()) && !fs.existsSync(bk)) fs.copyFileSync(dataFile(), bk);
  const tmp = dataFile() + '.tmp';
  fs.writeFileSync(tmp, txt, 'utf8');
  fs.renameSync(tmp, dataFile());
  podarBackups();
  agendarEspelho();
}


// ---- dados ----
ipcMain.on('db:load', (e) => {
  if (travado()) { e.returnValue = null; return; }
  let txt = null;
  try { txt = fs.readFileSync(dataFile(), 'utf8'); } catch (x) { /* primeira execucao */ }
  if (txt && !valido(txt)) {
    try { fs.copyFileSync(dataFile(), path.join(dataDir(), 'corrompido-' + Date.now() + '.json')); } catch (x) { /* ignora */ }
    txt = null;
  }
  if (!txt) txt = lerBackupMaisRecente();
  e.returnValue = txt;
});

ipcMain.on('db:save', (e, txt) => {
  if (travado()) { e.returnValue = false; return; }
  try {
    if (!valido(txt)) throw new Error('dados invalidos');
    const doArq = lerDbArquivo();
    if (!doArq) { gravarDb(txt); e.returnValue = true; return; }
    // junta com o que o celular possa ter enviado enquanto a tela estava aberta
    const info = Merge.mergeInfo(doArq, JSON.parse(txt), { prefB: true });
    const out = JSON.stringify(info.db);
    gravarDb(out);
    e.returnValue = info.difereDeB ? out : true;
  } catch (err) {
    e.returnValue = false;
  }
});

// o celular enviou os dados dele: junta, grava e devolve o resultado
function sincronizarCelular(dbCel) {
  if (!dbCel || !Array.isArray(dbCel.kitnets)) throw new Error('dados invalidos');
  const doArq = lerDbArquivo();
  let out;
  if (!doArq) out = dbCel;
  else {
    const info = Merge.mergeInfo(doArq, dbCel);
    out = info.db;
    if (!info.difereDeA) { cfg().ultimaSyncCel = new Date().toISOString(); salvarCfg(); avisarTela(); return out; }
  }
  const txt = JSON.stringify(out);
  gravarDb(txt);
  cfg().ultimaSyncCel = new Date().toISOString(); salvarCfg();
  avisarTela(txt);
  return out;
}
function avisarTela(txt) {
  try { if (win && !win.isDestroyed()) win.webContents.send('db:externo', txt || ''); } catch (e) { /* ignora */ }
}

ipcMain.on('open:data', () => { fs.mkdirSync(backupDir(), { recursive: true }); shell.openPath(dataDir()); });
ipcMain.on('copy', (e, t) => clipboard.writeText(String(t)));


// ---- documentos anexados (fotos e PDFs) ----
const docsDir = () => path.join(dataDir(), 'documentos');
function caminhoSeguro(rel) {
  const base = docsDir();
  const p = path.resolve(base, String(rel || ''));
  return p.startsWith(base + path.sep) ? p : null;
}
function guardarDoc(mid, nome, bytes) {
  try {
    const id = String(parseInt(mid, 10));
    if (!/^\d+$/.test(id)) throw new Error('id');
    const buf = Buffer.from(bytes);
    if (buf.length > 40 * 1024 * 1024) throw new Error('grande');
    const limpo = String(nome || 'arquivo').replace(/[^\p{L}\p{N}. _-]/gu, '_').slice(-80);
    const dir = path.join(docsDir(), id);
    fs.mkdirSync(dir, { recursive: true });
    const arq = id + '/' + Date.now() + '-' + Math.random().toString(36).slice(2, 6) + '-' + limpo;
    fs.writeFileSync(path.join(docsDir(), arq), buf);
    agendarEspelho();
    return { ok: true, arq, tam: buf.length };
  } catch (err) { return { ok: false }; }
}
function apagarDocArq(arq) {
  const p = caminhoSeguro(arq);
  try { if (p && fs.existsSync(p)) fs.unlinkSync(p); return true; } catch (err) { return false; }
}
ipcMain.handle('doc:add', async (e, { mid, nome, bytes }) => guardarDoc(mid, nome, bytes));
ipcMain.handle('doc:open', async (e, arq) => {
  const p = caminhoSeguro(arq);
  if (!p || !fs.existsSync(p)) return false;
  return (await shell.openPath(p)) === '';
});
ipcMain.handle('doc:del', async (e, arq) => apagarDocArq(arq));
ipcMain.handle('doc:thumb', async (e, arq) => {
  const p = caminhoSeguro(arq);
  if (!p || !/\.(jpe?g|png|gif|bmp|webp)$/i.test(p) || !fs.existsSync(p)) return null;
  try {
    let img = nativeImage.createFromPath(p);
    if (img.isEmpty()) return null;
    if (img.getSize().width > 240) img = img.resize({ width: 240 });
    return img.toDataURL();
  } catch (err) { return null; }
});

// ---- PDF do contrato (imprime a janela no modo "contrato") ----
ipcMain.handle('pdf:save', async (e, nome) => {
  try {
    const data = await win.webContents.printToPDF({ pageSize: 'A4', printBackground: true, preferCSSPageSize: true });
    const r = await dialog.showSaveDialog(win, {
      title: 'Salvar contrato em PDF',
      defaultPath: path.join(app.getPath('documents'), String(nome || 'Contrato').replace(/[\\/:*?"<>|]/g, '') + '.pdf'),
      filters: [{ name: 'PDF', extensions: ['pdf'] }]
    });
    if (r.canceled || !r.filePath) return { ok: false, cancel: true };
    fs.writeFileSync(r.filePath, data);
    shell.showItemInFolder(r.filePath);
    return { ok: true, path: r.filePath };
  } catch (err) { return { ok: false }; }
});

// ---- backup extra (pasta espelho, ex.: Google Drive para computador) ----
let timerEspelho = null;
function agendarEspelho() {
  if (!cfg().backupExtra) return;
  clearTimeout(timerEspelho);
  timerEspelho = setTimeout(espelhar, 4000);
}
function espelhar() {
  const dest = cfg().backupExtra;
  if (!dest) return;
  try {
    fs.mkdirSync(dest, { recursive: true });
    if (fs.existsSync(dataFile())) {
      const tmp = path.join(dest, 'dados.json.tmp');
      fs.copyFileSync(dataFile(), tmp);
      fs.renameSync(tmp, path.join(dest, 'dados.json'));
      const bd = path.join(dest, 'backups');
      fs.mkdirSync(bd, { recursive: true });
      fs.copyFileSync(dataFile(), path.join(bd, 'dados-' + hoje() + '.json'));
      const lista = fs.readdirSync(bd).filter(f => /^dados-\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort();
      while (lista.length > 60) fs.unlinkSync(path.join(bd, lista.shift()));
    }
    if (fs.existsSync(docsDir())) fs.cpSync(docsDir(), path.join(dest, 'documentos'), { recursive: true, force: false });
    cfg().ultimoEspelho = new Date().toISOString();
    cfg().erroEspelho = '';
  } catch (err) {
    cfg().erroEspelho = String((err && err.message) || err);
  }
  salvarCfg();
}
function drivesSugeridos() {
  const achados = [];
  const tenta = p => { try { if (fs.statSync(p).isDirectory() && !achados.includes(p)) achados.push(p); } catch (e) { /* nao existe */ } };
  if (process.platform === 'win32') {
    for (let c = 68; c <= 90; c++) { const L = String.fromCharCode(c) + ':\\'; tenta(L + 'Meu Drive'); tenta(L + 'My Drive'); }
  }
  const h = os.homedir();
  ['Google Drive', 'Meu Drive', 'My Drive', path.join('Google Drive', 'Meu Drive'), path.join('Google Drive', 'My Drive')].forEach(n => tenta(path.join(h, n)));
  return achados;
}
ipcMain.handle('bk:escolher', async (e, sugestao) => {
  try {
    let base = null;
    if (sugestao && drivesSugeridos().includes(sugestao)) base = sugestao;
    else {
      const r = await dialog.showOpenDialog(win, { title: 'Escolha a pasta do backup extra', properties: ['openDirectory', 'createDirectory'] });
      if (r.canceled || !r.filePaths[0]) return { ok: false, cancel: true };
      base = r.filePaths[0];
    }
    const dest = path.basename(base) === 'Backup Gestao de Kitnets' ? base : path.join(base, 'Backup Gestao de Kitnets');
    const rel = path.relative(dataDir(), dest);
    if (!rel || (!rel.startsWith('..') && !path.isAbsolute(rel))) return { ok: false, erro: 'Escolha uma pasta fora da pasta de dados do programa.' };
    cfg().backupExtra = dest;
    salvarCfg();
    espelhar();
    return { ok: !cfg().erroEspelho, erro: cfg().erroEspelho };
  } catch (err) { return { ok: false, erro: String((err && err.message) || err) }; }
});
ipcMain.handle('bk:remover', async () => { cfg().backupExtra = ''; cfg().erroEspelho = ''; salvarCfg(); return true; });
ipcMain.handle('bk:agora', async () => { clearTimeout(timerEspelho); espelhar(); return { ok: !cfg().erroEspelho, erro: cfg().erroEspelho }; });

// ---- servidor do celular ----
let srv = null;
let erroServidor = '';
function ips() {
  const r = [];
  const ni = os.networkInterfaces();
  Object.keys(ni).forEach(nome => (ni[nome] || []).forEach(a => {
    if (a.family !== 'IPv4' || a.internal || a.address.startsWith('169.254.')) return;
    const p = a.address.split('.').map(Number);
    const ts = p[0] === 100 && p[1] >= 64 && p[1] <= 127;
    r.push({ ip: a.address, tipo: ts ? 'tailscale' : 'rede', nome });
  }));
  return r;
}
function ligarServidor() {
  if (srv) return;
  erroServidor = '';
  srv = Servidor.iniciar({
    porta: Number(cfg().porta) || 8765,
    raiz: __dirname,
    versao: app.getVersion(),
    getToken: () => codigo(),
    sync: sincronizarCelular,
    salvarDoc: guardarDoc,
    caminhoDoc: caminhoSeguro,
    apagarDoc: apagarDocArq,
    onErro: (e) => {
      erroServidor = e && e.code === 'EADDRINUSE' ? 'A porta ' + cfg().porta + ' já está em uso por outro programa.' : String((e && e.message) || e);
      try { srv && srv.close(); } catch (x) { /* ignora */ }
      srv = null;
    }
  });
}
function desligarServidor() {
  if (!srv) return;
  try { srv.close(); if (srv.closeAllConnections) srv.closeAllConnections(); } catch (e) { /* ignora */ }
  srv = null;
}
ipcMain.handle('cfg:info', async () => {
  const c = cfg();
  return {
    versao: app.getVersion(), servidorAtivo: !!c.servidorAtivo, servidorOn: !!(srv && srv.listening), erroServidor,
    porta: c.porta, token: codigo(true), ips: ips(), backupExtra: c.backupExtra, drives: drivesSugeridos(),
    ultimoEspelho: c.ultimoEspelho, erroEspelho: c.erroEspelho, ultimaSyncCel: c.ultimaSyncCel
  };
});
ipcMain.handle('srv:ligar', async (e, on) => {
  cfg().servidorAtivo = !!on; salvarCfg();
  if (on) ligarServidor(); else desligarServidor();
  await new Promise(r => setTimeout(r, 300)); // da tempo de detectar porta ocupada
  return { ok: !on || !!(srv && srv.listening), erro: erroServidor };
});
function tsExe() {
  const cands = process.platform === 'win32' ? ['C:\\Program Files\\Tailscale\\tailscale.exe', 'C:\\Program Files (x86)\\Tailscale\\tailscale.exe'] : ['/usr/bin/tailscale', '/usr/local/bin/tailscale', '/Applications/Tailscale.app/Contents/MacOS/Tailscale'];
  for (const c of cands) { try { if (fs.existsSync(c)) return c; } catch (e) { /* segue */ } }
  return 'tailscale';
}
function tsRun(args) {
  return new Promise(resolve => execFile(tsExe(), args, { timeout: 20000, windowsHide: true }, (err, out, serr) => resolve({ err, out: String(out || ''), serr: String(serr || '') })));
}
async function tsDns() {
  const r = await tsRun(['status', '--json']);
  if (r.err) return '';
  try { const j = JSON.parse(r.out); return String((j.Self && j.Self.DNSName) || '').replace(/\.$/, ''); } catch (e) { return ''; }
}
ipcMain.handle('ts:info', async () => ({ dns: await tsDns(), https: !!cfg().tsHttps }));
ipcMain.handle('ts:https', async (e, on) => {
  const dns = await tsDns();
  if (!dns) return { ok: false, erro: 'Não encontrei o Tailscale ligado neste PC. Abra o Tailscale, entre na conta e tente de novo.' };
  const r = on ? await tsRun(['serve', '--bg', String(Number(cfg().porta) || 8765)]) : await tsRun(['serve', 'reset']);
  const txt = (r.out + '\n' + r.serr).trim();
  if (r.err && on) return { ok: false, erro: txt || 'O Tailscale não aceitou o comando.', dns };
  cfg().tsHttps = !!on; salvarCfg();
  return { ok: true, dns, saida: txt };
});
ipcMain.handle('srv:novoCodigo', async () => trocarCodigo());
ipcMain.handle('srv:qr', async (e, texto) => {
  if (!QRCode) return null;
  try { return await QRCode.toDataURL(String(texto), { margin: 1, width: 260 }); } catch (err) { return null; }
});
const HOSTS_OK = ['tailscale.com', 'github.com', 'login.tailscale.com', 'play.google.com', 'www.google.com', 'google.com', 'drive.google.com', 'support.google.com'];
ipcMain.handle('abrir:url', async (e, u) => {
  try {
    const x = new URL(String(u));
    if (x.protocol !== 'https:' || !HOSTS_OK.includes(x.hostname)) return false;
    await shell.openExternal(x.href); return true;
  } catch (err) { return false; }
});

// ---- caixas de dialogo nativas (evitam o bug de foco do alert() no Windows) ----
ipcMain.on('dlg:alert', (e, m) => {
  dialog.showMessageBoxSync(win, { type: 'info', title: 'Gestão de Kitnets', message: String(m), buttons: ['OK'] });
  win.webContents.focus();
  e.returnValue = true;
});
ipcMain.on('dlg:confirm', (e, m) => {
  const r = dialog.showMessageBoxSync(win, { type: 'question', title: 'Gestão de Kitnets', message: String(m), buttons: ['Sim', 'Não'], defaultId: 1, cancelId: 1 });
  win.webContents.focus();
  e.returnValue = (r === 0);
});

// ---- atualizacao automatica (via GitHub Releases) ----
function iniciarAtualizacao() {
  if (!app.isPackaged) return;
  let autoUpdater;
  try { ({ autoUpdater } = require('electron-updater')); } catch (e) { return; }
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.on('error', () => { /* sem internet ou sem versao nova: ignora em silencio */ });
  autoUpdater.on('update-downloaded', (info) => {
    const r = dialog.showMessageBoxSync(win, {
      type: 'info',
      title: 'Gestão de Kitnets',
      message: 'A versão ' + info.version + ' está pronta para instalar.',
      detail: 'Quer reiniciar o programa agora para atualizar? Seus dados não serão afetados.',
      buttons: ['Reiniciar agora', 'Depois'],
      defaultId: 0,
      cancelId: 1
    });
    if (r === 0) autoUpdater.quitAndInstall(true, true);
  });
  const verificar = () => { try { autoUpdater.checkForUpdates().catch(() => {}); } catch (e) { /* ignora */ } };
  setTimeout(verificar, 8000);
  setInterval(verificar, 6 * 60 * 60 * 1000);
}

function criarJanela() {
  win = new BrowserWindow({
    width: 1300, height: 850, minWidth: 900, minHeight: 600,
    title: 'Gestão de Kitnets v' + app.getVersion(),
    autoHideMenuBar: true,
    backgroundColor: '#f4f6f8',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });
  win.on('page-title-updated', (e) => e.preventDefault());
  win.loadFile(path.join(__dirname, 'index.html'));
  // links do WhatsApp abrem no navegador padrao do Windows
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https:\/\/(wa\.me|api\.whatsapp\.com|web\.whatsapp\.com)\//.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  // o programa nunca navega para outro lugar (evita abrir arquivos soltos na janela)
  win.webContents.on('will-navigate', (e) => e.preventDefault());
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  Menu.setApplicationMenu(null);
  app.on('second-instance', () => {
    if (win) { if (win.isMinimized()) win.restore(); win.focus(); }
  });
  app.whenReady().then(() => { criarJanela(); iniciarAtualizacao(); if (cfg().servidorAtivo) ligarServidor(); });
  app.on('before-quit', () => { desligarServidor(); });
  app.on('window-all-closed', () => app.quit());
}
