const {
  app,
  BrowserWindow,
  ipcMain,
  Tray,
  Menu,
  globalShortcut,
  screen,
  shell,
  nativeImage,
  desktopCapturer,
  clipboard
} = require('electron');
const path = require('path');
const fs = require('fs');
const { NativeBridge } = require('./nativeBridge');
const { THEMES, DEFAULT_CONFIG } = require('../shared/themes');
const {
  LAYOUT_PRESETS,
  WORKSPACE_SCENES,
  computeSmartLayoutPatch,
  computeWorkspaceScenePatch,
  resolveSpatialCollisions,
  parseAiActionsFromReply,
  inferFallbackActionsFromPrompt,
  buildSpatialDirectorSystemPrompt
} = require('./spatialLayout');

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
let optimizerWindow = null;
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
let previousConfigSnapshot = null;
let savedBeforeCleanView = null;
let savedAuraFullSnapshot = null;
let aiWindowMode = 'expanded';
let needsLayoutMigration = false;
let clipboardTimer = null;
let lastObservedClipText = '';
let clipboardHistory = [
  { id: 'clip-seed-1', text: 'Alt + Space לפתיחת שורת הפקודות והמחשבון המרחבי', pinned: false, ts: Date.now() }
];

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

function maskApiKey(key) {
  const k = String(key || '').trim();
  if (!k) return '';
  if (k.length <= 8) return '••••••••';
  return `${k.slice(0, 4)}••••${k.slice(-4)}`;
}

function buildAiSettingsPayload() {
  const secrets = loadAiSecrets();
  return {
    provider: config?.ai?.provider || 'pollinations',
    customModel: config?.ai?.customModel || '',
    customBaseUrl: config?.ai?.customBaseUrl || '',
    alwaysOnTop: config?.ai?.alwaysOnTop !== false,
    hasGeminiKey: !!(secrets.geminiKey && secrets.geminiKey.trim()),
    hasOpenaiKey: !!(secrets.openaiKey && secrets.openaiKey.trim()),
    hasAnthropicKey: !!(secrets.anthropicKey && secrets.anthropicKey.trim()),
    hasGroqKey: !!(secrets.groqKey && secrets.groqKey.trim()),
    hasOpenrouterKey: !!(secrets.openrouterKey && secrets.openrouterKey.trim()),
    maskedKeys: {
      gemini: maskApiKey(secrets.geminiKey),
      openai: maskApiKey(secrets.openaiKey),
      anthropic: maskApiKey(secrets.anthropicKey),
      groq: maskApiKey(secrets.groqKey),
      openrouter: maskApiKey(secrets.openrouterKey)
    }
  };
}

function broadcastAiSettings() {
  const payload = buildAiSettingsPayload();
  for (const w of allWindows()) {
    w.webContents.send('aura:ai-settings-updated', payload);
  }
}

function broadcastClipboard() {
  for (const w of allWindows()) {
    w.webContents.send('aura:clipboard-updated', clipboardHistory);
  }
}

function pollClipboard() {
  if (isQuitting) return;
  try {
    const txt = (clipboard.readText() || '').trim();
    if (!txt || txt === lastObservedClipText || txt.length > 4000) return;
    lastObservedClipText = txt;
    // Avoid recording raw secret API keys into visible clipboard vault
    if (/^(sk-[a-zA-Z0-9_-]{20,}|AIza[a-zA-Z0-9_-]{25,}|gsk_[a-zA-Z0-9_-]{20,})$/.test(txt)) {
      return;
    }
    const existingIdx = clipboardHistory.findIndex((c) => c.text === txt);
    if (existingIdx >= 0) {
      const item = clipboardHistory.splice(existingIdx, 1)[0];
      item.ts = Date.now();
      clipboardHistory.unshift(item);
    } else {
      clipboardHistory.unshift({
        id: 'clip-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
        text: txt,
        pinned: false,
        ts: Date.now()
      });
    }
    // Keep pinned + up to 12 total items
    const pinned = clipboardHistory.filter((c) => c.pinned);
    const unpinned = clipboardHistory.filter((c) => !c.pinned);
    clipboardHistory = [...pinned, ...unpinned].slice(0, 12);
    broadcastClipboard();
  } catch (_) {}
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
        needsLayoutMigration = !raw.layoutVersion || raw.layoutVersion < 5;
        config = deepMerge(DEFAULT_CONFIG, raw);
        return;
      }
    }
  } catch (_) {}
  needsLayoutMigration = true;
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

function isCleanViewActive() {
  return !config.widgets?.enabled && !config.desktop?.portalsEnabled;
}

function isWindowsVanillaMode() {
  return (
    !config.dock?.enabled &&
    config.capsule?.enabled === false &&
    !config.widgets?.enabled &&
    !config.desktop?.portalsEnabled
  );
}

function getFullState() {
  return {
    config,
    themes: THEMES,
    effectiveTheme: getEffectiveTheme(),
    layoutPresets: LAYOUT_PRESETS,
    workspaceScenes: WORKSPACE_SCENES,
    aiSettings: buildAiSettingsPayload(),
    clipboardHistory,
    canUndoAi: !!previousConfigSnapshot,
    cleanViewActive: isCleanViewActive(),
    windowsVanillaMode: isWindowsVanillaMode(),
    aiWindowMode,
    apps: scannedApps,
    desktopItems,
    telemetry: lastTelemetry
  };
}

function allWindows() {
  return [controlWindow, optimizerWindow, capsuleWindow, dockWindow, desktopWindow, launcherWindow, aiWindow].filter(
    (w) => w && !w.isDestroyed()
  );
}

const OVERLAY_TOP_GUTTER = 48;

function applyClippedOverlayShape(win) {
  if (!win || win.isDestroyed()) return;
  const gutter = typeof win.__topGutter === 'number' ? win.__topGutter : 0;
  if (gutter <= 0) return;
  try {
    const b = win.getBounds();
    const visH = Math.max(24, b.height - gutter);
    win.setShape([{ x: 0, y: gutter, width: b.width, height: visH }]);
  } catch (_) {}
}

async function applyOverlayWindowStyle(win, noActivate = true, stressNcActivate = false) {
  if (!win || win.isDestroyed()) return null;
  applyClippedOverlayShape(win);
  if (!nativeBridge) return null;
  const hwnd = getWindowHwndString(win);
  if (!hwnd || hwnd === '0') return null;
  try {
    let res = await nativeBridge.call('style_overlay_window', { hwnd, noActivate, stressNcActivate });
    applyClippedOverlayShape(win);
    if (stressNcActivate && win.__topGutter > 0) {
      res = await nativeBridge.call('style_overlay_window', { hwnd, queryOnly: true });
    }
    return res;
  } catch (_) {
    applyClippedOverlayShape(win);
    return null;
  }
}

function guardFramelessOverlay(win, noActivate = true, topGutter = 0) {
  if (!win || win.isDestroyed()) return;
  win.__topGutter = topGutter;
  applyClippedOverlayShape(win);
  applyOverlayWindowStyle(win, noActivate);
  const enforce = () => {
    applyClippedOverlayShape(win);
    applyOverlayWindowStyle(win, noActivate);
  };
  win.on('focus', enforce);
  win.on('blur', enforce);
  win.on('show', enforce);
  win.on('resize', () => applyClippedOverlayShape(win));
  win.on('moved', () => applyClippedOverlayShape(win));
}

function broadcastState() {
  const st = getFullState();
  for (const win of allWindows()) {
    win.webContents.send('aura:state-updated', st);
  }
}

