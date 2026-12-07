// Aura OS 2.0 — 4 Radically Distinct Design Worlds & Spatial Shell Configuration

const THEMES = {
  aether: {
    id: 'aether',
    name: 'Aether Spatial',
    hebrewName: 'מרחב אתרי',
    subtitle: 'זכוכית אופטית כהה, עומק מרחבי ותאורת משי חיה',
    tag: 'SIGNATURE',
    isLight: false,
    designLanguage: 'spatial', // 'spatial' | 'dotmatrix' | 'editorial' | 'kinetic'
    accent: '#818cf8',
    accent2: '#38bdf8',
    accent3: '#e879f9',
    bgApp: '#070910',
    surfaceGrad: 'linear-gradient(155deg, #171b2d 0%, #0b0e18 100%)',
    surfaceElevated: 'linear-gradient(155deg, #1f253b 0%, #0f1220 100%)',
    border: 'rgba(255, 255, 255, 0.14)',
    borderHighlight: 'rgba(255, 255, 255, 0.30)',
    text: '#f8fafc',
    textMuted: '#94a3b8',
    radiusPx: 28,
    glowStrength: 0.55,
    taskbarMode: 'clear',
    taskbarOpacity: 175,
    taskbarTint: '#090c15',
    wallpaperPreset: 'aether',
    iconStyle: 'aether',
    previewBg: 'radial-gradient(circle at 20% 20%, #312e81 0%, #090d16 58%, #0c4a6e 100%)'
  },
  nothing: {
    id: 'nothing',
    name: 'Monolith Dot',
    hebrewName: 'מונוליט תעשייתי',
    subtitle: 'השראת Nothing OS ו-Teenage Engineering • מטריצת נקודות ואדום טכני',
    tag: 'INDUSTRIAL',
    isLight: false,
    designLanguage: 'dotmatrix',
    accent: '#ff2e2e',
    accent2: '#ffffff',
    accent3: '#71717a',
    bgApp: '#09090b',
    surfaceGrad: 'linear-gradient(160deg, #141417 0%, #0a0a0c 100%)',
    surfaceElevated: 'linear-gradient(160deg, #1c1c20 0%, #0e0e11 100%)',
    border: 'rgba(255, 255, 255, 0.16)',
    borderHighlight: 'rgba(255, 46, 46, 0.65)',
    text: '#fafafa',
    textMuted: '#a1a1aa',
    radiusPx: 22,
    glowStrength: 0.30,
    taskbarMode: 'tinted',
    taskbarOpacity: 235,
    taskbarTint: '#09090b',
    wallpaperPreset: 'dotfield',
    iconStyle: 'nothing',
    previewBg: 'radial-gradient(circle at 75% 25%, rgba(255,46,46,0.28) 0%, #09090b 62%)'
  },
  solaire: {
    id: 'solaire',
    name: 'Solaire Ceramic',
    hebrewName: 'קרמיקה חמה',
    subtitle: 'אבן גיר חלבית, דיו אספרסו וזהב מוברש • נקי, שקט ואלגנטי',
    tag: 'EDITORIAL',
    isLight: true,
    designLanguage: 'editorial',
    accent: '#d97706',
    accent2: '#1c1917',
    accent3: '#b45309',
    bgApp: '#f2efe9',
    surfaceGrad: 'linear-gradient(155deg, #fcfaf6 0%, #eee9df 100%)',
    surfaceElevated: 'linear-gradient(155deg, #ffffff 0%, #f4f0e8 100%)',
    border: 'rgba(28, 25, 23, 0.11)',
    borderHighlight: 'rgba(217, 119, 6, 0.45)',
    text: '#1c1917',
    textMuted: '#78716c',
    radiusPx: 26,
    glowStrength: 0.22,
    taskbarMode: 'glass',
    taskbarOpacity: 235,
    taskbarTint: '#f2efe9',
    wallpaperPreset: 'solaire',
    iconStyle: 'solaire',
    previewBg: 'linear-gradient(135deg, #fef3c7 0%, #f5f5f4 52%, #e7e5e4 100%)'
  },
  kinetic: {
    id: 'kinetic',
    name: 'Kinetic OLED',
    hebrewName: 'פלזמה קינטית',
    subtitle: 'שחור OLED עמוק, חוטי לייזר ביו-לומינסנטיים ותגובה חדה לסאונד',
    tag: 'HYPER-OLED',
    isLight: false,
    designLanguage: 'kinetic',
    accent: '#00f5d4',
    accent2: '#9b5de5',
    accent3: '#00bbf9',
    bgApp: '#040508',
    surfaceGrad: 'linear-gradient(155deg, #0b0f18 0%, #05070c 100%)',
    surfaceElevated: 'linear-gradient(155deg, #101623 0%, #070910 100%)',
    border: 'rgba(0, 245, 212, 0.22)',
    borderHighlight: 'rgba(0, 245, 212, 0.65)',
    text: '#f0fdfa',
    textMuted: '#64748b',
    radiusPx: 18,
    glowStrength: 0.78,
    taskbarMode: 'tinted',
    taskbarOpacity: 225,
    taskbarTint: '#040508',
    wallpaperPreset: 'kinetic',
    iconStyle: 'kinetic',
    previewBg: 'radial-gradient(circle at 25% 25%, rgba(0,245,212,0.28) 0%, #040508 55%, rgba(155,93,229,0.28) 100%)'
  }
};

