const {
  app,
  BrowserWindow,
  ipcMain,
  Tray,
  Menu,
  globalShortcut,
  screen,
  shell,
  nativeImage
} = require('electron');
const path = require('path');
const fs = require('fs');
const { NativeBridge } = require('./nativeBridge');
const { THEMES, DEFAULT_CONFIG } = require('../shared/themes');

// Portable self-contained data storage
const portableDataDir = path.join(__dirname, '../../data');
try {
  fs.mkdirSync(portableDataDir, { recursive: true });
  app.setPath('userData', portableDataDir);
} catch (_) {}

app.commandLine.appendSwitch('enable-transparent-visuals');

const isVerifyMode = process.argv.includes('--verify-startup');

const gotLock = app.requestSingleInstanceLock();
if (!gotLock && !isVerifyMode) {
  app.quit();
}

let controlWindow = null;
let capsuleWindow = null;
let dockWindow = null;
let desktopWindow = null;
let launcherWindow = null;
let aiWindow = null;
let tray = null;
let nativeBridge = null;
let telemetryTimer = null;
let isQuitting = false;
const activeAiAborts = new Map();
let cachedGeminiModel = null;
let cachedGroqModel = null;
let cachedOpenRouterFreeModel = null;

let config = null;
let scannedApps = [];
let desktopItems = [];
let lastTelemetry = {
  cpu: 8,
  audioPeak: 0,
  masterVolume: 75,
  masterMuted: false,
  ramPercent: 45,
  ramUsedGb: 7.2,
  ramTotalGb: 16,
  diskPercent: 60,
  diskUsedGb: 300,
  diskTotalGb: 512,
  hasBattery: false,
  batteryPercent: 100,
  isCharging: true,
  uptimeSec: 3600,
  foregroundMaximized: false,
  activeAppName: 'Aura OS',
  mediaTitle: '',
  mediaApp: '',
  openWindows: [],
  desktopIconsVisible: true
};

const iconCache = new Map();

function getConfigPath() {
  return path.join(app.getPath('userData'), 'aura-v2-config.json');
}
function getIconsStorageDir() {
  return path.join(app.getPath('userData'), 'custom-icons');
}
function getWallpapersDir() {
  return path.join(app.getPath('userData'), 'wallpapers');
}
function getAiSecretsPath() {
  return path.join(app.getPath('userData'), 'aura-ai-secrets.json');
}

function loadAiSecrets() {
  try {
    const p = getAiSecretsPath();
    if (fs.existsSync(p)) {
      return JSON.parse(fs.readFileSync(p, 'utf8')) || {};
    }
  } catch (_) {}
  return {};
}

function saveAiSecrets(patch) {
  try {
    const next = { ...loadAiSecrets(), ...patch };
    fs.mkdirSync(path.dirname(getAiSecretsPath()), { recursive: true });
    fs.writeFileSync(getAiSecretsPath(), JSON.stringify(next, null, 2), 'utf8');
    return next;
  } catch (_) {
    return {};
  }
}

function deepMerge(target, source) {
  if (!source || typeof source !== 'object') return target;
  const out = Array.isArray(target) ? [...target] : { ...target };
  for (const key of Object.keys(source)) {
    const sv = source[key];
    const tv = out[key];
    if (sv && typeof sv === 'object' && !Array.isArray(sv) && tv && typeof tv === 'object' && !Array.isArray(tv)) {
      out[key] = deepMerge(tv, sv);
    } else {
      out[key] = sv;
    }
  }
  return out;
}

function loadConfig() {
  try {
    const p = getConfigPath();
    if (fs.existsSync(p)) {
      const raw = JSON.parse(fs.readFileSync(p, 'utf8'));
      if (raw && raw.version === 2 && THEMES[raw.themeId]) {
        config = deepMerge(DEFAULT_CONFIG, raw);
        return;
      }
    }
  } catch (_) {}
  config = JSON.parse(JSON.stringify(DEFAULT_CONFIG));
}

function saveConfig() {
  try {
    fs.mkdirSync(path.dirname(getConfigPath()), { recursive: true });
    fs.writeFileSync(getConfigPath(), JSON.stringify(config, null, 2), 'utf8');
  } catch (_) {}
}

function getEffectiveTheme() {
  const base = THEMES[config.themeId] || THEMES.aether;
  if (config.customOverrides && config.customOverrides.enabled) {
    return {
      ...base,
      accent: config.customOverrides.accent || base.accent,
      accent2: config.customOverrides.accent2 || base.accent2,
      radiusPx: config.customOverrides.radiusPx ?? base.radiusPx,
      glowStrength: config.customOverrides.glowStrength ?? base.glowStrength
    };
  }
  return base;
}

function getFullState() {
  return {
    config,
    themes: THEMES,
    effectiveTheme: getEffectiveTheme(),
    apps: scannedApps,
    desktopItems,
    telemetry: lastTelemetry
  };
}

function allWindows() {
  return [controlWindow, capsuleWindow, dockWindow, desktopWindow, launcherWindow, aiWindow].filter(
    (w) => w && !w.isDestroyed()
  );
}

async function applyOverlayWindowStyle(win, noActivate = true) {
  if (!win || win.isDestroyed() || !nativeBridge) return null;
  const hwnd = getWindowHwndString(win);
  if (!hwnd || hwnd === '0') return null;
  try {
    return await nativeBridge.call('style_overlay_window', { hwnd, noActivate });
  } catch (_) {
    return null;
  }
}

function broadcastState() {
  const st = getFullState();
  for (const win of allWindows()) {
    win.webContents.send('aura:state-updated', st);
  }
}

function broadcastTelemetry() {
  for (const win of [controlWindow, capsuleWindow, dockWindow, desktopWindow]) {
    if (win && !win.isDestroyed()) {
      win.webContents.send('aura:telemetry', lastTelemetry);
    }
  }
}

function broadcastAudioPulse(peak) {
  for (const win of [capsuleWindow, desktopWindow, controlWindow]) {
    if (win && !win.isDestroyed()) {
      win.webContents.send('aura:audio-pulse', peak);
    }
  }
}

