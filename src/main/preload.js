const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('aura', {
  getState: () => ipcRenderer.invoke('aura:get-state'),
  updateConfig: (patch) => ipcRenderer.invoke('aura:update-config', patch),
  applyTheme: (themeId) => ipcRenderer.invoke('aura:apply-theme', themeId),
  resetAllToWindowsDefault: () => ipcRenderer.invoke('aura:reset-defaults'),

  launchItem: (targetPath) => ipcRenderer.invoke('aura:launch-item', targetPath),
  focusWindow: (hwnd) => ipcRenderer.invoke('aura:focus-window', hwnd),
  openExternalUrl: (url) => ipcRenderer.invoke('aura:open-url', url),
  systemAction: (action, extra) => ipcRenderer.invoke('aura:system-action', { action, ...extra }),

  // CoreAudio Master Volume & Per-App Mixer
  getAudioMixer: () => ipcRenderer.invoke('aura:get-audio-mixer'),
  setMasterVolume: (payload) => ipcRenderer.invoke('aura:set-master-volume', payload),
  setAppAudio: (payload) => ipcRenderer.invoke('aura:set-app-audio', payload),

  // Free Cloud AI Companion
  toggleAiWindow: () => ipcRenderer.send('aura:toggle-ai'),
  hideAiWindow: () => ipcRenderer.send('aura:hide-ai'),
  setAiAlwaysOnTop: (onTop) => ipcRenderer.invoke('aura:ai-set-on-top', onTop),
  getAiSettings: () => ipcRenderer.invoke('aura:ai-get-settings'),
  saveAiSettings: (settings) => ipcRenderer.invoke('aura:ai-save-settings', settings),
  sendAiChat: (payload) => ipcRenderer.invoke('aura:ai-chat', payload),
  abortAiChat: (reqId) => ipcRenderer.send('aura:ai-abort', reqId),

  rescanApps: () => ipcRenderer.invoke('aura:rescan-apps'),
  applyDesktopIconPack: (items) => ipcRenderer.invoke('aura:apply-icon-pack', items),
  restoreDesktopIcons: () => ipcRenderer.invoke('aura:restore-icons'),
  saveStaticWallpaper: (pngDataUrl) => ipcRenderer.invoke('aura:save-wallpaper', pngDataUrl),

  openControlCenter: (tab) => ipcRenderer.send('aura:open-control-center', tab),
  toggleLauncher: () => ipcRenderer.send('aura:toggle-launcher'),
  hideLauncher: () => ipcRenderer.send('aura:hide-launcher'),
  windowControl: (action) => ipcRenderer.send('aura:window-control', action),
  setIgnoreMouse: (windowName, ignore) => ipcRenderer.send('aura:set-ignore-mouse', { windowName, ignore }),

  onStateUpdate: (cb) => {
    const handler = (_e, data) => cb(data);
    ipcRenderer.on('aura:state-updated', handler);
    return () => ipcRenderer.removeListener('aura:state-updated', handler);
  },
  onTelemetry: (cb) => {
    const handler = (_e, data) => cb(data);
    ipcRenderer.on('aura:telemetry', handler);
    return () => ipcRenderer.removeListener('aura:telemetry', handler);
  },
  onAudioPulse: (cb) => {
    const handler = (_e, peak) => cb(peak);
    ipcRenderer.on('aura:audio-pulse', handler);
    return () => ipcRenderer.removeListener('aura:audio-pulse', handler);
  },
  onNavigateTab: (cb) => {
    const handler = (_e, tab) => cb(tab);
    ipcRenderer.on('aura:navigate-tab', handler);
    return () => ipcRenderer.removeListener('aura:navigate-tab', handler);
  },
  onLauncherShown: (cb) => {
    const handler = () => cb();
    ipcRenderer.on('aura:launcher-shown', handler);
    return () => ipcRenderer.removeListener('aura:launcher-shown', handler);
  },
  onAiShown: (cb) => {
    const handler = () => cb();
    ipcRenderer.on('aura:ai-shown', handler);
    return () => ipcRenderer.removeListener('aura:ai-shown', handler);
  },
  onAiStream: (cb) => {
    const handler = (_e, data) => cb(data);
    ipcRenderer.on('aura:ai-stream', handler);
    return () => ipcRenderer.removeListener('aura:ai-stream', handler);
  }
});