const DEFAULT_CONFIG = {
  version: 2,
  layoutVersion: 5,
  activeLayoutPreset: 'studio_symmetric',
  activeScene: 'creator_full',
  themeId: 'aether',
  soundEffects: true,
  screenFilter: {
    dimmer: 0, // 0..65
    warmth: 28 // 0..100
  },
  customOverrides: {
    enabled: false,
    accent: '#818cf8',
    accent2: '#38bdf8',
    radiusPx: 28,
    glowStrength: 0.55
  },
  capsule: {
    enabled: true,
    showActiveApp: true,
    audioReactive: true
  },
  dock: {
    enabled: true,
    position: 'bottom',
    iconSize: 50,
    magnification: 1.38,
    autoDodgeMaximized: true,
    showOpenWindows: true,
    showSystemTrash: true,
    useThemedIcons: false,
    pinnedApps: []
  },
  taskbar: {
    mode: 'clear', // 'default' | 'clear' | 'glass' | 'tinted' | 'dock_only'
    opacity: 175,
    tintHex: '#090c15',
    alignment: 'center',
    autoHide: false
  },
  desktop: {
    nativeIconsVisible: true,
    portalsEnabled: true,
    portalCompactMode: false,
    portalUseThemedIcons: false,
    activeIconPackStyle: 'aether',
    portals: [
      { id: 'stack-main', title: 'מרחב עבודה ומשחקים', category: 'apps', x: 0.018, y: 0.067, collapsed: false },
      { id: 'stack-files', title: 'תיקיות ומסמכים', category: 'folders', x: 0.018, y: 0.398, collapsed: true }
    ]
  },
  widgets: {
    enabled: true,
    clock: {
      enabled: true,
      use24h: true,
      showSeconds: false,
      greetingName: '',
      x: 0.802,
      y: 0.067
    },
    telemetry: {
      enabled: true,
      x: 0.802,
      y: 0.269
    },
    media: {
      enabled: true,
      ambientSound: 'off',
      x: 0.802,
      y: 0.515
    },
    focus: {
      enabled: true,
      noteText: 'המרחב האישי שלך ב-Aura OS.\nאפשר לבקש מ-Aura AI לסדר ולעצב את כל המסך בשבילך.',
      pomodoroMinutes: 25,
      x: 0.018,
      y: 0.469
    },
    tasks: {
      enabled: true,
      x: 0.585,
      y: 0.067,
      items: [
        { id: 't-1', text: 'להגדיר מפתח API אישי או לעבוד ב-Free Cloud', done: false, priority: true },
        { id: 't-2', text: 'לנסות מצבי מרחב (פוקוס / גיימינג / קולנוע)', done: false, priority: false },
        { id: 't-3', text: 'לפתוח את שורת הפקודות החכמה ב-Alt + Space', done: false, priority: false }
      ]
    },
    quickhub: {
      enabled: true,
      x: 0.585,
      y: 0.362
    }
  },
  weather: {
    city: 'תל אביב',
    lat: 32.0853,
    lon: 34.7818
  },
  wallpaper: {
    liveEnabled: false,
    preset: 'aether', // 'aether' | 'dotfield' | 'solaire' | 'kinetic' | 'nebula'
    speed: 1.0,
    syncWindowsTheme: false
  },
  ai: {
    provider: 'pollinations', // 'pollinations' | 'gemini' | 'openai' | 'anthropic' | 'groq' | 'openrouter'
    customModel: '',
    customBaseUrl: '',
    alwaysOnTop: true,
    compactMode: false
  },
  optimizer: {
    autoGamingGuard: true
  }
};

module.exports = { THEMES, DEFAULT_CONFIG };