function broadcastTelemetry() {
  for (const win of [controlWindow, optimizerWindow, capsuleWindow, dockWindow, desktopWindow]) {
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

function cleanWindowsIconPath(rawPath) {
  if (!rawPath || typeof rawPath !== 'string') return '';
  let s = rawPath.trim().replace(/^"+|"+$/g, '');
  s = s.replace(/,\s*-?\d+$/, '').trim().replace(/^"+|"+$/g, '');
  return s;
}

async function resolveIconDataUrl(filePath) {
  const cleanPath = cleanWindowsIconPath(filePath);
  if (!cleanPath) return null;
  const ext = path.extname(cleanPath).toLowerCase();
  if (ext !== '.exe' && ext !== '.ico') return null;
  if (iconCache.has(cleanPath)) return iconCache.get(cleanPath);
  try {
    if (fs.existsSync(cleanPath)) {
      const img = await app.getFileIcon(cleanPath, { size: 'large' });
      if (img && !img.isEmpty()) {
        const url = img.toDataURL();
        iconCache.set(cleanPath, url);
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
        const cand =
          cleanWindowsIconPath(item.iconSourcePath) ||
          (item.targetPath && fs.existsSync(cleanWindowsIconPath(item.targetPath))
            ? cleanWindowsIconPath(item.targetPath)
            : '');
        if (cand) item.iconDataUrl = await resolveIconDataUrl(cand);
      }
    }

    for (const appItem of rawApps.slice(0, 100)) {
      if (!appItem.iconDataUrl) {
        appItem.iconDataUrl = await resolveIconDataUrl(appItem.iconSourcePath || appItem.targetPath || appItem.launchPath);
      }
    }

    scannedApps = rawApps;
    desktopItems = rawDesktop;

    if (!Array.isArray(config.dock.pinnedApps) || config.dock.pinnedApps.length === 0) {
      config.dock.pinnedApps = buildInitialDockApps(rawApps);
      saveConfig();
    } else {
      let pinsUpdated = false;
      for (const pin of config.dock.pinnedApps) {
        if (!pin.launchPath || pin.builtinId) continue;
        const hadComma = typeof pin.iconSourcePath === 'string' && /,\s*-?\d+$/.test(pin.iconSourcePath);
        const cleanedSrc = cleanWindowsIconPath(pin.iconSourcePath);
        if (cleanedSrc && cleanedSrc !== pin.iconSourcePath) {
          pin.iconSourcePath = cleanedSrc;
          pinsUpdated = true;
        }
        const matched = rawApps.find(
          (a) =>
            (a.launchPath && a.launchPath.toLowerCase() === pin.launchPath.toLowerCase()) ||
            (a.name && pin.name && a.name.toLowerCase() === pin.name.toLowerCase())
        );
        if (matched) {
          if (matched.targetPath && !pin.targetPath) {
            pin.targetPath = matched.targetPath;
            pinsUpdated = true;
          }
          if (matched.iconSourcePath && (!pin.iconSourcePath || hadComma)) {
            pin.iconSourcePath = cleanWindowsIconPath(matched.iconSourcePath);
            pinsUpdated = true;
          }
        }
        const isLowResShortcutFallback =
          typeof pin.iconDataUrl === 'string' && pin.iconDataUrl.includes('AAACAAAAAg') && hadComma;
        if (!pin.iconDataUrl || isLowResShortcutFallback) {
          const freshIcon =
            (matched && matched.iconDataUrl) ||
            (await resolveIconDataUrl(pin.iconSourcePath || pin.targetPath || pin.launchPath));
          if (freshIcon && freshIcon !== pin.iconDataUrl) {
            pin.iconDataUrl = freshIcon;
            pinsUpdated = true;
          }
        }
      }
      if (pinsUpdated) saveConfig();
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

function createOptimizerWindow() {
  if (optimizerWindow && !optimizerWindow.isDestroyed()) {
    optimizerWindow.show();
    optimizerWindow.focus();
    return;
  }

  optimizerWindow = new BrowserWindow({
    width: 1140,
    height: 790,
    minWidth: 940,
    minHeight: 640,
    frame: false,
    backgroundColor: '#070910',
    title: 'Aura Core // Performance Lab',
    icon: createTrayIconImage(),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  optimizerWindow.loadFile(path.join(__dirname, '../renderer/optimizer.html'));

  optimizerWindow.on('close', (e) => {
    if (!isQuitting && !isVerifyMode) {
      e.preventDefault();
      optimizerWindow.hide();
    }
  });
}

function toggleOptimizerWindow() {
  if (!optimizerWindow || optimizerWindow.isDestroyed()) {
    createOptimizerWindow();
    return;
  }
  if (optimizerWindow.isVisible()) {
    optimizerWindow.hide();
  } else {
    optimizerWindow.show();
    optimizerWindow.focus();
  }
}

function getCapsuleBounds() {
  const primary = screen.getPrimaryDisplay();
  const w = 700;
  const visibleH = 254;
  const x = Math.round(primary.bounds.x + (primary.bounds.width - w) / 2);
  const y = primary.bounds.y + 4 - OVERLAY_TOP_GUTTER;
  return { x, y, width: w, height: visibleH + OVERLAY_TOP_GUTTER };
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
    applyClippedOverlayShape(capsuleWindow);
    capsuleWindow.showInactive();
    applyOverlayWindowStyle(capsuleWindow, false);
    return;
  }

  const capBounds = getCapsuleBounds();
  capsuleWindow = new BrowserWindow({
    ...capBounds,
    title: '',
    frame: false,
    thickFrame: false,
    transparent: true,
    backgroundColor: '#00000000',
    enableLargerThanScreen: true,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    hasShadow: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  capsuleWindow.setBounds(capBounds);
  capsuleWindow.setAlwaysOnTop(true, 'floating');
  capsuleWindow.setIgnoreMouseEvents(true, { forward: true });
  guardFramelessOverlay(capsuleWindow, false, OVERLAY_TOP_GUTTER);
  capsuleWindow.webContents.on('did-finish-load', () => {
    if (capsuleWindow && !capsuleWindow.isDestroyed()) {
      capsuleWindow.setBounds(getCapsuleBounds());
      applyOverlayWindowStyle(capsuleWindow, false);
      capsuleWindow.setAlwaysOnTop(true, 'floating');
      capsuleWindow.setIgnoreMouseEvents(true, { forward: true });
    }
  });
  capsuleWindow.loadFile(path.join(__dirname, '../renderer/capsule.html'));
}

function getDockBounds() {
  const primary = screen.getPrimaryDisplay();
  const { x, y, width, height } = primary.bounds;
  const w = Math.min(width - 40, 1200);
  const visibleH = 224;
  const posX = Math.round(x + (width - w) / 2);
  const posY = y + height - visibleH - (config.taskbar.mode === 'dock_only' ? 6 : 48) - OVERLAY_TOP_GUTTER;
  return { x: posX, y: posY, width: w, height: visibleH + OVERLAY_TOP_GUTTER };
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
    applyClippedOverlayShape(dockWindow);
    dockWindow.showInactive();
    applyOverlayWindowStyle(dockWindow, false);
    return;
  }

  const dBounds = getDockBounds();
  dockWindow = new BrowserWindow({
    ...dBounds,
    title: '',
    frame: false,
    thickFrame: false,
    transparent: true,
    backgroundColor: '#00000000',
    enableLargerThanScreen: true,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    hasShadow: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  dockWindow.setBounds(dBounds);
  dockWindow.setAlwaysOnTop(true, 'floating');
  dockWindow.setIgnoreMouseEvents(true, { forward: true });
  guardFramelessOverlay(dockWindow, false, OVERLAY_TOP_GUTTER);
  dockWindow.webContents.on('did-finish-load', () => {
    if (dockWindow && !dockWindow.isDestroyed()) {
      dockWindow.setBounds(getDockBounds());
      applyOverlayWindowStyle(dockWindow, false);
      dockWindow.setAlwaysOnTop(true, 'floating');
      dockWindow.setIgnoreMouseEvents(true, { forward: true });
    }
  });
  dockWindow.loadFile(path.join(__dirname, '../renderer/dock.html'));
}

function getDesktopBounds() {
  const bounds = screen.getPrimaryDisplay().bounds;
  return {
    x: bounds.x,
    y: bounds.y - OVERLAY_TOP_GUTTER,
    width: bounds.width,
    height: bounds.height + OVERLAY_TOP_GUTTER
  };
}

function createDesktopWindow() {
  const needLayer =
    config.widgets.enabled ||
    config.desktop.portalsEnabled ||
    config.wallpaper.liveEnabled ||
    (config.screenFilter?.dimmer || 0) > 0;

  if (!needLayer) {
    if (desktopWindow && !desktopWindow.isDestroyed()) {
      desktopWindow.close();
      desktopWindow = null;
    }
    return;
  }

  const deskBounds = getDesktopBounds();
  if (desktopWindow && !desktopWindow.isDestroyed()) {
    desktopWindow.setBounds(deskBounds);
    applyClippedOverlayShape(desktopWindow);
    desktopWindow.setIgnoreMouseEvents(true, { forward: true });
    return;
  }

  desktopWindow = new BrowserWindow({
    ...deskBounds,
    title: '',
    frame: false,
    thickFrame: false,
    transparent: true,
    backgroundColor: '#00000000',
    enableLargerThanScreen: true,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    hasShadow: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  desktopWindow.setBounds(deskBounds);
  guardFramelessOverlay(desktopWindow, false, OVERLAY_TOP_GUTTER);
  desktopWindow.loadFile(path.join(__dirname, '../renderer/desktop-layer.html'));

  desktopWindow.webContents.on('did-finish-load', async () => {
    if (!desktopWindow || desktopWindow.isDestroyed()) return;
    desktopWindow.setBounds(getDesktopBounds());
    applyClippedOverlayShape(desktopWindow);
    const hwnd = getWindowHwndString(desktopWindow);
    if (nativeBridge && hwnd !== '0') {
      try {
        await nativeBridge.call('pin_desktop_window', { hwnd, pin: true });
      } catch (_) {}
    }
    await applyOverlayWindowStyle(desktopWindow, false);
    applyClippedOverlayShape(desktopWindow);
    desktopWindow.setIgnoreMouseEvents(true, { forward: true });
  });
}

function getLauncherBounds() {
  const primary = screen.getPrimaryDisplay();
  const w = 740;
  const visibleH = 520;
  const x = Math.round(primary.bounds.x + (primary.bounds.width - w) / 2);
  const y = Math.round(primary.bounds.y + primary.bounds.height * 0.18) - OVERLAY_TOP_GUTTER;
  return { x, y, width: w, height: visibleH + OVERLAY_TOP_GUTTER };
}

function createLauncherWindow() {
  if (launcherWindow && !launcherWindow.isDestroyed()) return;

  const lBounds = getLauncherBounds();
  launcherWindow = new BrowserWindow({
    ...lBounds,
    title: '',
    show: false,
    frame: false,
    thickFrame: false,
    transparent: true,
    backgroundColor: '#00000000',
    enableLargerThanScreen: true,
    resizable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    hasShadow: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  launcherWindow.setBounds(lBounds);
  launcherWindow.setAlwaysOnTop(true, 'screen-saver');
  guardFramelessOverlay(launcherWindow, false, OVERLAY_TOP_GUTTER);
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

function getAiBoundsForMode(mode = aiWindowMode) {
  const primary = screen.getPrimaryDisplay();
  const { x: bx, y: by, width: sw, height: sh } = primary.bounds;
  const dockReserve = config?.dock?.enabled === false ? 36 : config?.taskbar?.mode === 'dock_only' ? 112 : 152;
  const marginX = Math.round(Math.max(22, Math.min(42, sw * 0.018)));

  if (mode === 'pill') {
    const w = 244;
    const visibleH = 58;
    return {
      x: bx + marginX,
      y: Math.max(by + 64, by + sh - visibleH - dockReserve) - OVERLAY_TOP_GUTTER,
      width: w,
      height: visibleH + OVERLAY_TOP_GUTTER
    };
  }

  const w = 396;
  const visibleH = Math.min(542, Math.max(440, sh - dockReserve - 84));
  const nonOverlapLeft = bx + Math.min(marginX + 348, Math.round(sw * 0.24));
  const y = Math.max(by + 66, by + sh - visibleH - dockReserve) - OVERLAY_TOP_GUTTER;
  return { x: nonOverlapLeft, y, width: w, height: visibleH + OVERLAY_TOP_GUTTER };
}

function createAiWindow(showImmediately = true) {
  aiWindowMode = config?.ai?.compactMode ? 'pill' : 'expanded';
  if (aiWindow && !aiWindow.isDestroyed()) {
    if (showImmediately) {
      applyOverlayWindowStyle(aiWindow, false);
      aiWindow.show();
      if (aiWindowMode === 'expanded') aiWindow.focus();
      aiWindow.webContents.send('aura:ai-shown', { mode: aiWindowMode });
    }
    return;
  }

  const bounds = getAiBoundsForMode(aiWindowMode);
  aiWindow = new BrowserWindow({
    ...bounds,
    title: '',
    show: showImmediately,
    frame: false,
    thickFrame: false,
    transparent: true,
    backgroundColor: '#00000000',
    enableLargerThanScreen: true,
    resizable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    hasShadow: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  aiWindow.setBounds(bounds);
  const pinTop = config.ai ? config.ai.alwaysOnTop !== false : true;
  aiWindow.setAlwaysOnTop(pinTop, 'floating');
  guardFramelessOverlay(aiWindow, false, OVERLAY_TOP_GUTTER);

  aiWindow.webContents.on('did-finish-load', () => {
    applyOverlayWindowStyle(aiWindow, false);
    if (aiWindow && !aiWindow.isDestroyed()) {
      aiWindow.webContents.send('aura:ai-mode', aiWindowMode);
      if (showImmediately) {
        aiWindow.show();
        if (aiWindowMode === 'expanded') aiWindow.focus();
        aiWindow.webContents.send('aura:ai-shown', { mode: aiWindowMode });
      }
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

async function setAiWindowMode(nextMode) {
  const mode = nextMode === 'pill' ? 'pill' : 'expanded';
  aiWindowMode = mode;
  config.ai = { ...(config.ai || {}), compactMode: mode === 'pill' };
  saveConfig();

  if (!aiWindow || aiWindow.isDestroyed()) {
    createAiWindow(true);
  } else {
    aiWindow.setBounds(getAiBoundsForMode(mode));
    applyClippedOverlayShape(aiWindow);
    await applyOverlayWindowStyle(aiWindow, false);
    if (!aiWindow.isVisible()) aiWindow.show();
    if (mode === 'expanded') aiWindow.focus();
    aiWindow.webContents.send('aura:ai-mode', mode);
  }
  broadcastState();
  return { ok: true, mode };
}

async function openAiWindowExpanded() {
  await setAiWindowMode('expanded');
  if (aiWindow && !aiWindow.isDestroyed()) {
    aiWindow.show();
    aiWindow.focus();
    aiWindow.webContents.send('aura:ai-shown', { mode: 'expanded' });
  }
  return { ok: true, mode: 'expanded' };
}

function toggleAiWindow() {
  if (!aiWindow || aiWindow.isDestroyed()) {
    config.ai = { ...(config.ai || {}), compactMode: false };
    aiWindowMode = 'expanded';
    saveConfig();
    createAiWindow(true);
    return;
  }
  if (!aiWindow.isVisible()) {
    openAiWindowExpanded();
  } else if (aiWindowMode === 'pill') {
    openAiWindowExpanded();
  } else {
    setAiWindowMode('pill');
  }
}

function toggleLauncher() {
  if (!launcherWindow || launcherWindow.isDestroyed()) createLauncherWindow();
  if (launcherWindow.isVisible()) {
    launcherWindow.hide();
  } else {
    launcherWindow.setBounds(getLauncherBounds());
    applyClippedOverlayShape(launcherWindow);
    applyOverlayWindowStyle(launcherWindow, false);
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
      { label: 'Aura Core — מעבדת שיפור ביצועים (Alt+O)', click: () => createOptimizerWindow() },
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
    if (
      typeof config.desktop?.nativeIconsVisible === 'boolean' &&
      config.desktop.nativeIconsVisible !== lastTelemetry.desktopIconsVisible
    ) {
      const r = await nativeBridge.call('set_desktop_icons', {
        visible: config.desktop.nativeIconsVisible
      });
      if (r && typeof r.visible === 'boolean') {
        lastTelemetry.desktopIconsVisible = r.visible;
      }
    }
  } catch (_) {}
}

function saveUndoSnapshot() {
  try {
    previousConfigSnapshot = JSON.parse(
      JSON.stringify({
        themeId: config.themeId,
        activeLayoutPreset: config.activeLayoutPreset || 'custom',
        activeScene: config.activeScene || 'creator_full',
        screenFilter: config.screenFilter || { dimmer: 0, warmth: 28 },
        customOverrides: config.customOverrides,
        capsule: config.capsule,
        dock: {
          enabled: config.dock.enabled,
          iconSize: config.dock.iconSize,
          magnification: config.dock.magnification
        },
        taskbar: config.taskbar,
        desktop: {
          nativeIconsVisible: config.desktop.nativeIconsVisible,
          portalsEnabled: config.desktop.portalsEnabled,
          portalUseThemedIcons: config.desktop.portalUseThemedIcons,
          activeIconPackStyle: config.desktop.activeIconPackStyle,
          portals: config.desktop.portals
        },
        widgets: config.widgets,
        wallpaper: config.wallpaper
      })
    );
  } catch (_) {}
}

async function applySmartLayoutPreset(presetId, recordUndo = true) {
  if (recordUndo) saveUndoSnapshot();
  const bounds = screen.getPrimaryDisplay().bounds;
  const patch = computeSmartLayoutPatch(presetId, config, bounds);
  return applyConfigUpdate(patch);
}

async function applyWorkspaceScene(sceneId, recordUndo = true) {
  if (recordUndo) saveUndoSnapshot();
  const bounds = screen.getPrimaryDisplay().bounds;
  const scenePatch = computeWorkspaceScenePatch(sceneId, config, bounds);
  if (scenePatch.themeId && scenePatch.themeId !== config.themeId) {
    await applyThemeById(scenePatch.themeId);
  }
  return applyConfigUpdate(scenePatch);
}

async function undoLastAiAction() {
  if (!previousConfigSnapshot) {
    return { ok: false, state: getFullState() };
  }
  const snap = previousConfigSnapshot;
  previousConfigSnapshot = null;
  const st = await applyConfigUpdate(snap);
  return { ok: true, state: st };
}

async function executeAiActions(actions) {
  if (!actions || typeof actions !== 'object') {
    return { executedLabels: [], canUndo: !!previousConfigSnapshot };
  }

  if (actions.undo) {
    const u = await undoLastAiAction();
    return {
      executedLabels: u.ok ? ['שוחזר הסידור הקודם'] : [],
      canUndo: !!previousConfigSnapshot
    };
  }

  saveUndoSnapshot();
  const labels = [];
  const bounds = screen.getPrimaryDisplay().bounds;

  if (actions.themeId && THEMES[actions.themeId]) {
    await applyThemeById(actions.themeId);
    labels.push(`עולם עיצוב: ${THEMES[actions.themeId].hebrewName}`);
  }

  const patch = {};
  let touchedCustomCoords = false;

  if (actions.scene && WORKSPACE_SCENES.some((s) => s.id === actions.scene)) {
    const sp = computeWorkspaceScenePatch(actions.scene, config, bounds);
    if (sp.themeId && THEMES[sp.themeId] && !actions.themeId) {
      await applyThemeById(sp.themeId);
    }
    Object.assign(patch, sp);
    const sceneMeta = WORKSPACE_SCENES.find((s) => s.id === actions.scene);
    labels.push(`מצב מרחב: ${sceneMeta ? sceneMeta.name : actions.scene}`);
  }

  if (actions.layoutPreset && !actions.scene) {
    const lp = computeSmartLayoutPatch(actions.layoutPreset, config, bounds);
    Object.assign(patch, lp);
    const presetMeta = LAYOUT_PRESETS.find((p) => p.id === lp.activeLayoutPreset);
    labels.push(`פריסה: ${presetMeta ? presetMeta.name : lp.activeLayoutPreset}`);
  }

  if (typeof actions.dimmer === 'number') {
    const dVal = Math.max(0, Math.min(65, Math.round(actions.dimmer)));
    patch.screenFilter = { ...(config.screenFilter || {}), dimmer: dVal };
    labels.push(dVal > 0 ? `פילטר עמעום לילה: ${dVal}%` : 'כובה פילטר עמעום');
  }

  if (typeof actions.ambientSound === 'string' && ['off', 'lofi', 'rain', 'space'].includes(actions.ambientSound)) {
    patch.widgets = deepMerge(patch.widgets || {}, { media: { ambientSound: actions.ambientSound } });
    const sMap = { off: 'כובה סינתיסייזר', lofi: 'סאונד קלטת Lo-Fi', rain: 'סאונד גשם מרגיע', space: 'תדר חלל עמוק' };
    labels.push(sMap[actions.ambientSound]);
  }

  if (Array.isArray(actions.addTasks) || actions.clearCompletedTasks) {
    const currentItems = Array.isArray(config.widgets?.tasks?.items) ? [...config.widgets.tasks.items] : [];
    let nextItems = actions.clearCompletedTasks ? currentItems.filter((i) => !i.done) : currentItems;
    if (Array.isArray(actions.addTasks)) {
      for (const rawTask of actions.addTasks) {
        const txt = String(rawTask || '').trim();
        if (txt) {
          nextItems.unshift({
            id: 't-' + Date.now() + '-' + Math.random().toString(36).slice(2, 5),
            text: txt,
            done: false,
            priority: true
          });
          labels.push(`משימה נוספה: ${txt.slice(0, 26)}`);
        }
      }
    }
    patch.widgets = deepMerge(patch.widgets || {}, {
      tasks: { enabled: true, items: nextItems.slice(0, 30) }
    });
  }

  if (actions.accent || actions.accent2 || typeof actions.radiusPx === 'number') {
    patch.customOverrides = {
      ...(config.customOverrides || {}),
      enabled: true
    };
    if (typeof actions.accent === 'string' && actions.accent.startsWith('#')) {
      patch.customOverrides.accent = actions.accent;
      labels.push(`צבע הדגשה: ${actions.accent}`);
    }
    if (typeof actions.accent2 === 'string' && actions.accent2.startsWith('#')) {
      patch.customOverrides.accent2 = actions.accent2;
    }
    if (typeof actions.radiusPx === 'number') {
      patch.customOverrides.radiusPx = Math.max(8, Math.min(34, Math.round(actions.radiusPx)));
    }
  }

  if (typeof actions.hideWindowsIcons === 'boolean') {
    patch.desktop = {
      ...(patch.desktop || {}),
      nativeIconsVisible: !actions.hideWindowsIcons
    };
    if (!labels.some((l) => l.startsWith('פריסה:'))) {
      labels.push(actions.hideWindowsIcons ? 'הוסתרו אייקוני Windows' : 'הוצגו אייקוני Windows');
    }
  }

  if (
    typeof actions.taskbarMode === 'string' &&
    ['dock_only', 'clear', 'glass', 'tinted', 'default'].includes(actions.taskbarMode)
  ) {
    patch.taskbar = { ...(patch.taskbar || {}), mode: actions.taskbarMode };
    const tbNames = {
      dock_only: 'Aura מלא ללא Taskbar',
      clear: 'שורת משימות שקופה',
      glass: 'שורת משימות זכוכית',
      tinted: 'שורת משימות כהה',
      default: 'שורת משימות רגילה'
    };
    labels.push(tbNames[actions.taskbarMode] || 'עודכנה שורת המשימות');
  }

  if (typeof actions.liveWallpaper === 'boolean' || typeof actions.wallpaperPreset === 'string') {
    patch.wallpaper = { ...(patch.wallpaper || {}) };
    if (typeof actions.liveWallpaper === 'boolean') {
      patch.wallpaper.liveEnabled = actions.liveWallpaper;
      labels.push(actions.liveWallpaper ? 'הופעל שיידר טפט חי' : 'כובה טפט חי');
    }
    if (
      typeof actions.wallpaperPreset === 'string' &&
      ['aether', 'dotfield', 'solaire', 'kinetic', 'nebula'].includes(actions.wallpaperPreset)
    ) {
      patch.wallpaper.preset = actions.wallpaperPreset;
    }
  }

  if (typeof actions.capsuleEnabled === 'boolean') {
    patch.capsule = { enabled: actions.capsuleEnabled };
    labels.push(actions.capsuleEnabled ? 'הופעלה הקפסולה העליונה' : 'הוסתרה הקפסולה העליונה');
  }

  if (typeof actions.dockEnabled === 'boolean' || typeof actions.dockIconSize === 'number') {
    patch.dock = { ...(patch.dock || {}) };
    if (typeof actions.dockEnabled === 'boolean') {
      patch.dock.enabled = actions.dockEnabled;
    }
    if (typeof actions.dockIconSize === 'number') {
      patch.dock.iconSize = Math.max(42, Math.min(66, Math.round(actions.dockIconSize)));
      labels.push(`גודל דוק: ${patch.dock.iconSize}px`);
    }
  }

  if (actions.widgets && typeof actions.widgets === 'object') {
    patch.widgets = deepMerge(patch.widgets || {}, {});
    for (const wKey of ['clock', 'telemetry', 'media', 'focus', 'tasks', 'quickhub']) {
      const spec = actions.widgets[wKey];
      if (spec && typeof spec === 'object') {
        const sub = {};
        if (typeof spec.enabled === 'boolean') sub.enabled = spec.enabled;
        if (typeof spec.x === 'number') {
          sub.x = Math.max(0.01, Math.min(0.88, spec.x));
          touchedCustomCoords = true;
        }
        if (typeof spec.y === 'number') {
          sub.y = Math.max(0.04, Math.min(0.82, spec.y));
          touchedCustomCoords = true;
        }
        if (typeof spec.showSeconds === 'boolean') sub.showSeconds = spec.showSeconds;
        if (typeof spec.noteText === 'string') sub.noteText = spec.noteText;
        patch.widgets[wKey] = { ...(patch.widgets[wKey] || {}), ...sub };
      }
    }
    if (!actions.layoutPreset) {
      patch.activeLayoutPreset = 'custom';
      labels.push('עודכנו אובייקטי שולחן העבודה');
    }
  }

  if (actions.stacks && typeof actions.stacks === 'object') {
    patch.desktop = { ...(patch.desktop || {}) };
    if (typeof actions.stacks.enabled === 'boolean') {
      patch.desktop.portalsEnabled = actions.stacks.enabled;
    }
    const basePortals = patch.desktop.portals || config.desktop.portals || [];
    if (actions.stacks.collapseAll) {
      patch.desktop.portals = basePortals.map((p) => ({ ...p, collapsed: true }));
      touchedCustomCoords = true;
      labels.push('ה-Stacks קופלו לקפסולות נקיות');
    } else if (actions.stacks.expandAll) {
      patch.desktop.portals = basePortals.map((p) => ({ ...p, collapsed: false }));
      touchedCustomCoords = true;
      labels.push('ה-Stacks נפתחו במלואם');
    }
  }

  if (Object.keys(patch).length > 0) {
    let mergedPreview = deepMerge(config, patch);
    if (touchedCustomCoords && !actions.layoutPreset) {
      mergedPreview = resolveSpatialCollisions(mergedPreview, bounds);
      patch.widgets = mergedPreview.widgets;
      patch.desktop = mergedPreview.desktop;
    }
    await applyConfigUpdate(patch);
  }

  if (nativeBridge && (typeof actions.masterVolume === 'number' || typeof actions.masterMuted === 'boolean')) {
    try {
      const volPayload = {};
      if (typeof actions.masterVolume === 'number') {
        volPayload.volume = Math.max(0, Math.min(100, Math.round(actions.masterVolume)));
      }
      if (typeof actions.masterMuted === 'boolean') {
        volPayload.muted = actions.masterMuted;
      }
      const res = await nativeBridge.call('set_master_volume', volPayload);
      if (res && typeof res.masterVolume === 'number') {
        lastTelemetry.masterVolume = res.masterVolume;
        lastTelemetry.masterMuted = !!res.masterMuted;
        broadcastTelemetry();
        labels.push(res.masterMuted ? 'שמע המחשב הושתק' : `עוצמת שמע: ${res.masterVolume}%`);
      }
    } catch (_) {}
  }

  if (typeof actions.launchApp === 'string' && actions.launchApp.trim()) {
    const q = actions.launchApp.trim();
    const ql = q.toLowerCase();
    try {
      if (ql.startsWith('http://') || ql.startsWith('https://')) {
        await shell.openExternal(q);
        labels.push(`נפתח בדפדפן: ${q}`);
      } else if (ql === 'youtube' || ql === 'יוטיוב') {
        await shell.openExternal('https://www.youtube.com');
        labels.push('נפתח YouTube');
      } else if (ql === 'github' || ql === 'גיטהאב') {
        await shell.openExternal('https://github.com');
        labels.push('נפתח GitHub');
      } else {
        const match =
          scannedApps.find((a) => a.name.toLowerCase() === ql) ||
          scannedApps.find((a) => a.name.toLowerCase().includes(ql));
        if (match && match.launchPath) {
          await shell.openPath(match.launchPath);
          labels.push(`הופעלה אפליקציה: ${match.name}`);
        }
      }
    } catch (_) {}
  }

  return { executedLabels: labels, canUndo: !!previousConfigSnapshot };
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

  ipcMain.handle('aura:toggle-clean-view', async () => {
    if (!isCleanViewActive()) {
      savedBeforeCleanView = {
        widgetsEnabled: !!config.widgets.enabled,
        portalsEnabled: !!config.desktop.portalsEnabled,
        aiWasVisible: !!(aiWindow && !aiWindow.isDestroyed() && aiWindow.isVisible())
      };
      if (aiWindow && !aiWindow.isDestroyed() && aiWindow.isVisible()) {
        aiWindow.hide();
      }
      await applyConfigUpdate({
        widgets: { enabled: false },
        desktop: { portalsEnabled: false }
      });
      return { cleanViewActive: true, state: getFullState() };
    }

    const restoreWidgets = savedBeforeCleanView ? savedBeforeCleanView.widgetsEnabled || true : true;
    const restorePortals = savedBeforeCleanView ? savedBeforeCleanView.portalsEnabled || true : true;
    const restoreAi = savedBeforeCleanView ? savedBeforeCleanView.aiWasVisible : false;
    savedBeforeCleanView = null;

    await applyConfigUpdate({
      widgets: { enabled: restoreWidgets },
      desktop: { portalsEnabled: restorePortals }
    });
    if (restoreAi) {
      createAiWindow(true);
    }
    return { cleanViewActive: false, state: getFullState() };
  });

  ipcMain.handle('aura:reset-defaults', async () => {
    if (!isWindowsVanillaMode()) {
      savedAuraFullSnapshot = JSON.parse(
        JSON.stringify({
          taskbar: config.taskbar,
          desktop: {
            nativeIconsVisible: config.desktop.nativeIconsVisible,
            portalsEnabled: config.desktop.portalsEnabled
          },
          widgets: { enabled: config.widgets.enabled },
          dock: { enabled: config.dock.enabled },
          capsule: { enabled: config.capsule?.enabled !== false },
          wallpaper: { liveEnabled: config.wallpaper.liveEnabled },
          screenFilter: config.screenFilter || { dimmer: 0, warmth: 28 },
          aiWasVisible: !!(aiWindow && !aiWindow.isDestroyed() && aiWindow.isVisible())
        })
      );

      if (nativeBridge) {
        try {
          await nativeBridge.call('set_taskbar', { mode: 'default', opacity: 255 });
          await nativeBridge.call('set_desktop_icons', { visible: true });
          await nativeBridge.call('restore_icons', { storageDir: getIconsStorageDir() });
        } catch (_) {}
      }

      if (aiWindow && !aiWindow.isDestroyed()) {
        aiWindow.hide();
      }

      await applyConfigUpdate({
        taskbar: { mode: 'default', opacity: 255 },
        desktop: { nativeIconsVisible: true, portalsEnabled: false },
        widgets: { enabled: false },
        dock: { enabled: false },
        capsule: { enabled: false },
        wallpaper: { liveEnabled: false },
        screenFilter: { dimmer: 0 }
      });
      return { mode: 'windows_default', state: getFullState() };
    }

    const restore = savedAuraFullSnapshot || {
      taskbar: { mode: 'clear', opacity: 190 },
      desktop: { nativeIconsVisible: false, portalsEnabled: true },
      widgets: { enabled: true },
      dock: { enabled: true },
      capsule: { enabled: true },
      wallpaper: { liveEnabled: true },
      screenFilter: { dimmer: 0, warmth: 28 },
      aiWasVisible: true
    };
    const showAiAgain = restore.aiWasVisible !== false;
    savedAuraFullSnapshot = null;

    await applyConfigUpdate({
      taskbar: {
        mode: restore.taskbar?.mode === 'default' ? 'clear' : restore.taskbar?.mode || 'clear',
        opacity: restore.taskbar?.opacity || 190
      },
      desktop: {
        nativeIconsVisible: false,
        portalsEnabled: restore.desktop?.portalsEnabled || true
      },
      widgets: { enabled: restore.widgets?.enabled || true },
      dock: { enabled: restore.dock?.enabled || true },
      capsule: { enabled: restore.capsule?.enabled !== false },
      wallpaper: { liveEnabled: restore.wallpaper?.liveEnabled !== false },
      screenFilter: restore.screenFilter || { dimmer: 0, warmth: 28 }
    });

    if (showAiAgain) {
      createAiWindow(true);
    }
    return { mode: 'aura_restored', state: getFullState() };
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
      if (targetPath === 'ms-screenclip:') {
        if (nativeBridge) {
          await nativeBridge.call('system_action', { action: 'screen_snip' });
          return true;
        }
        await shell.openExternal(targetPath);
        return true;
      }
      if (targetPath.startsWith('ms-')) {
        if (nativeBridge) {
          await nativeBridge.call('system_action', { action: 'open_uri', uri: targetPath });
          return true;
        }
        await shell.openExternal(targetPath);
        return true;
      }
      if (targetPath.startsWith('http://') || targetPath.startsWith('https://')) {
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

  // ==================== Free Cloud AI Companion & Spatial Director ====================
  ipcMain.on('aura:toggle-ai', () => toggleAiWindow());
  ipcMain.handle('aura:open-ai', () => openAiWindowExpanded());
  ipcMain.on('aura:hide-ai', () => {
    if (aiWindow && !aiWindow.isDestroyed()) aiWindow.hide();
  });
  ipcMain.handle('aura:ai-set-mode', (_e, mode) => setAiWindowMode(mode));
  ipcMain.handle('aura:get-layout-presets', () => LAYOUT_PRESETS);
  ipcMain.handle('aura:apply-layout-preset', (_e, presetId) => applySmartLayoutPreset(presetId, true));
  ipcMain.handle('aura:get-scenes', () => WORKSPACE_SCENES);
  ipcMain.handle('aura:apply-scene', (_e, sceneId) => applyWorkspaceScene(sceneId, true));
  ipcMain.handle('aura:ai-undo', () => undoLastAiAction());

  // ==================== Smart Clipboard Vault ====================
  ipcMain.handle('aura:clipboard-get', () => clipboardHistory);
  ipcMain.handle('aura:clipboard-copy', (_e, text) => {
    const val = String(text || '');
    if (val) {
      lastObservedClipText = val;
      clipboard.writeText(val);
    }
    return { ok: true };
  });
  ipcMain.handle('aura:clipboard-pin', (_e, id) => {
    clipboardHistory = clipboardHistory.map((c) => (c.id === id ? { ...c, pinned: !c.pinned } : c));
    const pinned = clipboardHistory.filter((c) => c.pinned);
    const unpinned = clipboardHistory.filter((c) => !c.pinned);
    clipboardHistory = [...pinned, ...unpinned];
    broadcastClipboard();
    return clipboardHistory;
  });
  ipcMain.handle('aura:clipboard-delete', (_e, id) => {
    clipboardHistory = clipboardHistory.filter((c) => c.id !== id);
    broadcastClipboard();
    return clipboardHistory;
  });
  ipcMain.handle('aura:clipboard-clear', () => {
    clipboardHistory = clipboardHistory.filter((c) => c.pinned);
    broadcastClipboard();
    return clipboardHistory;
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

  ipcMain.handle('aura:ai-get-settings', () => buildAiSettingsPayload());

  ipcMain.handle('aura:ai-save-settings', (_e, payload) => {
    if (!payload || typeof payload !== 'object') return { ok: false };
    const aiPatch = { ...(config.ai || {}) };
    let changedConfig = false;
    if (typeof payload.provider === 'string') {
      aiPatch.provider = payload.provider;
      changedConfig = true;
    }
    if (typeof payload.customModel === 'string') {
      aiPatch.customModel = payload.customModel.trim();
      changedConfig = true;
    }
    if (typeof payload.customBaseUrl === 'string') {
      aiPatch.customBaseUrl = payload.customBaseUrl.trim();
      changedConfig = true;
    }
    if (changedConfig) {
      config.ai = aiPatch;
      saveConfig();
    }
    const secretPatch = {};
    if (typeof payload.geminiKey === 'string') {
      secretPatch.geminiKey = payload.geminiKey.trim();
      cachedGeminiModel = null;
    }
    if (typeof payload.openaiKey === 'string') {
      secretPatch.openaiKey = payload.openaiKey.trim();
    }
    if (typeof payload.anthropicKey === 'string') {
      secretPatch.anthropicKey = payload.anthropicKey.trim();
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
    broadcastAiSettings();
    broadcastState();
    return {
      ok: true,
      ...buildAiSettingsPayload()
    };
  });

  ipcMain.handle('aura:ai-test-key', async (_e, payload) => {
    try {
      if (payload && typeof payload === 'object') {
        const aiPatch = { ...(config.ai || {}) };
        if (typeof payload.provider === 'string') aiPatch.provider = payload.provider;
        if (typeof payload.customModel === 'string') aiPatch.customModel = payload.customModel.trim();
        if (typeof payload.customBaseUrl === 'string') aiPatch.customBaseUrl = payload.customBaseUrl.trim();
        config.ai = aiPatch;
        saveConfig();
        const sp = {};
        for (const k of ['geminiKey', 'openaiKey', 'anthropicKey', 'groqKey', 'openrouterKey']) {
          if (typeof payload[k] === 'string' && payload[k].trim()) {
            sp[k] = payload[k].trim();
          }
        }
        if (Object.keys(sp).length > 0) {
          saveAiSecrets(sp);
          cachedGeminiModel = null;
          cachedGroqModel = null;
          cachedOpenRouterFreeModel = null;
        }
        broadcastAiSettings();
        broadcastState();
      }
      const res = await queryProviderDirect(
        config.ai?.provider || 'pollinations',
        loadAiSecrets(),
        'ענה במילה אחת בעברית בלבד: מחובר',
        [{ role: 'user', content: 'בדיקת חיבור מפתח API' }],
        AbortSignal.timeout(12000)
      );
      return {
        ok: true,
        modelLabel: res.modelLabel,
        sample: (res.replyText || 'מחובר').slice(0, 60),
        settings: buildAiSettingsPayload()
      };
    } catch (err) {
      return {
        ok: false,
        error: err && err.message ? err.message : 'בדיקת המפתח נכשלה',
        settings: buildAiSettingsPayload()
      };
    }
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

  ipcMain.handle('aura:ai-run-prompt', async (_e, promptText) => {
    const clean = String(promptText || '').trim();
    if (!clean) return { ok: false };
    await openAiWindowExpanded();
    if (aiWindow && !aiWindow.isDestroyed()) {
      if (aiWindow.webContents.isLoading()) {
        await new Promise((resolve) => aiWindow.webContents.once('did-finish-load', resolve));
      }
      aiWindow.webContents.send('aura:ai-external-prompt', clean);
      return { ok: true };
    }
    return { ok: false };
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

  ipcMain.on('aura:open-optimizer', () => createOptimizerWindow());
  ipcMain.on('aura:toggle-optimizer', () => toggleOptimizerWindow());
  ipcMain.on('aura:optimizer-win-control', (_e, action) => {
    if (!optimizerWindow || optimizerWindow.isDestroyed()) return;
    if (action === 'minimize') optimizerWindow.minimize();
    else if (action === 'maximize') {
      if (optimizerWindow.isMaximized()) optimizerWindow.unmaximize();
      else optimizerWindow.maximize();
    } else if (action === 'close') {
      optimizerWindow.hide();
    }
  });

  ipcMain.handle('aura:scan-performance', async (_e, opts) => {
    if (!nativeBridge) return { ok: false, error: 'Native performance engine unavailable' };
    try {
      const scan = await nativeBridge.call(
        'scan_performance',
        { parentPid: process.pid, ...(opts && typeof opts === 'object' ? opts : {}) },
        22000
      );
      if (scan && scan.backgroundProcesses && Array.isArray(scan.backgroundProcesses.items)) {
        for (const item of scan.backgroundProcesses.items) {
          if (item.exePath) {
            item.iconDataUrl = await resolveIconDataUrl(item.exePath);
          }
        }
      }
      if (scan && scan.startup && Array.isArray(scan.startup.items)) {
        for (const item of scan.startup.items) {
          if (item.exePath) {
            item.iconDataUrl = await resolveIconDataUrl(item.exePath);
          }
        }
      }
      if (scan && typeof scan === 'object') {
        scan.autoGamingGuard = config.optimizer ? config.optimizer.autoGamingGuard !== false : true;
      }
      return scan;
    } catch (err) {
      return { ok: false, error: err && err.message ? err.message : 'שגיאה בסריקת ביצועי המערכת' };
    }
  });

  ipcMain.handle('aura:optimize-action', async (_e, payload) => {
    if (!payload || typeof payload !== 'object') return { ok: false };
    if (payload.action === 'toggle_auto_gaming_guard') {
      const cur = config.optimizer ? config.optimizer.autoGamingGuard !== false : true;
      const next = typeof payload.enable === 'boolean' ? payload.enable : !cur;
      await applyConfigUpdate({ optimizer: { ...(config.optimizer || {}), autoGamingGuard: next } });
      return { ok: true, autoGamingGuard: next };
    }
    if (!nativeBridge) return { ok: false, error: 'Native performance engine unavailable' };
    try {
      return await nativeBridge.call(
        'optimize_action',
        { parentPid: process.pid, ...payload },
        25000
      );
    } catch (err) {
      return { ok: false, error: err && err.message ? err.message : 'הפעולה נכשלה' };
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
      applyOverlayWindowStyle(target, false);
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

async function emitSmoothText(sender, reqId, fullText, modelLabel, signal, extraDone = {}) {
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
    sender.send('aura:ai-stream', { reqId, delta: '', fullText, done: true, modelLabel, ...extraDone });
  }
}

async function queryProviderDirect(provider, secrets, systemPrompt, cleanHistory, signal) {
  let replyText = '';
  let modelLabel = 'Aura Free Cloud';
  const customModel = (config.ai?.customModel || '').trim();
  const customBaseUrl = (config.ai?.customBaseUrl || '').trim().replace(/\/+$/, '');

  if (provider === 'gemini') {
    const apiKey = (secrets.geminiKey || '').trim();
    if (!apiKey) throw new Error('הזן מפתח Google Gemini API בשדה המפתח או עבור ל-Aura Free Cloud');
    const modelPath = customModel
      ? (customModel.startsWith('models/') ? customModel : `models/${customModel}`)
      : await discoverGeminiFlashModel(apiKey, signal);
    modelLabel = `Gemini • ${modelPath.replace('models/', '')}`;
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
          generationConfig: { temperature: 0.7, maxOutputTokens: 1400 }
        }),
        signal
      }
    );
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error?.message || `שגיאת Gemini (${res.status})`);
    replyText =
      data.candidates?.[0]?.content?.parts
        ?.map((p) => p.text || '')
        .join('')
        .trim() || '';
  } else if (provider === 'openai') {
    const apiKey = (secrets.openaiKey || '').trim();
    if (!apiKey) throw new Error('הזן מפתח OpenAI API (sk-...) בשדה המפתח או עבור ל-Aura Free Cloud');
    const modelId = customModel || 'gpt-4o-mini';
    modelLabel = `OpenAI • ${modelId}`;
    const endpoint = customBaseUrl ? `${customBaseUrl}/chat/completions` : 'https://api.openai.com/v1/chat/completions';
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: modelId,
        messages: [{ role: 'system', content: systemPrompt }, ...cleanHistory],
        temperature: 0.7,
        max_tokens: 1400
      }),
      signal
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error?.message || `שגיאת OpenAI (${res.status})`);
    replyText = (data.choices?.[0]?.message?.content || '').trim();
  } else if (provider === 'anthropic') {
    const apiKey = (secrets.anthropicKey || '').trim();
    if (!apiKey) throw new Error('הזן מפתח Anthropic Claude API (sk-ant-...) בשדה המפתח או עבור ל-Aura Free Cloud');
    const modelId = customModel || 'claude-3-7-sonnet-latest';
    modelLabel = `Claude • ${modelId}`;
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: modelId,
        max_tokens: 1400,
        system: systemPrompt,
        messages: cleanHistory
      }),
      signal
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error?.message || `שגיאת Claude (${res.status})`);
    replyText =
      (Array.isArray(data.content) ? data.content.map((c) => c.text || '').join('') : '').trim();
  } else if (provider === 'groq') {
    const apiKey = (secrets.groqKey || '').trim();
    if (!apiKey) throw new Error('הזן מפתח Groq API (gsk_...) בשדה המפתח או עבור ל-Aura Free Cloud');
    const modelId = customModel || (await discoverGroqModel(apiKey, signal));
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
        max_tokens: 1400
      }),
      signal
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error?.message || `שגיאת Groq (${res.status})`);
    replyText = (data.choices?.[0]?.message?.content || '').trim();
  } else if (provider === 'openrouter') {
    const apiKey = (secrets.openrouterKey || '').trim();
    if (!apiKey && !customBaseUrl) {
      throw new Error('הזן מפתח OpenRouter API או Custom Endpoint בשדה ההגדרות');
    }
    const modelId = customModel || (await discoverOpenRouterFreeModel(signal));
    const endpoint = customBaseUrl ? `${customBaseUrl}/chat/completions` : 'https://openrouter.ai/api/v1/chat/completions';
    modelLabel = customBaseUrl ? `Custom • ${modelId}` : `OpenRouter • ${modelId}`;
    const headers = {
      'Content-Type': 'application/json',
      'HTTP-Referer': 'https://aura-os.local',
      'X-Title': 'Aura OS 2.5'
    };
    if (apiKey) headers.Authorization = `Bearer ${apiKey}`;
    const res = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: modelId,
        messages: [{ role: 'system', content: systemPrompt }, ...cleanHistory],
        max_tokens: 1400
      }),
      signal
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error?.message || `שגיאת שרת API (${res.status})`);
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
          signal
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
        if (signal && signal.aborted) throw err;
        lastErr = err;
      }
    }
    if (!replyText && lastErr) throw lastErr;
  }

  return { replyText, modelLabel };
}

async function handleCloudAiChat(sender, { reqId, messages }) {
  const id = reqId || 'ai-' + Date.now();
  const abortCtrl = new AbortController();
  activeAiAborts.set(id, abortCtrl);

  const provider = config.ai?.provider || 'pollinations';
  const secrets = loadAiSecrets();
  const bounds = screen.getPrimaryDisplay().bounds;
  const systemPrompt = buildSpatialDirectorSystemPrompt(config, lastTelemetry, bounds);

  const cleanHistory = (Array.isArray(messages) ? messages : [])
    .slice(-12)
    .map((m) => ({
      role: m.role === 'assistant' ? 'assistant' : 'user',
      content: String(m.content || '').slice(0, 6000)
    }))
    .filter((m) => m.content.trim().length > 0);

  const lastUserMsg = [...cleanHistory].reverse().find((m) => m.role === 'user')?.content || '';

  try {
    const { replyText, modelLabel } = await queryProviderDirect(
      provider,
      secrets,
      systemPrompt,
      cleanHistory,
      abortCtrl.signal
    );

    if (!replyText) {
      throw new Error('לא התקבלה תשובה מהענן. נסה שוב בעוד רגע.');
    }

    const parsed = parseAiActionsFromReply(replyText);
    const effectiveActions = parsed.actions || inferFallbackActionsFromPrompt(lastUserMsg);
    let executedActions = [];
    if (effectiveActions) {
      const execRes = await executeAiActions(effectiveActions);
      executedActions = execRes.executedLabels || [];
    }

    const displayReply =
      parsed.cleanText ||
      (executedActions.length > 0
        ? 'סידרתי ועדכנתי את שולחן העבודה שלך בזמן אמת.'
        : replyText);

    await emitSmoothText(sender, id, displayReply, modelLabel, abortCtrl.signal, {
      executedActions,
      canUndo: !!previousConfigSnapshot
    });
    return {
      ok: true,
      reqId: id,
      text: displayReply,
      modelLabel,
      executedActions,
      canUndo: !!previousConfigSnapshot
    };
  } catch (err) {
    if (abortCtrl.signal.aborted) {
      return { ok: false, aborted: true, reqId: id };
    }
    // Resilient Local Spatial Director fallback if cloud fails on an explicit desktop layout command
    const localActions = inferFallbackActionsFromPrompt(lastUserMsg);
    if (localActions) {
      const execRes = await executeAiActions(localActions);
      const executedActions = execRes.executedLabels || [];
      const fallbackReply = 'בוצע מיד — סידרתי ועיצבתי מחדש את שולחן העבודה שלך.';
      await emitSmoothText(sender, id, fallbackReply, 'Aura Spatial Director', abortCtrl.signal, {
        executedActions,
        canUndo: !!previousConfigSnapshot
      });
      return {
        ok: true,
        reqId: id,
        text: fallbackReply,
        modelLabel: 'Aura Spatial Director',
        executedActions,
        canUndo: !!previousConfigSnapshot
      };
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
      for (const w of tel.openWindows.slice(0, 12)) {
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
  Menu.setApplicationMenu(null);
  loadConfig();

  // Heal mismatched scene/preset combinations saved before preset->scene sync
  const scenePresetExpect = {
    deep_focus: 'focus_creator',
    gaming_boost: 'cyber_cockpit',
    cinema_lounge: 'minimal_zen',
    creator_full: 'studio_symmetric'
  };
  if (
    config.activeScene &&
    config.activeScene !== 'custom' &&
    scenePresetExpect[config.activeScene] &&
    config.activeLayoutPreset &&
    config.activeLayoutPreset !== scenePresetExpect[config.activeScene]
  ) {
    config.activeScene = config.activeLayoutPreset === 'studio_symmetric' ? 'creator_full' : 'custom';
    saveConfig();
  }

  // One-time spatial geometry upgrade so legacy scattered/clipped widget layouts snap cleanly into place
  if (needsLayoutMigration) {
    const prevNative = config.desktop?.nativeIconsVisible;
    const upgraded = computeSmartLayoutPatch(
      'studio_symmetric',
      config,
      screen.getPrimaryDisplay().bounds
    );
    config = deepMerge(config, upgraded);
    if (typeof prevNative === 'boolean') {
      config.desktop.nativeIconsVisible = prevNative;
    }
    config.layoutVersion = 5;
    saveConfig();
  }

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

  if (!isVerifyMode) {
    await syncNativeState();
  } else {
    config.desktop.nativeIconsVisible = lastTelemetry.desktopIconsVisible;
  }

  createDesktopWindow();
  createCapsuleWindow();
  createDockWindow();
  createLauncherWindow();
  createAiWindow(true);
  createControlWindow();
  if (process.argv.includes('--open-optimizer') || isVerifyMode) {
    createOptimizerWindow();
  }
  createSystemTray();

  try {
    globalShortcut.register('Alt+Space', () => toggleLauncher());
    globalShortcut.register('Alt+A', () => toggleAiWindow());
    globalShortcut.register('Alt+O', () => toggleOptimizerWindow());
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
    if (capsuleWindow && !capsuleWindow.isDestroyed()) {
      capsuleWindow.setBounds(getCapsuleBounds());
      applyClippedOverlayShape(capsuleWindow);
    }
    if (dockWindow && !dockWindow.isDestroyed()) {
      dockWindow.setBounds(getDockBounds());
      applyClippedOverlayShape(dockWindow);
    }
    if (aiWindow && !aiWindow.isDestroyed()) {
      aiWindow.setBounds(getAiBoundsForMode(aiWindowMode));
      applyClippedOverlayShape(aiWindow);
    }
    if (desktopWindow && !desktopWindow.isDestroyed()) createDesktopWindow();
  });

  telemetryTimer = setInterval(pollTelemetry, 1500);
  pollClipboard();
  clipboardTimer = setInterval(pollClipboard, 1200);

  if (isVerifyMode) {
    const outArg = process.argv.find((a) => a.startsWith('--verify-out='));
    const outDir = outArg ? outArg.slice('--verify-out='.length) : null;
    const rendererErrors = [];
    for (const [name, win] of [
      ['control', controlWindow],
      ['optimizer', optimizerWindow],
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
      if (outDir) {
        fs.mkdirSync(outDir, { recursive: true });
      }

      // 1. Capture Aura Studio & Aura Core Performance Optimizer before hiding them for desktop screen proof
      if (outDir && controlWindow && !controlWindow.isDestroyed()) {
        try {
          controlWindow.webContents.send('aura:navigate-tab', 'ai');
          await new Promise((r) => setTimeout(r, 260));
          const imgStudio = await controlWindow.webContents.capturePage();
          fs.writeFileSync(path.join(outDir, 'v2-studio.png'), imgStudio.toPNG());
        } catch (_) {}
      }
      let optimizerVerify = null;
      if (optimizerWindow && !optimizerWindow.isDestroyed()) {
        try {
          await new Promise((r) => setTimeout(r, 900));
          if (outDir) {
            const imgOpt = await optimizerWindow.webContents.capturePage();
            fs.writeFileSync(path.join(outDir, 'v2-optimizer.png'), imgOpt.toPNG());
          }
          if (nativeBridge) {
            const pScan = await nativeBridge.call('scan_performance', { parentPid: process.pid, skipPing: true }, 12000);
            optimizerVerify = {
              ok: !!pScan?.ok,
              healthScore: pScan?.healthScore,
              cpu: pScan?.hardware?.cpuName,
              gpu: pScan?.hardware?.gpuName,
              findingsCount: Array.isArray(pScan?.findings) ? pScan.findings.length : 0,
              startupCount: pScan?.startup?.totalCount || 0,
              bgGroups: pScan?.backgroundProcesses?.totalGroups || 0
            };
          }
        } catch (err) {
          optimizerVerify = { ok: false, error: err.message };
        }
        optimizerWindow.hide();
      }

      // 2. Hide Studio so real CopyFromScreen shows the full desktop, widgets, stacks, capsule, dock, and AI window
      if (controlWindow && !controlWindow.isDestroyed()) {
        controlWindow.hide();
      }
      if (aiWindow && !aiWindow.isDestroyed()) {
        await openAiWindowExpanded();
      }

      // 3. Stress-test real user interaction: setIgnoreMouseEvents(false) + focus() + Win32 WM_NCACTIVATE
      for (const [w, noAct] of [
        [desktopWindow, false],
        [capsuleWindow, false],
        [dockWindow, false]
      ]) {
        if (w && !w.isDestroyed()) {
          w.setIgnoreMouseEvents(false);
        }
        await applyOverlayWindowStyle(w, noAct, true);
      }
      if (desktopWindow && !desktopWindow.isDestroyed()) desktopWindow.focus();
      await new Promise((r) => setTimeout(r, 120));
      if (aiWindow && !aiWindow.isDestroyed()) aiWindow.focus();
      await new Promise((r) => setTimeout(r, 120));

      const deskStyle = await applyOverlayWindowStyle(desktopWindow, false, true);
      const capStyle = await applyOverlayWindowStyle(capsuleWindow, false, true);
      const dockStyle = await applyOverlayWindowStyle(dockWindow, false, true);
      const aiStyle = await applyOverlayWindowStyle(aiWindow, false, true);
      const launcherStyle = await applyOverlayWindowStyle(launcherWindow, false, true);

      for (const w of [desktopWindow, capsuleWindow, dockWindow]) {
        if (w && !w.isDestroyed()) {
          w.setIgnoreMouseEvents(true, { forward: true });
        }
      }
      await new Promise((r) => setTimeout(r, 260));

      let realScreenCapture = null;
      if (outDir) {
        try {
          const sources = await desktopCapturer.getSources({
            types: ['screen'],
            thumbnailSize: { width: 1920, height: 1080 }
          });
          if (sources && sources[0] && !sources[0].thumbnail.isEmpty()) {
            const pngBuf = sources[0].thumbnail.toPNG();
            fs.writeFileSync(path.join(outDir, 'v2-real-screen.png'), pngBuf);
            realScreenCapture = { ok: true, method: 'wgc-desktopCapturer', bytes: pngBuf.length };
          } else if (nativeBridge) {
            realScreenCapture = await nativeBridge.call('capture_screen', {
              path: path.join(outDir, 'v2-real-screen.png')
            });
          }
        } catch (err) {
          realScreenCapture = { ok: false, error: err.message };
        }
      }

      // 4. Verify Live Cloud AI Natural-Language Spatial Director & Undo round-trip
      const beforePreset = config.activeLayoutPreset;
      const liveChatRes = await handleCloudAiChat(aiWindow.webContents, {
        reqId: 'verify-ai-director',
        messages: [{ role: 'user', content: 'תעשה פריסת זן מינימליסטית נקייה' }]
      });
      const zenApplied = config.activeLayoutPreset === 'minimal_zen' && config.widgets.telemetry.enabled === false;
      const undoTest = await undoLastAiAction();
      await new Promise((r) => setTimeout(r, 620));

      const report = {
        verifyOk: rendererErrors.length === 0,
        rendererErrors,
        scannedAppsCount: scannedApps.length,
        desktopItemsCount: desktopItems.length,
        optimizerVerify,
        realScreenCapture,
        aiDirectorTest: {
          beforePreset,
          liveChatOk: !!liveChatRes?.ok,
          liveChatReply: liveChatRes?.text || '',
          liveChatModel: liveChatRes?.modelLabel || '',
          executedLabels: liveChatRes?.executedActions || [],
          zenApplied,
          undoRestored: undoTest.ok
        },
        overlayStyles: {
          desktop: deskStyle,
          capsule: capStyle,
          dock: dockStyle,
          ai: aiStyle,
          launcher: launcherStyle
        },
        windowBounds: {
          desktop: desktopWindow && !desktopWindow.isDestroyed() ? desktopWindow.getBounds() : null,
          capsule: capsuleWindow && !capsuleWindow.isDestroyed() ? capsuleWindow.getBounds() : null,
          dock: dockWindow && !dockWindow.isDestroyed() ? dockWindow.getBounds() : null,
          ai: aiWindow && !aiWindow.isDestroyed() ? aiWindow.getBounds() : null,
          launcher: launcherWindow && !launcherWindow.isDestroyed() ? launcherWindow.getBounds() : null
        },
        windowsOpen: {
          control: !!(controlWindow && !controlWindow.isDestroyed()),
          optimizer: !!(optimizerWindow && !optimizerWindow.isDestroyed()),
          capsule: !!(capsuleWindow && !capsuleWindow.isDestroyed()),
          dock: !!(dockWindow && !dockWindow.isDestroyed()),
          desktop: !!(desktopWindow && !desktopWindow.isDestroyed()),
          launcher: !!(launcherWindow && !launcherWindow.isDestroyed()),
          ai: !!(aiWindow && !aiWindow.isDestroyed())
        }
      };

      if (outDir) {
        try {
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
    }, 3400);
  }
});

app.on('will-quit', () => {
  isQuitting = true;
  if (telemetryTimer) clearInterval(telemetryTimer);
  if (clipboardTimer) clearInterval(clipboardTimer);
  globalShortcut.unregisterAll();
  if (nativeBridge) nativeBridge.stop();
});
