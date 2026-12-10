const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  load: () => ipcRenderer.sendSync('db:load'),
  save: (txt) => ipcRenderer.sendSync('db:save', txt),
  openData: () => ipcRenderer.send('open:data'),
  copy: (t) => ipcRenderer.send('copy', t),
  alert: (m) => ipcRenderer.sendSync('dlg:alert', m),
  confirm: (m) => ipcRenderer.sendSync('dlg:confirm', m),
  docAdd: (mid, nome, bytes) => ipcRenderer.invoke('doc:add', { mid, nome, bytes }),
  docOpen: (arq) => ipcRenderer.invoke('doc:open', arq),
  docDel: (arq) => ipcRenderer.invoke('doc:del', arq),
  docThumb: (arq) => ipcRenderer.invoke('doc:thumb', arq),
  savePdf: (nome) => ipcRenderer.invoke('pdf:save', nome),
  cfgInfo: () => ipcRenderer.invoke('cfg:info'),
  bkEscolher: (sug) => ipcRenderer.invoke('bk:escolher', sug),
  bkRemover: () => ipcRenderer.invoke('bk:remover'),
  bkAgora: () => ipcRenderer.invoke('bk:agora'),
  srvLigar: (on) => ipcRenderer.invoke('srv:ligar', on),
  srvNovoCodigo: () => ipcRenderer.invoke('srv:novoCodigo'),
  srvQr: (t) => ipcRenderer.invoke('srv:qr', t),
  abrirUrl: (u) => ipcRenderer.invoke('abrir:url', u),
  onExterno: (cb) => ipcRenderer.on('db:externo', (e, s) => cb(s))
});
