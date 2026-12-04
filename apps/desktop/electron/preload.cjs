// Sandbox-safe preload: expose remote sign-in to the renderer via IPC.
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("hermesAuth", {
  passwordLogin: (opts) => ipcRenderer.invoke("auth:password-login", opts),
});
