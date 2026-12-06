const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  load: () => ipcRenderer.sendSync('db:load'),
  save: (txt) => ipcRenderer.sendSync('db:save', txt),
  openData: () => ipcRenderer.send('open:data'),
  copy: (t) => ipcRenderer.send('copy', t),
  alert: (m) => ipcRenderer.sendSync('dlg:alert', m),
  confirm: (m) => ipcRenderer.sendSync('dlg:confirm', m)
});