function createTrayIconImage() {
  const size = 32;
  const buf = Buffer.alloc(size * size * 4);
  const cx = (size - 1) / 2;
  const cy = (size - 1) / 2;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (x - cx) / cx;
      const dy = (y - cy) / cy;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const idx = (y * size + x) * 4;
      if (dist <= 0.92) {
        const edge = dist > 0.78 ? Math.max(0, (0.92 - dist) / 0.14) : 1;
        const ring = Math.abs(dist - 0.56) < 0.09 || dist < 0.25 ? 1 : 0.25;
        const r = Math.min(255, Math.round(129 * (1 - ring * 0.4) + 255 * ring * 0.4));
        const g = Math.min(255, Math.round(140 * (1 - ring * 0.4) + 255 * ring * 0.4));
        const b = 248;
        buf[idx] = b;
        buf[idx + 1] = g;
        buf[idx + 2] = r;
        buf[idx + 3] = Math.round(255 * edge);
      }
    }
  }
  return nativeImage.createFromBitmap(buf, { width: size, height: size });
}

function getWindowHwndString(win) {
  try {
    const buf = win.getNativeWindowHandle();
    if (buf.length >= 8) return buf.readBigUInt64LE(0).toString();
    return buf.readUInt32LE(0).toString();
  } catch (_) {
    return '0';
  }
}

async function resolveIconDataUrl(filePath) {
  if (!filePath) return null;
  const ext = path.extname(filePath).toLowerCase();
  if (ext !== '.exe' && ext !== '.ico') return null;
  if (iconCache.has(filePath)) return iconCache.get(filePath);
  try {
    if (fs.existsSync(filePath)) {
      const img = await app.getFileIcon(filePath, { size: 'large' });
      if (img && !img.isEmpty()) {
        const url = img.toDataURL();
        iconCache.set(filePath, url);
        return url;
      }
    }
  } catch (_) {}
  return null;
}

async function scanAndEnrichApps() {
  if (!nativeBridge) return;
  try {
    const res = await nativeBridge.call('scan_apps', {}, 15000);
    const rawApps = Array.isArray(res.apps) ? res.apps : [];
    const rawDesktop = Array.isArray(res.desktopItems) ? res.desktopItems : [];

    for (const item of rawDesktop.slice(0, 60)) {
      if (!item.iconDataUrl) {
        const cand = item.targetPath && fs.existsSync(item.targetPath) ? item.targetPath : item.path;
        item.iconDataUrl = await resolveIconDataUrl(cand);
      }
    }

    for (const appItem of rawApps.slice(0, 90)) {
      if (!appItem.iconDataUrl) {
        appItem.iconDataUrl = await resolveIconDataUrl(appItem.iconSourcePath || appItem.launchPath);
      }
    }

    scannedApps = rawApps;
    desktopItems = rawDesktop;

    if (!Array.isArray(config.dock.pinnedApps) || config.dock.pinnedApps.length === 0) {
      config.dock.pinnedApps = buildInitialDockApps(rawApps);
      saveConfig();
    } else {
      for (const pin of config.dock.pinnedApps) {
        if (pin.launchPath && !pin.builtinId && !pin.iconDataUrl) {
          pin.iconDataUrl = await resolveIconDataUrl(pin.iconSourcePath || pin.launchPath);
        }
      }
    }
  } catch (_) {}
}

function buildInitialDockApps(appsList) {
  const pinned = [
    { id: 'builtin-explorer', builtinId: 'explorer', name: 'סייר הקבצים', launchPath: 'explorer.exe' }
  ];

  const preferred = [
    'chrome',
    'brave',
    'edge',
    'firefox',
    'code',
    'antigravity',
    'blender',
    'discord',
    'spotify',
    'steam'
  ];
  const used = new Set();
  for (const kw of preferred) {
    if (used.size >= 5) break;
    const m = appsList.find((a) => a.name.toLowerCase().includes(kw) && !used.has(a.launchPath));
    if (m) {
      used.add(m.launchPath);
      pinned.push({
        id: 'pin-' + used.size + '-' + Date.now(),
        name: m.name,
        launchPath: m.launchPath,
        iconSourcePath: m.iconSourcePath,
        iconDataUrl: m.iconDataUrl || null
      });
    }
  }

  pinned.push({ id: 'builtin-settings', builtinId: 'ms-settings', name: 'הגדרות Windows', launchPath: 'ms-settings:' });
  return pinned;
}

// ==================== Windows Creation ====================

