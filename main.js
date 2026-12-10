const { app, BrowserWindow, ipcMain, shell, dialog, clipboard, Menu, nativeImage } = require('electron');
const path = require('path');
const fs = require('fs');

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

// ---- dados ----
ipcMain.on('db:load', (e) => {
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
  try {
    if (!valido(txt)) throw new Error('dados invalidos');
    fs.mkdirSync(backupDir(), { recursive: true });
    const bk = path.join(backupDir(), 'dados-' + hoje() + '.json');
    // primeira gravacao do dia: guarda o estado anterior como backup
    if (fs.existsSync(dataFile()) && !fs.existsSync(bk)) fs.copyFileSync(dataFile(), bk);
    const tmp = dataFile() + '.tmp';
    fs.writeFileSync(tmp, txt, 'utf8');
    fs.renameSync(tmp, dataFile());
    podarBackups();
    e.returnValue = true;
  } catch (err) {
    e.returnValue = false;
  }
});

ipcMain.on('open:data', () => { fs.mkdirSync(backupDir(), { recursive: true }); shell.openPath(dataDir()); });
ipcMain.on('copy', (e, t) => clipboard.writeText(String(t)));


// ---- documentos anexados (fotos e PDFs) ----
const docsDir = () => path.join(dataDir(), 'documentos');
function caminhoSeguro(rel) {
  const base = docsDir();
  const p = path.resolve(base, String(rel || ''));
  return p.startsWith(base + path.sep) ? p : null;
}
ipcMain.handle('doc:add', async (e, { mid, nome, bytes }) => {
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
    return { ok: true, arq, tam: buf.length };
  } catch (err) { return { ok: false }; }
});
ipcMain.handle('doc:open', async (e, arq) => {
  const p = caminhoSeguro(arq);
  if (!p || !fs.existsSync(p)) return false;
  return (await shell.openPath(p)) === '';
});
ipcMain.handle('doc:del', async (e, arq) => {
  const p = caminhoSeguro(arq);
  try { if (p && fs.existsSync(p)) fs.unlinkSync(p); return true; } catch (err) { return false; }
});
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
    if (r === 0) autoUpdater.quitAndInstall();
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
  app.whenReady().then(() => { criarJanela(); iniciarAtualizacao(); });
  app.on('window-all-closed', () => app.quit());
}
