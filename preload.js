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
  savePdf: (nome) => ipcRenderer.invoke('pdf:save', nome)
});