function createControlWindow() {
  if (controlWindow && !controlWindow.isDestroyed()) {
    controlWindow.show();
    controlWindow.focus();
    return;
  }

  controlWindow = new BrowserWindow({
    width: 1220,
    height: 820,
    minWidth: 980,
    minHeight: 680,
    frame: false,
    backgroundColor: '#070910',
    title: 'Aura OS // Studio 2.0',
    icon: createTrayIconImage(),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  controlWindow.loadFile(path.join(__dirname, '../renderer/control-center.html'));

  controlWindow.on('close', (e) => {
    if (!isQuitting && !isVerifyMode) {
      e.preventDefault();
      controlWindow.hide();
    }
  });
}

function getCapsuleBounds() {
  const primary = screen.getPrimaryDisplay();
  const w = 680;
  const h = 232;
  const x = Math.round(primary.bounds.x + (primary.bounds.width - w) / 2);
  const y = primary.bounds.y + 4;
  return { x, y, width: w, height: h };
}

function createCapsuleWindow() {
  if (config.capsule && config.capsule.enabled === false) {
    if (capsuleWindow && !capsuleWindow.isDestroyed()) {
      capsuleWindow.close();
      capsuleWindow = null;
    }
    return;
  }

  if (capsuleWindow && !capsuleWindow.isDestroyed()) {
    capsuleWindow.setBounds(getCapsuleBounds());
    capsuleWindow.showInactive();
    return;
  }

  capsuleWindow = new BrowserWindow({
    ...getCapsuleBounds(),
    title: '',
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    resizable: false,
    movable: false,
    skipTaskbar: true,
    hasShadow: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  capsuleWindow.setAlwaysOnTop(true, 'pop-up-menu');
  capsuleWindow.setIgnoreMouseEvents(true, { forward: true });
  applyOverlayWindowStyle(capsuleWindow, true);
  capsuleWindow.webContents.on('did-finish-load', () => {
    applyOverlayWindowStyle(capsuleWindow, true);
    if (capsuleWindow && !capsuleWindow.isDestroyed()) {
      capsuleWindow.setAlwaysOnTop(true, 'pop-up-menu');
      capsuleWindow.setIgnoreMouseEvents(true, { forward: true });
    }
  });
  capsuleWindow.loadFile(path.join(__dirname, '../renderer/capsule.html'));
}

function getDockBounds() {
  const primary = screen.getPrimaryDisplay();
  const { x, y, width, height } = primary.bounds;
  const w = Math.min(width - 40, 1200);
  const h = 136;
  const posX = Math.round(x + (width - w) / 2);
  const posY = y + height - h - (config.taskbar.mode === 'dock_only' ? 6 : 48);
  return { x: posX, y: posY, width: w, height: h };
}

function createDockWindow() {
  if (!config.dock.enabled) {
    if (dockWindow && !dockWindow.isDestroyed()) {
      dockWindow.close();
      dockWindow = null;
    }
    return;
  }

  if (dockWindow && !dockWindow.isDestroyed()) {
    dockWindow.setBounds(getDockBounds());
    dockWindow.showInactive();
    return;
  }

  dockWindow = new BrowserWindow({
    ...getDockBounds(),
    title: '',
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    resizable: false,
    movable: false,
    skipTaskbar: true,
    hasShadow: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  dockWindow.setAlwaysOnTop(true, 'pop-up-menu');
  dockWindow.setIgnoreMouseEvents(true, { forward: true });
  applyOverlayWindowStyle(dockWindow, true);
  dockWindow.webContents.on('did-finish-load', () => {
    applyOverlayWindowStyle(dockWindow, true);
    if (dockWindow && !dockWindow.isDestroyed()) {
      dockWindow.setAlwaysOnTop(true, 'pop-up-menu');
      dockWindow.setIgnoreMouseEvents(true, { forward: true });
    }
  });
  dockWindow.loadFile(path.join(__dirname, '../renderer/dock.html'));
}

function createDesktopWindow() {
  const needLayer =
    config.widgets.enabled || config.desktop.portalsEnabled || config.wallpaper.liveEnabled;

  if (!needLayer) {
    if (desktopWindow && !desktopWindow.isDestroyed()) {
      desktopWindow.close();
      desktopWindow = null;
    }
    return;
  }

  const bounds = screen.getPrimaryDisplay().bounds;
  if (desktopWindow && !desktopWindow.isDestroyed()) {
    desktopWindow.setBounds(bounds);
    desktopWindow.setIgnoreMouseEvents(true, { forward: true });
    return;
  }

  desktopWindow = new BrowserWindow({
    x: bounds.x,
    y: bounds.y,
    width: bounds.width,
    height: bounds.height,
    frame: false,
    transparent: true,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    skipTaskbar: true,
    hasShadow: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  desktopWindow.loadFile(path.join(__dirname, '../renderer/desktop-layer.html'));

  desktopWindow.webContents.on('did-finish-load', async () => {
    if (!desktopWindow || desktopWindow.isDestroyed()) return;
    const hwnd = getWindowHwndString(desktopWindow);
    if (nativeBridge && hwnd !== '0') {
      try {
        await nativeBridge.call('pin_desktop_window', { hwnd, pin: true });
      } catch (_) {}
    }
    desktopWindow.setIgnoreMouseEvents(true, { forward: true });
  });
}

function createLauncherWindow() {
  if (launcherWindow && !launcherWindow.isDestroyed()) return;

  const primary = screen.getPrimaryDisplay();
  const w = 740;
  const h = 520;
  const x = Math.round(primary.bounds.x + (primary.bounds.width - w) / 2);
  const y = Math.round(primary.bounds.y + primary.bounds.height * 0.18);

  launcherWindow = new BrowserWindow({
    x,
    y,
    width: w,
    height: h,
    title: '',
    show: false,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    resizable: false,
    skipTaskbar: true,
    hasShadow: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  launcherWindow.setAlwaysOnTop(true, 'screen-saver');
  launcherWindow.webContents.on('did-finish-load', () => {
    applyOverlayWindowStyle(launcherWindow, false);
  });
  launcherWindow.loadFile(path.join(__dirname, '../renderer/launcher.html'));

  launcherWindow.on('blur', () => {
    if (launcherWindow && !launcherWindow.isDestroyed() && launcherWindow.isVisible()) {
      launcherWindow.hide();
    }
  });
}

function getDefaultAiBounds() {
  const primary = screen.getPrimaryDisplay();
  const w = 388;
  const h = 524;
  const x = primary.bounds.x + 26;
  const y = Math.max(primary.bounds.y + 60, primary.bounds.y + primary.bounds.height - h - 110);
  return { x, y, width: w, height: h };
}

function createAiWindow(showImmediately = false) {
  if (aiWindow && !aiWindow.isDestroyed()) {
    if (showImmediately) {
      aiWindow.show();
      aiWindow.focus();
      aiWindow.webContents.send('aura:ai-shown');
    }
    return;
  }

  const bounds = getDefaultAiBounds();
  aiWindow = new BrowserWindow({
    ...bounds,
    title: '',
    show: showImmediately,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    resizable: false,
    skipTaskbar: true,
    hasShadow: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  const pinTop = config.ai ? config.ai.alwaysOnTop !== false : true;
  aiWindow.setAlwaysOnTop(pinTop, 'floating');
  applyOverlayWindowStyle(aiWindow, false);

  aiWindow.webContents.on('did-finish-load', () => {
    applyOverlayWindowStyle(aiWindow, false);
    if (showImmediately && aiWindow && !aiWindow.isDestroyed()) {
      aiWindow.show();
      aiWindow.focus();
      aiWindow.webContents.send('aura:ai-shown');
    }
  });

  aiWindow.on('close', (e) => {
    if (!isQuitting && !isVerifyMode) {
      e.preventDefault();
      aiWindow.hide();
    }
  });

  aiWindow.loadFile(path.join(__dirname, '../renderer/ai-companion.html'));
}

function toggleAiWindow() {
  if (!aiWindow || aiWindow.isDestroyed()) {
    createAiWindow(true);
    return;
  }
  if (aiWindow.isVisible()) {
    aiWindow.hide();
  } else {
    applyOverlayWindowStyle(aiWindow, false);
    aiWindow.show();
    aiWindow.focus();
    aiWindow.webContents.send('aura:ai-shown');
  }
}

function toggleLauncher() {
  if (!launcherWindow || launcherWindow.isDestroyed()) createLauncherWindow();
  if (launcherWindow.isVisible()) {
    launcherWindow.hide();
  } else {
    const primary = screen.getPrimaryDisplay();
    const w = 740;
    const h = 520;
    launcherWindow.setBounds({
      x: Math.round(primary.bounds.x + (primary.bounds.width - w) / 2),
      y: Math.round(primary.bounds.y + primary.bounds.height * 0.18),
      width: w,
      height: h
    });
    launcherWindow.show();
    launcherWindow.focus();
    launcherWindow.webContents.send('aura:launcher-shown');
  }
}

function createSystemTray() {
  tray = new Tray(createTrayIconImage());
  tray.setToolTip('Aura OS 2.0 — Spatial Desktop');
  rebuildTrayMenu();
  tray.on('click', () => createControlWindow());
}

function rebuildTrayMenu() {
  if (!tray) return;

  const worldItems = Object.values(THEMES).map((t) => ({
    label: `${t.hebrewName} (${t.name})`,
    type: 'radio',
    checked: config.themeId === t.id,
    click: () => applyThemeById(t.id)
  }));

  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: 'פתח את Aura Studio 2.0', click: () => createControlWindow() },
      { label: 'Aura Cloud AI — עוזר חכם חינמי (Alt+A)', click: () => toggleAiWindow() },
      { label: 'שורת פקודות מרחבית (Alt+Space)', click: () => toggleLauncher() },
      { type: 'separator' },
      { label: 'עולם עיצוב', submenu: worldItems },
      {
        label: config.desktop.nativeIconsVisible ? 'הסתר אייקוני Windows בדסקטופ' : 'הצג אייקוני Windows בדסקטופ',
        click: () => applyConfigUpdate({ desktop: { nativeIconsVisible: !config.desktop.nativeIconsVisible } })
      },
      {
        label: 'החזר שורת משימות למצב רגיל',
        click: () => applyConfigUpdate({ taskbar: { mode: 'default', opacity: 255 } })
      },
      { type: 'separator' },
      {
        label: 'סגירה מלאה של Aura OS',
        click: async () => {
          isQuitting = true;
          if (nativeBridge) await nativeBridge.stop();
          app.quit();
        }
      }
    ])
  );
}

// ==================== Config & Theme Sync ====================

async function syncNativeState() {
  if (!nativeBridge) return;
  try {
    await nativeBridge.call('set_taskbar', {
      mode: config.taskbar.mode,
      opacity: config.taskbar.opacity,
      tintHex: config.taskbar.tintHex
    });
  } catch (_) {}
}

async function applyConfigUpdate(patch) {
  const prevTb = JSON.stringify(config.taskbar);
  const prevNative = config.desktop.nativeIconsVisible;
  const prevDock = config.dock.enabled;
  const prevCap = config.capsule?.enabled;

  config = deepMerge(config, patch);
  saveConfig();

  if (JSON.stringify(config.taskbar) !== prevTb && nativeBridge) {
    try {
      await nativeBridge.call('set_taskbar', {
        mode: config.taskbar.mode,
        opacity: config.taskbar.opacity,
        tintHex: config.taskbar.tintHex
      });
    } catch (_) {}
  }

  if (config.desktop.nativeIconsVisible !== prevNative && nativeBridge) {
    try {
      const r = await nativeBridge.call('set_desktop_icons', {
        visible: config.desktop.nativeIconsVisible
      });
      lastTelemetry.desktopIconsVisible = r.visible;
    } catch (_) {}
  }

  if (config.capsule?.enabled !== prevCap) createCapsuleWindow();
  if (config.dock.enabled !== prevDock || JSON.stringify(config.taskbar) !== prevTb) createDockWindow();

  createDesktopWindow();
  rebuildTrayMenu();
  broadcastState();
  return getFullState();
}

async function applyThemeById(themeId) {
  const theme = THEMES[themeId];
  if (!theme) return getFullState();

  return applyConfigUpdate({
    themeId: theme.id,
    customOverrides: {
      enabled: false,
      accent: theme.accent,
      accent2: theme.accent2,
      radiusPx: theme.radiusPx,
      glowStrength: theme.glowStrength
    },
    taskbar: {
      mode: theme.taskbarMode,
      opacity: theme.taskbarOpacity,
      tintHex: theme.taskbarTint
    },
    desktop: {
      activeIconPackStyle: theme.iconStyle
    },
    wallpaper: {
      preset: theme.wallpaperPreset
    }
  });
}

// ==================== IPC ====================

function registerIpc() {
  ipcMain.handle('aura:get-state', () => getFullState());
  ipcMain.handle('aura:update-config', (_e, patch) => applyConfigUpdate(patch));
  ipcMain.handle('aura:apply-theme', (_e, id) => applyThemeById(id));

  ipcMain.handle('aura:reset-defaults', async () => {
    if (nativeBridge) {
      try {
        await nativeBridge.call('set_taskbar', { mode: 'default', opacity: 255 });
        await nativeBridge.call('set_desktop_icons', { visible: true });
        await nativeBridge.call('restore_icons', { storageDir: getIconsStorageDir() });
      } catch (_) {}
    }
    config.taskbar.mode = 'default';
    config.taskbar.opacity = 255;
    config.desktop.nativeIconsVisible = true;
    config.wallpaper.liveEnabled = false;
    saveConfig();
    createDockWindow();
    createDesktopWindow();
    rebuildTrayMenu();
    broadcastState();
    return getFullState();
  });

  ipcMain.handle('aura:focus-window', async (_e, hwnd) => {
    if (!nativeBridge || !hwnd) return { ok: false };
    return nativeBridge.call('focus_window', { hwnd });
  });

  ipcMain.handle('aura:launch-item', async (_e, targetPath) => {
    if (!targetPath) return false;
    try {
      if (targetPath === 'aura-control') {
        createControlWindow();
        return true;
      }
      if (targetPath === 'aura-search') {
        toggleLauncher();
        return true;
      }
      if (targetPath === 'aura-ai') {
        toggleAiWindow();
        return true;
      }
      if (targetPath === 'explorer.exe') {
        await shell.openPath(app.getPath('home'));
        return true;
      }
      if (targetPath.startsWith('ms-') || targetPath.startsWith('http://') || targetPath.startsWith('https://')) {
        await shell.openExternal(targetPath);
        return true;
      }
      if (targetPath === 'shell:RecycleBinFolder') {
        const { exec } = require('child_process');
        exec('explorer.exe shell:RecycleBinFolder');
        return true;
      }
      const err = await shell.openPath(targetPath);
      return !err;
    } catch (_) {
      return false;
    }
  });

  ipcMain.handle('aura:open-url', async (_e, url) => {
    if (url && (url.startsWith('https://') || url.startsWith('http://') || url.startsWith('ms-'))) {
      await shell.openExternal(url);
      return true;
    }
    return false;
  });

  ipcMain.handle('aura:system-action', async (_e, payload) => {
    if (!nativeBridge) return { ok: false };
    const res = await nativeBridge.call('system_action', payload);
    if (typeof res.desktopIconsVisible === 'boolean') {
      config.desktop.nativeIconsVisible = res.desktopIconsVisible;
      lastTelemetry.desktopIconsVisible = res.desktopIconsVisible;
      saveConfig();
      rebuildTrayMenu();
      broadcastState();
    }
    if (typeof res.masterVolume === 'number') {
      lastTelemetry.masterVolume = res.masterVolume;
      lastTelemetry.masterMuted = !!res.masterMuted;
      broadcastTelemetry();
    }
    return res;
  });

  // ==================== CoreAudio Master Volume & Per-App Mixer ====================
  ipcMain.handle('aura:get-audio-mixer', async () => {
    if (!nativeBridge) return { masterVolume: 75, masterMuted: false, sessions: [] };
    try {
      const res = await nativeBridge.call('get_audio_mixer', { parentPid: process.pid });
      if (typeof res.masterVolume === 'number') {
        lastTelemetry.masterVolume = res.masterVolume;
        lastTelemetry.masterMuted = !!res.masterMuted;
      }
      if (Array.isArray(res.sessions)) {
        for (const s of res.sessions) {
          if (s.exePath) {
            s.iconDataUrl = await resolveIconDataUrl(s.exePath);
          }
        }
      }
      return res;
    } catch (_) {
      return { masterVolume: lastTelemetry.masterVolume ?? 75, masterMuted: !!lastTelemetry.masterMuted, sessions: [] };
    }
  });

  ipcMain.handle('aura:set-master-volume', async (_e, payload) => {
    if (!nativeBridge) return { ok: false };
    const res = await nativeBridge.call('set_master_volume', payload || {});
    if (res && typeof res.masterVolume === 'number') {
      lastTelemetry.masterVolume = res.masterVolume;
      lastTelemetry.masterMuted = !!res.masterMuted;
      broadcastTelemetry();
    }
    return res;
  });

  ipcMain.handle('aura:set-app-audio', async (_e, payload) => {
    if (!nativeBridge) return { ok: false };
    return nativeBridge.call('set_app_audio', payload || {});
  });

  // ==================== Free Cloud AI Companion ====================
  ipcMain.on('aura:toggle-ai', () => toggleAiWindow());
  ipcMain.on('aura:hide-ai', () => {
    if (aiWindow && !aiWindow.isDestroyed()) aiWindow.hide();
  });

  ipcMain.handle('aura:ai-set-on-top', (_e, onTop) => {
    const val = !!onTop;
    config.ai = { ...(config.ai || {}), alwaysOnTop: val };
    saveConfig();
    if (aiWindow && !aiWindow.isDestroyed()) {
      aiWindow.setAlwaysOnTop(val, 'floating');
    }
    return { alwaysOnTop: val };
  });

  ipcMain.handle('aura:ai-get-settings', () => {
    const secrets = loadAiSecrets();
    return {
      provider: config.ai?.provider || 'pollinations',
      alwaysOnTop: config.ai?.alwaysOnTop !== false,
      hasGeminiKey: !!(secrets.geminiKey && secrets.geminiKey.trim()),
      hasGroqKey: !!(secrets.groqKey && secrets.groqKey.trim()),
      hasOpenrouterKey: !!(secrets.openrouterKey && secrets.openrouterKey.trim())
    };
  });

  ipcMain.handle('aura:ai-save-settings', (_e, payload) => {
    if (!payload || typeof payload !== 'object') return { ok: false };
    if (payload.provider) {
      config.ai = { ...(config.ai || {}), provider: payload.provider };
      saveConfig();
    }
    const secretPatch = {};
    if (typeof payload.geminiKey === 'string') {
      secretPatch.geminiKey = payload.geminiKey.trim();
      cachedGeminiModel = null;
    }
    if (typeof payload.groqKey === 'string') {
      secretPatch.groqKey = payload.groqKey.trim();
      cachedGroqModel = null;
    }
    if (typeof payload.openrouterKey === 'string') {
      secretPatch.openrouterKey = payload.openrouterKey.trim();
      cachedOpenRouterFreeModel = null;
    }
    if (Object.keys(secretPatch).length > 0) {
      saveAiSecrets(secretPatch);
    }
    broadcastState();
    const updated = loadAiSecrets();
    return {
      ok: true,
      provider: config.ai?.provider || 'pollinations',
      hasGeminiKey: !!(updated.geminiKey && updated.geminiKey.trim()),
      hasGroqKey: !!(updated.groqKey && updated.groqKey.trim()),
      hasOpenrouterKey: !!(updated.openrouterKey && updated.openrouterKey.trim())
    };
  });

  ipcMain.on('aura:ai-abort', (_e, reqId) => {
    const ctrl = activeAiAborts.get(reqId);
    if (ctrl) {
      try {
        ctrl.abort();
      } catch (_) {}
      activeAiAborts.delete(reqId);
    }
  });

  ipcMain.handle('aura:ai-chat', async (event, payload) => {
    return handleCloudAiChat(event.sender, payload || {});
  });

  ipcMain.handle('aura:rescan-apps', async () => {
    await scanAndEnrichApps();
    broadcastState();
    return getFullState();
  });

  ipcMain.handle('aura:apply-icon-pack', async (_e, items) => {
    if (!nativeBridge) throw new Error('Native engine unavailable');
    return nativeBridge.call('apply_icon_pack', { storageDir: getIconsStorageDir(), items }, 25000);
  });

  ipcMain.handle('aura:restore-icons', async () => {
    if (!nativeBridge) throw new Error('Native engine unavailable');
    return nativeBridge.call('restore_icons', { storageDir: getIconsStorageDir() }, 20000);
  });

  ipcMain.handle('aura:save-wallpaper', async (_e, pngDataUrl) => {
    if (!pngDataUrl || !nativeBridge) return { ok: false };
    const idx = pngDataUrl.indexOf(',');
    const b64 = idx >= 0 ? pngDataUrl.slice(idx + 1) : pngDataUrl;
    const dir = getWallpapersDir();
    fs.mkdirSync(dir, { recursive: true });
    const file = path.join(dir, `aura-os-wallpaper-${Date.now()}.png`);
    fs.writeFileSync(file, Buffer.from(b64, 'base64'));
    await nativeBridge.call('system_action', { action: 'set_wallpaper', path: file });
    return { ok: true, path: file };
  });

  ipcMain.on('aura:open-control-center', (_e, tab) => {
    createControlWindow();
    if (tab && controlWindow && !controlWindow.isDestroyed()) {
      setTimeout(() => {
        if (controlWindow && !controlWindow.isDestroyed()) {
          controlWindow.webContents.send('aura:navigate-tab', tab);
        }
      }, 150);
    }
  });

  ipcMain.on('aura:toggle-launcher', () => toggleLauncher());
  ipcMain.on('aura:hide-launcher', () => {
    if (launcherWindow && !launcherWindow.isDestroyed()) launcherWindow.hide();
  });

  ipcMain.on('aura:window-control', async (_e, action) => {
    if (action === 'quit-app') {
      isQuitting = true;
      if (nativeBridge) await nativeBridge.stop();
      app.quit();
      return;
    }
    if (!controlWindow || controlWindow.isDestroyed()) return;
    if (action === 'minimize') controlWindow.minimize();
    else if (action === 'maximize') {
      if (controlWindow.isMaximized()) controlWindow.unmaximize();
      else controlWindow.maximize();
    } else if (action === 'close-to-tray') {
      controlWindow.hide();
    }
  });

  ipcMain.on('aura:set-ignore-mouse', (_e, { windowName, ignore }) => {
    const map = { dock: dockWindow, capsule: capsuleWindow, desktop: desktopWindow };
    const target = map[windowName];
    if (target && !target.isDestroyed()) {
      if (ignore) target.setIgnoreMouseEvents(true, { forward: true });
      else target.setIgnoreMouseEvents(false);
    }
  });
}

async function discoverGeminiFlashModel(apiKey, signal) {
  if (cachedGeminiModel) return cachedGeminiModel;
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`, {
    signal
  });
  if (!res.ok) throw new Error('מפתח ה-API של Gemini לא תקין או שאין גישה לרשת');
  const data = await res.json();
  const models = Array.isArray(data.models) ? data.models : [];
  const capable = models.filter(
    (m) =>
      m.name &&
      Array.isArray(m.supportedGenerationMethods) &&
      m.supportedGenerationMethods.includes('generateContent') &&
      !m.name.includes('tts') &&
      !m.name.includes('image') &&
      !m.name.includes('embedding')
  );
  const flash =
    capable.find((m) => m.name.includes('flash') && !m.name.includes('lite')) ||
    capable.find((m) => m.name.includes('flash')) ||
    capable[0];
  if (!flash) throw new Error('לא נמצא מודל Gemini זמין לחשבון זה');
  cachedGeminiModel = flash.name;
  return cachedGeminiModel;
}

async function discoverGroqModel(apiKey, signal) {
  if (cachedGroqModel) return cachedGroqModel;
  const res = await fetch('https://api.groq.com/openai/v1/models', {
    headers: { Authorization: `Bearer ${apiKey}` },
    signal
  });
  if (!res.ok) throw new Error('מפתח Groq לא תקין');
  const data = await res.json();
  const list = Array.isArray(data.data) ? data.data : [];
  const preferred =
    list.find((m) => m.id && m.id.includes('llama-3.3-70b')) ||
    list.find((m) => m.id && m.id.includes('llama') && !m.id.includes('guard') && !m.id.includes('whisper')) ||
    list.find((m) => m.id && m.id.includes('qwen')) ||
    list[0];
  cachedGroqModel = preferred ? preferred.id : 'llama-3.3-70b-versatile';
  return cachedGroqModel;
}

async function discoverOpenRouterFreeModel(signal) {
  if (cachedOpenRouterFreeModel) return cachedOpenRouterFreeModel;
  try {
    const res = await fetch('https://openrouter.ai/api/v1/models', { signal });
    if (res.ok) {
      const data = await res.json();
      const list = Array.isArray(data.data) ? data.data : [];
      const freeModels = list.filter((m) => m.id && m.id.endsWith(':free'));
      const pick =
        freeModels.find((m) => m.id.includes('llama-3.3') || m.id.includes('qwen') || m.id.includes('gemma')) ||
        freeModels[0];
      if (pick) {
        cachedOpenRouterFreeModel = pick.id;
        return cachedOpenRouterFreeModel;
      }
    }
  } catch (_) {}
  return 'openrouter/free';
}

async function emitSmoothText(sender, reqId, fullText, modelLabel, signal) {
  const words = fullText.split(/(\s+)/);
  let built = '';
  for (let i = 0; i < words.length; i += 2) {
    if (signal && signal.aborted) return;
    const chunk = words.slice(i, i + 2).join('');
    built += chunk;
    if (!sender.isDestroyed()) {
      sender.send('aura:ai-stream', { reqId, delta: chunk, fullText: built, done: false, modelLabel });
    }
    if (words.length > 16 && i + 2 < words.length) {
      await new Promise((r) => setTimeout(r, 14));
    }
  }
  if (!sender.isDestroyed()) {
    sender.send('aura:ai-stream', { reqId, delta: '', fullText, done: true, modelLabel });
  }
}

async function handleCloudAiChat(sender, { reqId, messages }) {
  const id = reqId || 'ai-' + Date.now();
  const abortCtrl = new AbortController();
  activeAiAborts.set(id, abortCtrl);

  const provider = config.ai?.provider || 'pollinations';
  const secrets = loadAiSecrets();
  const activeWorld = THEMES[config.themeId]?.hebrewName || 'Aura Spatial';

  const systemPrompt =
    `אתה Aura AI — עוזר ענן חכם, מהיר ואלגנטי המשולב בתוך מערכת שולחן העבודה Aura OS 2.0 (עולם עיצוב פעיל: ${activeWorld}, CPU: ${Math.round(lastTelemetry.cpu || 0)}%, RAM: ${Math.round(lastTelemetry.ramPercent || 0)}%). ` +
    'ענה בעברית טבעית, ברורה, תמציתית ונעימה (או בשפה שבה המשתמש פנה אליך). הימנע מחפירות מיותרות.';

  const cleanHistory = (Array.isArray(messages) ? messages : [])
    .slice(-12)
    .map((m) => ({
      role: m.role === 'assistant' ? 'assistant' : 'user',
      content: String(m.content || '').slice(0, 6000)
    }))
    .filter((m) => m.content.trim().length > 0);

  try {
    let replyText = '';
    let modelLabel = 'Aura Free Cloud';

    if (provider === 'gemini') {
      const apiKey = (secrets.geminiKey || '').trim();
      if (!apiKey) throw new Error('בחר ב-"Aura Free Cloud (ללא מפתח)" או הזן מפתח Gemini חינמי בהגדרות');
      const modelPath = await discoverGeminiFlashModel(apiKey, abortCtrl.signal);
      modelLabel = modelPath.replace('models/', '');
      const contents = cleanHistory.map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content }]
      }));
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/${modelPath}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents,
            generationConfig: { temperature: 0.7, maxOutputTokens: 1200 }
          }),
          signal: abortCtrl.signal
        }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error?.message || `שגיאת Gemini (${res.status})`);
      }
      replyText =
        data.candidates?.[0]?.content?.parts
          ?.map((p) => p.text || '')
          .join('')
          .trim() || '';
    } else if (provider === 'groq') {
      const apiKey = (secrets.groqKey || '').trim();
      if (!apiKey) throw new Error('בחר ב-"Aura Free Cloud (ללא מפתח)" או הזן מפתח Groq חינמי בהגדרות');
      const modelId = await discoverGroqModel(apiKey, abortCtrl.signal);
      modelLabel = `Groq • ${modelId}`;
      const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`
        },
        body: JSON.stringify({
          model: modelId,
          messages: [{ role: 'system', content: systemPrompt }, ...cleanHistory],
          temperature: 0.7,
          max_tokens: 1200
        }),
        signal: abortCtrl.signal
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error?.message || `שגיאת Groq (${res.status})`);
      replyText = (data.choices?.[0]?.message?.content || '').trim();
    } else if (provider === 'openrouter') {
      const apiKey = (secrets.openrouterKey || '').trim();
      if (!apiKey) throw new Error('בחר ב-"Aura Free Cloud (ללא מפתח)" או הזן מפתח OpenRouter חינמי בהגדרות');
      const modelId = await discoverOpenRouterFreeModel(abortCtrl.signal);
      modelLabel = `OpenRouter • Free`;
      const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
          'HTTP-Referer': 'https://aura-os.local',
          'X-Title': 'Aura OS 2.0'
        },
        body: JSON.stringify({
          model: modelId,
          messages: [{ role: 'system', content: systemPrompt }, ...cleanHistory],
          max_tokens: 1200
        }),
        signal: abortCtrl.signal
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error?.message || `שגיאת OpenRouter (${res.status})`);
      replyText = (data.choices?.[0]?.message?.content || '').trim();
    } else {
      // Default: Instant Zero-Key Free Cloud AI (Pollinations OpenAI-compatible anonymous cloud)
      const candidateModels = ['openai', 'mistral'];
      let lastErr = null;
      for (const mdl of candidateModels) {
        try {
          const res = await fetch('https://text.pollinations.ai/openai', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              model: mdl,
              messages: [{ role: 'system', content: systemPrompt }, ...cleanHistory],
              temperature: 0.7
            }),
            signal: abortCtrl.signal
          });
          if (!res.ok) {
            lastErr = new Error(`שרת הענן החזיר קוד ${res.status}`);
            continue;
          }
          const raw = await res.text();
          try {
            const parsed = JSON.parse(raw);
            replyText = (parsed.choices?.[0]?.message?.content || '').trim();
            if (parsed.model) modelLabel = `Free Cloud • ${parsed.model}`;
          } catch (_) {
            replyText = raw.trim();
          }
          if (replyText) break;
        } catch (err) {
          if (abortCtrl.signal.aborted) throw err;
          lastErr = err;
        }
      }
      if (!replyText && lastErr) throw lastErr;
    }

    if (!replyText) {
      throw new Error('לא התקבלה תשובה מהענן. נסה שוב בעוד רגע.');
    }

    await emitSmoothText(sender, id, replyText, modelLabel, abortCtrl.signal);
    return { ok: true, reqId: id, text: replyText, modelLabel };
  } catch (err) {
    if (abortCtrl.signal.aborted) {
      return { ok: false, aborted: true, reqId: id };
    }
    const msg = err && err.message ? err.message : 'שגיאת חיבור לענן ה-AI';
    if (!sender.isDestroyed()) {
      sender.send('aura:ai-stream', { reqId: id, error: msg, done: true });
    }
    return { ok: false, reqId: id, error: msg };
  } finally {
    activeAiAborts.delete(id);
  }
}

