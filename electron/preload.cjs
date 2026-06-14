'use strict';
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  isElectron: true,

  terminal: {
    spawn: () => ipcRenderer.invoke('terminal:spawn'),

    write: (id, data) => ipcRenderer.send('terminal:write', { id, data }),

    kill: (id) => ipcRenderer.send('terminal:kill', { id }),

    onData: (id, cb) => {
      const handler = (_event, data) => cb(data);
      ipcRenderer.on(`terminal:data:${id}`, handler);
      return () => ipcRenderer.removeListener(`terminal:data:${id}`, handler);
    },

    onExit: (id, cb) => {
      ipcRenderer.once(`terminal:exit:${id}`, (_event, code) => cb(code));
    },
  },

  info: () => ipcRenderer.invoke('terminal:info'),
});
