const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('aura', {
  getState: () => ipcRenderer.invoke('aura:get-state'),
  updateConfig: (patch) => ipcRenderer.invoke('aura:update-config', patch),
  applyTheme: (themeId) => ipcRenderer.invoke('aura:apply-theme', themeId),
  resetAllToWindowsDefault: () => ipcRenderer.invoke('aura:reset-defaults'),
  toggleCleanView: () => ipcRenderer.invoke('aura:toggle-clean-view'),

  launchItem: (targetPath) => ipcRenderer.invoke('aura:launch-item', targetPath),
  focusWindow: (hwnd) => ipcRenderer.invoke('aura:focus-window', hwnd),
  openExternalUrl: (url) => ipcRenderer.invoke('aura:open-url', url),
  systemAction: (action, extra) => ipcRenderer.invoke('aura:system-action', { action, ...extra }),

  // CoreAudio Master Volume & Per-App Mixer
  getAudioMixer: () => ipcRenderer.invoke('aura:get-audio-mixer'),
  setMasterVolume: (payload) => ipcRenderer.invoke('aura:set-master-volume', payload),
  setAppAudio: (payload) => ipcRenderer.invoke('aura:set-app-audio', payload),

  // Free Cloud AI Companion & Spatial Layout Director
  toggleAiWindow: () => ipcRenderer.send('aura:toggle-ai'),
  openAiWindow: () => ipcRenderer.invoke('aura:open-ai'),
  hideAiWindow: () => ipcRenderer.send('aura:hide-ai'),
  setAiWindowMode: (mode) => ipcRenderer.invoke('aura:ai-set-mode', mode),
  setAiAlwaysOnTop: (onTop) => ipcRenderer.invoke('aura:ai-set-on-top', onTop),
  getAiSettings: () => ipcRenderer.invoke('aura:ai-get-settings'),
  saveAiSettings: (settings) => ipcRenderer.invoke('aura:ai-save-settings', settings),
  testAiConnection: (settings) => ipcRenderer.invoke('aura:ai-test-key', settings),
  sendAiChat: (payload) => ipcRenderer.invoke('aura:ai-chat', payload),
  runExternalAiPrompt: (text) => ipcRenderer.invoke('aura:ai-run-prompt', text),
  abortAiChat: (reqId) => ipcRenderer.send('aura:ai-abort', reqId),
  getLayoutPresets: () => ipcRenderer.invoke('aura:get-layout-presets'),
  applyLayoutPreset: (presetId) => ipcRenderer.invoke('aura:apply-layout-preset', presetId),
  getWorkspaceScenes: () => ipcRenderer.invoke('aura:get-scenes'),
  applyWorkspaceScene: (sceneId) => ipcRenderer.invoke('aura:apply-scene', sceneId),
  undoAiAction: () => ipcRenderer.invoke('aura:ai-undo'),

  // Smart Clipboard Vault
  getClipboardHistory: () => ipcRenderer.invoke('aura:clipboard-get'),
  copyClipboardItem: (text) => ipcRenderer.invoke('aura:clipboard-copy', text),
  togglePinClipboardItem: (id) => ipcRenderer.invoke('aura:clipboard-pin', id),
  deleteClipboardItem: (id) => ipcRenderer.invoke('aura:clipboard-delete', id),
  clearClipboardHistory: () => ipcRenderer.invoke('aura:clipboard-clear'),

  // Aura Core // Deep System Performance Scanner & Optimizer
  openOptimizerWindow: () => ipcRenderer.send('aura:open-optimizer'),
  toggleOptimizerWindow: () => ipcRenderer.send('aura:toggle-optimizer'),
  optimizerWindowControl: (action) => ipcRenderer.send('aura:optimizer-win-control', action),
  scanPerformance: (opts) => ipcRenderer.invoke('aura:scan-performance', opts),
  runOptimizeAction: (payload) => ipcRenderer.invoke('aura:optimize-action', payload),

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
    const handler = (_e, data) => cb(data);
    ipcRenderer.on('aura:ai-shown', handler);
    return () => ipcRenderer.removeListener('aura:ai-shown', handler);
  },
  onAiModeChanged: (cb) => {
    const handler = (_e, mode) => cb(mode);
    ipcRenderer.on('aura:ai-mode', handler);
    return () => ipcRenderer.removeListener('aura:ai-mode', handler);
  },
  onAiStream: (cb) => {
    const handler = (_e, data) => cb(data);
    ipcRenderer.on('aura:ai-stream', handler);
    return () => ipcRenderer.removeListener('aura:ai-stream', handler);
  },
  onAiSettingsUpdate: (cb) => {
    const handler = (_e, data) => cb(data);
    ipcRenderer.on('aura:ai-settings-updated', handler);
    return () => ipcRenderer.removeListener('aura:ai-settings-updated', handler);
  },
  onExternalAiPrompt: (cb) => {
    const handler = (_e, text) => cb(text);
    ipcRenderer.on('aura:ai-external-prompt', handler);
    return () => ipcRenderer.removeListener('aura:ai-external-prompt', handler);
  },
  onClipboardUpdate: (cb) => {
    const handler = (_e, data) => cb(data);
    ipcRenderer.on('aura:clipboard-updated', handler);
    return () => ipcRenderer.removeListener('aura:clipboard-updated', handler);
  }
});