async function pollTelemetry() {
  if (!nativeBridge || isQuitting) return;
  try {
    const tel = await nativeBridge.call('get_telemetry', { parentPid: process.pid });
    if (Array.isArray(tel.openWindows)) {
      for (const w of tel.openWindows.slice(0, 6)) {
        if (w.exePath) w.iconDataUrl = await resolveIconDataUrl(w.exePath);
      }
    }
    lastTelemetry = tel;
    broadcastTelemetry();
  } catch (_) {}
}

// ==================== Lifecycle ====================

app.on('second-instance', () => createControlWindow());

app.whenReady().then(async () => {
  loadConfig();
  registerIpc();

  const nativeExe = path.join(__dirname, '../../bin/AuraNative.exe');
  nativeBridge = new NativeBridge(nativeExe);
  nativeBridge.on('audio_pulse', (d) => {
    if (d && typeof d.peak === 'number') {
      lastTelemetry.audioPeak = d.peak;
      broadcastAudioPulse(d.peak);
    }
  });
  nativeBridge.start();

  await scanAndEnrichApps();
  await pollTelemetry();
  config.desktop.nativeIconsVisible = lastTelemetry.desktopIconsVisible;

  if (!isVerifyMode) {
    await syncNativeState();
  }

  createDesktopWindow();
  createCapsuleWindow();
  createDockWindow();
  createLauncherWindow();
  createAiWindow(isVerifyMode);
  createControlWindow();
  createSystemTray();

  try {
    globalShortcut.register('Alt+Space', () => toggleLauncher());
    globalShortcut.register('Alt+A', () => toggleAiWindow());
    globalShortcut.register('Alt+D', async () => {
      await applyConfigUpdate({ desktop: { nativeIconsVisible: !config.desktop.nativeIconsVisible } });
    });
    globalShortcut.register('Alt+T', async () => {
      const keys = Object.keys(THEMES);
      const next = keys[(keys.indexOf(config.themeId) + 1) % keys.length];
      await applyThemeById(next);
    });
  } catch (_) {}

  screen.on('display-metrics-changed', () => {
    if (capsuleWindow && !capsuleWindow.isDestroyed()) capsuleWindow.setBounds(getCapsuleBounds());
    if (dockWindow && !dockWindow.isDestroyed()) dockWindow.setBounds(getDockBounds());
    if (desktopWindow && !desktopWindow.isDestroyed()) createDesktopWindow();
  });

  telemetryTimer = setInterval(pollTelemetry, 1500);

  if (isVerifyMode) {
    const outArg = process.argv.find((a) => a.startsWith('--verify-out='));
    const outDir = outArg ? outArg.slice('--verify-out='.length) : null;
    const rendererErrors = [];
    for (const [name, win] of [
      ['control', controlWindow],
      ['capsule', capsuleWindow],
      ['dock', dockWindow],
      ['desktop', desktopWindow],
      ['launcher', launcherWindow],
      ['ai', aiWindow]
    ]) {
      if (win && !win.isDestroyed()) {
        win.webContents.on('console-message', (ev) => {
          if (ev && (ev.level === 'error' || ev.level >= 3)) {
            rendererErrors.push(`${name}: ${ev.message}`);
          }
        });
        win.webContents.on('render-process-gone', (_e, details) => {
          rendererErrors.push(`${name} crashed: ${details.reason}`);
        });
      }
    }

    setTimeout(async () => {
      const capStyle = await applyOverlayWindowStyle(capsuleWindow, true);
      const dockStyle = await applyOverlayWindowStyle(dockWindow, true);
      const aiStyle = await applyOverlayWindowStyle(aiWindow, false);

      const report = {
        verifyOk: rendererErrors.length === 0,
        rendererErrors,
        scannedAppsCount: scannedApps.length,
        desktopItemsCount: desktopItems.length,
        overlayStyles: {
          capsule: capStyle,
          dock: dockStyle,
          ai: aiStyle
        },
        windowsOpen: {
          control: !!(controlWindow && !controlWindow.isDestroyed()),
          capsule: !!(capsuleWindow && !capsuleWindow.isDestroyed()),
          dock: !!(dockWindow && !dockWindow.isDestroyed()),
          desktop: !!(desktopWindow && !desktopWindow.isDestroyed()),
          launcher: !!(launcherWindow && !launcherWindow.isDestroyed()),
          ai: !!(aiWindow && !aiWindow.isDestroyed())
        }
      };

      if (outDir) {
        fs.mkdirSync(outDir, { recursive: true });
        try {
          if (controlWindow && !controlWindow.isDestroyed()) {
            const img = await controlWindow.webContents.capturePage();
            fs.writeFileSync(path.join(outDir, 'v2-studio.png'), img.toPNG());
          }
          if (desktopWindow && !desktopWindow.isDestroyed()) {
            const img2 = await desktopWindow.webContents.capturePage();
            fs.writeFileSync(path.join(outDir, 'v2-desktop.png'), img2.toPNG());
          }
          if (capsuleWindow && !capsuleWindow.isDestroyed()) {
            const img3 = await capsuleWindow.webContents.capturePage();
            fs.writeFileSync(path.join(outDir, 'v2-capsule.png'), img3.toPNG());
          }
          if (dockWindow && !dockWindow.isDestroyed()) {
            const img4 = await dockWindow.webContents.capturePage();
            fs.writeFileSync(path.join(outDir, 'v2-dock.png'), img4.toPNG());
          }
          if (aiWindow && !aiWindow.isDestroyed()) {
            const img5 = await aiWindow.webContents.capturePage();
            fs.writeFileSync(path.join(outDir, 'v2-ai.png'), img5.toPNG());
          }
        } catch (err) {
          report.captureError = err.message;
        }
        fs.writeFileSync(path.join(outDir, 'v2-report.json'), JSON.stringify(report, null, 2), 'utf8');
      }

      isQuitting = true;
      if (nativeBridge) await nativeBridge.stop();
      app.quit();
    }, 3200);
  }
});

app.on('will-quit', () => {
  isQuitting = true;
  if (telemetryTimer) clearInterval(telemetryTimer);
  globalShortcut.unregisterAll();
  if (nativeBridge) nativeBridge.stop();
});
