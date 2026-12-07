// Aura OS 2.0 — Shared Design Engine, Bespoke SVG Icons, Tactile Audio, Icon Studio & Shaders

window.AuraUI = (function () {
  // ==================== Bespoke Vector SVG Icon System (Zero Emojis) ====================
  const SVG_PATHS = {
    orb: `<circle cx="12" cy="12" r="8.5" stroke="currentColor" stroke-width="1.6" opacity="0.45"/><circle cx="12" cy="12" r="4.2" fill="currentColor"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>`,
    worlds: `<path d="M12 3L3.5 7.8 12 12.6l8.5-4.8L12 3z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M3.5 12.2L12 17l8.5-4.8M3.5 16.4L12 21.2l8.5-4.8" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>`,
    capsule: `<rect x="3" y="7.5" width="18" height="9" rx="4.5" stroke="currentColor" stroke-width="1.7"/><circle cx="8" cy="12" r="2" fill="currentColor"/><path d="M12.5 12h5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>`,
    dock: `<rect x="2.5" y="4.5" width="19" height="15" rx="3.5" stroke="currentColor" stroke-width="1.6" opacity="0.5"/><rect x="6" y="14" width="12" height="2.8" rx="1.4" fill="currentColor"/>`,
    stacks: `<rect x="3.5" y="3.5" width="7.2" height="7.2" rx="2" stroke="currentColor" stroke-width="1.7"/><rect x="13.3" y="3.5" width="7.2" height="7.2" rx="2" stroke="currentColor" stroke-width="1.7"/><rect x="3.5" y="13.3" width="7.2" height="7.2" rx="2" stroke="currentColor" stroke-width="1.7"/><circle cx="16.9" cy="16.9" r="3.6" stroke="currentColor" stroke-width="1.7"/>`,
    widgets: `<rect x="3.5" y="3.5" width="17" height="7" rx="2.5" stroke="currentColor" stroke-width="1.7"/><rect x="3.5" y="13.5" width="7.5" height="7" rx="2.5" stroke="currentColor" stroke-width="1.7"/><rect x="13.5" y="13.5" width="7" height="7" rx="2.5" stroke="currentColor" stroke-width="1.7"/>`,
    wallpaper: `<rect x="3" y="4.5" width="18" height="15" rx="3" stroke="currentColor" stroke-width="1.7"/><circle cx="8.5" cy="9.5" r="1.8" fill="currentColor"/><path d="M4 17.5l5.2-4.8 3.8 3.4 3.2-2.8 4 4.2" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>`,
    command: `<path d="M7.5 7.5a2.5 2.5 0 1 1-2.5 2.5h14a2.5 2.5 0 1 1-2.5-2.5v9a2.5 2.5 0 1 1 2.5-2.5H5a2.5 2.5 0 1 1 2.5 2.5v-9z" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>`,
    search: `<circle cx="11" cy="11" r="6.8" stroke="currentColor" stroke-width="1.8"/><path d="M16.2 16.2L20.5 20.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>`,
    play: `<path d="M8 5.8v12.4a.8.8 0 0 0 1.24.67l9.6-6.2a.8.8 0 0 0 0-1.34l-9.6-6.2A.8.8 0 0 0 8 5.8z" fill="currentColor"/>`,
    prev: `<path d="M17.5 6.5L9.5 12l8 5.5V6.5z" fill="currentColor"/><path d="M6.5 6.5v11" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>`,
    next: `<path d="M6.5 6.5L14.5 12l-8 5.5V6.5z" fill="currentColor"/><path d="M17.5 6.5v11" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>`,
    volDown: `<path d="M5 9.5h3.5L13 5.8v12.4l-4.5-3.7H5a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M16.5 9.8a3.5 3.5 0 0 1 0 4.4" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>`,
    volUp: `<path d="M4.5 9.5H8l4.5-3.7v12.4L8 14.5H4.5a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M15.8 9.2a4 4 0 0 1 0 5.6M18.6 6.8a7.2 7.2 0 0 1 0 10.4" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>`,
    volMute: `<path d="M4.5 9.5H8l4.5-3.7v12.4L8 14.5H4.5a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M16 9.5l4.5 5M20.5 9.5l-4.5 5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>`,
    sliders: `<path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" opacity="0.45"/><circle cx="9" cy="7" r="2.2" fill="currentColor"/><circle cx="15" cy="12" r="2.2" fill="currentColor"/><circle cx="10.5" cy="17" r="2.2" fill="currentColor"/>`,
    sparkle: `<path d="M12 2.8l2.1 6.1 6.1 2.1-6.1 2.1L12 19.2l-2.1-6.1-6.1-2.1 6.1-2.1L12 2.8z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M19 3.5v3M17.5 5h3M5.5 17.5v2.5M4.25 18.75h2.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>`,
    send: `<path d="M20.5 3.5L10.8 13.2M20.5 3.5l-6.2 17-3.5-7.3-7.3-3.5 17-6.2z" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/>`,
    copy: `<rect x="8.5" y="8.5" width="11" height="11" rx="2.2" stroke="currentColor" stroke-width="1.7"/><path d="M5.5 15.5H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h8.5a2 2 0 0 1 2 2v.5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>`,
    pin: `<path d="M9 4.5h6l-1 5.5 2.5 2.2v1.8h-9v-1.8L10 10 9 4.5z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M12 14v6" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>`,
    settings: `<circle cx="12" cy="12" r="3" stroke="currentColor" stroke-width="1.7"/><path d="M12 3.2v2.1M12 18.7v2.1M3.2 12h2.1M18.7 12h2.1M5.8 5.8l1.5 1.5M16.7 16.7l1.5 1.5M18.2 5.8l-1.5 1.5M7.3 16.7l-1.5 1.5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>`,
    sun: `<circle cx="12" cy="12" r="4.2" stroke="currentColor" stroke-width="1.8"/><path d="M12 2.8v2.1M12 19.1v2.1M2.8 12h2.1M19.1 12h2.1M5.5 5.5l1.5 1.5M17 17l1.5 1.5M18.5 5.5L17 7M7 17l-1.5 1.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>`,
    cloud: `<path d="M7.2 18.5h10.3a3.8 3.8 0 0 0 .5-7.6 5.2 5.2 0 0 0-10-1.3A4.2 4.2 0 0 0 7.2 18.5z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>`,
    rain: `<path d="M7.2 15.2h10.3a3.6 3.6 0 0 0 .5-7.2 5 5 0 0 0-9.8-1.2 4 4 0 0 0-1 8.4z" stroke="currentColor" stroke-width="1.7"/><path d="M9 18l-1 2.5M13 18l-1 2.5M17 18l-1 2.5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>`,
    moon: `<path d="M19.5 14.5A7.8 7.8 0 0 1 9.5 4.5a7.8 7.8 0 1 0 10 10z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>`,
    reset: `<path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3L4.5 9" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M4.5 4.5V9H9" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`,
    trash: `<path d="M4.5 7h15M9.5 7V4.8c0-.5.4-.8.9-.8h3.2c.5 0 .9.3.9.8V7M6.8 7l.9 12c.1.8.7 1.4 1.5 1.4h5.6c.8 0 1.4-.6 1.5-1.4l.9-12" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>`,
    folder: `<path d="M3.5 7.2A2.2 2.2 0 0 1 5.7 5h3.8l2 2.2h6.8a2.2 2.2 0 0 1 2.2 2.2v8.4a2.2 2.2 0 0 1-2.2 2.2H5.7a2.2 2.2 0 0 1-2.2-2.2V7.2z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>`,
    plus: `<path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>`,
    close: `<path d="M6.5 6.5l11 11M17.5 6.5l-11 11" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>`,
    minimize: `<path d="M6 12h12" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>`,
    maximize: `<rect x="5.5" y="5.5" width="13" height="13" rx="2.2" stroke="currentColor" stroke-width="1.7"/>`,
    check: `<path d="M5 12.5l4.5 4.5L19 7.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`,
    wave: `<path d="M3 12h2.5l2.2-5.5 3.6 11 3.2-8.5 2.2 3H21" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>`,
    eye: `<path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6z" stroke="currentColor" stroke-width="1.7"/><circle cx="12" cy="12" r="2.6" stroke="currentColor" stroke-width="1.7"/>`,
    power: `<path d="M12 3.5v7.5M7.2 6.2a7.5 7.5 0 1 0 9.6 0" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>`,
    chevronDown: `<path d="M6.5 9.5L12 15l5.5-5.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`,
    chevronLeft: `<path d="M14.5 6.5L9 12l5.5 5.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`,
    layout: `<rect x="3.5" y="4" width="7.5" height="16" rx="2.2" stroke="currentColor" stroke-width="1.7"/><rect x="13.5" y="4" width="7" height="7" rx="2.2" stroke="currentColor" stroke-width="1.7"/><rect x="13.5" y="13.5" width="7" height="6.5" rx="2.2" stroke="currentColor" stroke-width="1.7"/>`,
    undo: `<path d="M9 7L4.5 11.5 9 16" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M5 11.5h9.5a5 5 0 0 1 0 10H12" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>`,
    expand: `<path d="M14.5 4.5h5v5M19.5 4.5L13.5 10.5M9.5 19.5h-5v-5M4.5 19.5l6-6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`,
    key: `<circle cx="8" cy="15" r="4.2" stroke="currentColor" stroke-width="1.7"/><path d="M11.2 11.8L19.5 3.5M16 7l2.5 2.5M18.5 4.5L21 7" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>`,
    eyeOff: `<path d="M3 3l18 18M10.6 10.6a2 2 0 0 0 2.8 2.8M9.9 5.1A9.8 9.8 0 0 1 12 4.8c6 0 9.5 7.2 9.5 7.2a16.8 16.8 0 0 1-3.2 4.3M6.2 6.2A16.5 16.5 0 0 0 2.5 12s3.5 7.2 9.5 7.2a9.7 9.7 0 0 0 4.6-1.2" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>`,
    clipboard: `<rect x="5.5" y="4.5" width="13" height="16" rx="2.4" stroke="currentColor" stroke-width="1.7"/><path d="M9 4.5V3.6c0-.6.5-1.1 1.1-1.1h3.8c.6 0 1.1.5 1.1 1.1v.9M8.5 10h7M8.5 14h4.5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>`,
    listCheck: `<path d="M4 7l2 2 3.5-3.5M4 14.5l2 2 3.5-3.5M12.5 7.5h7.5M12.5 15h7.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`,
    gamepad: `<rect x="2.5" y="6.5" width="19" height="11" rx="4.5" stroke="currentColor" stroke-width="1.7"/><path d="M7.5 10v4M5.5 12h4" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><circle cx="15.5" cy="11" r="1" fill="currentColor"/><circle cx="17.8" cy="13" r="1" fill="currentColor"/>`,
    film: `<rect x="3" y="4.5" width="18" height="15" rx="2.8" stroke="currentColor" stroke-width="1.7"/><path d="M7.5 4.5v15M16.5 4.5v15M3 9.5h4.5M16.5 9.5H21M3 14.5h4.5M16.5 14.5H21" stroke="currentColor" stroke-width="1.6"/>`,
    camera: `<path d="M3.5 8.5A2.2 2.2 0 0 1 5.7 6.3h2.1l1.4-2h5.6l1.4 2h2.1a2.2 2.2 0 0 1 2.2 2.2v8.8a2.2 2.2 0 0 1-2.2 2.2H5.7a2.2 2.2 0 0 1-2.2-2.2V8.5z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><circle cx="12" cy="12.7" r="3.3" stroke="currentColor" stroke-width="1.7"/>`,
    lock: `<rect x="5" y="10.5" width="14" height="10" rx="2.5" stroke="currentColor" stroke-width="1.7"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>`,
    star: `<path d="M12 3.2l2.6 5.4 6 .8-4.3 4.2 1 5.9L12 16.7l-5.3 2.8 1-5.9L3.4 9.4l6-.8L12 3.2z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>`,
    globe: `<circle cx="12" cy="12" r="8.8" stroke="currentColor" stroke-width="1.7"/><path d="M3.5 12h17M12 3.2c2.4 2.4 3.7 5.5 3.7 8.8s-1.3 6.4-3.7 8.8c-2.4-2.4-3.7-5.5-3.7-8.8S9.6 5.6 12 3.2z" stroke="currentColor" stroke-width="1.6"/>`,
    zap: `<path d="M13 2.8L4.8 13.2h6.4L10.4 21.2l8.8-10.8h-6.4L13 2.8z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>`,
    brightness: `<circle cx="12" cy="12" r="4.5" stroke="currentColor" stroke-width="1.7"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M18.4 5.6L17 7M7 17l-1.4 1.4" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>`,
    gauge: `<path d="M4.2 18.5a9 9 0 1 1 15.6 0" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/><path d="M12 13l4.2-4.2" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/><circle cx="12" cy="13" r="1.8" fill="currentColor"/>`,
    cpu: `<rect x="6.5" y="6.5" width="11" height="11" rx="2.2" stroke="currentColor" stroke-width="1.7"/><rect x="9.5" y="9.5" width="5" height="5" rx="1" stroke="currentColor" stroke-width="1.5"/><path d="M9 3.5v3M15 3.5v3M9 17.5v3M15 17.5v3M3.5 9h3M3.5 15h3M17.5 9h3M17.5 15h3" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>`,
    shield: `<path d="M12 3.2l7.5 3.1v5.3c0 4.8-3.2 8.2-7.5 9.4-4.3-1.2-7.5-4.6-7.5-9.4V6.3L12 3.2z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M9 12.2l2.1 2.1 4.1-4.2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`,
    hardDrive: `<rect x="3" y="6" width="18" height="12" rx="2.8" stroke="currentColor" stroke-width="1.7"/><path d="M3.5 13h17" stroke="currentColor" stroke-width="1.5" opacity="0.55"/><circle cx="7.5" cy="15.5" r="1" fill="currentColor"/><circle cx="11" cy="15.5" r="1" fill="currentColor"/>`,
    activity: `<path d="M3 12h3.8l2.6-6.5 4.4 13 2.8-6.5H21" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`,
    leaf: `<path d="M19.5 4.5C12 4.5 6 8.5 5 16c-.2 1.5.5 3 2 3.5 7.5-1 11.5-7 12.5-15z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M5.5 18.5L13 11" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>`
  };

  function icon(name, size = 17, extraClass = '') {
    const body = SVG_PATHS[name] || SVG_PATHS.orb;
    return `<svg class="svg-ico ${extraClass}" style="width:${size}px;height:${size}px;" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;
  }

  // ==================== Theme Variables & Specular Tracking ====================
  let soundEnabled = true;

  function applyThemeVars(effectiveTheme, cfg) {
    if (!effectiveTheme) return;
    if (cfg && typeof cfg.soundEffects === 'boolean') soundEnabled = cfg.soundEffects;

    const root = document.documentElement;
    root.style.setProperty('--accent', effectiveTheme.accent);
    root.style.setProperty('--accent2', effectiveTheme.accent2);
    root.style.setProperty('--accent3', effectiveTheme.accent3 || effectiveTheme.accent2);
    root.style.setProperty('--bg-app', effectiveTheme.bgApp || '#070910');
    root.style.setProperty('--surface-grad', effectiveTheme.surfaceGrad);
    root.style.setProperty('--surface-elevated', effectiveTheme.surfaceElevated || effectiveTheme.surfaceGrad);
    root.style.setProperty('--border', effectiveTheme.border);
    root.style.setProperty('--border-hi', effectiveTheme.borderHighlight || effectiveTheme.border);
    root.style.setProperty('--text', effectiveTheme.text);
    root.style.setProperty('--text-muted', effectiveTheme.textMuted);
    root.style.setProperty('--radius', (effectiveTheme.radiusPx ?? 26) + 'px');
    root.style.setProperty('--glow-alpha', String(effectiveTheme.glowStrength ?? 0.5));

    const lang = effectiveTheme.designLanguage || 'spatial';
    document.body.classList.remove('lang-spatial', 'lang-dotmatrix', 'lang-editorial', 'lang-kinetic');
    document.body.classList.add('lang-' + lang);
    document.body.classList.toggle('light-mode', !!effectiveTheme.isLight);
  }

  function syncRangeFill(el) {
    if (!el || el.type !== 'range') return;
    const min = parseFloat(el.min || '0');
    const max = parseFloat(el.max || '100');
    const val = parseFloat(el.value || '0');
    const pct = max > min ? Math.max(0, Math.min(100, ((val - min) / (max - min)) * 100)) : 0;
    const isRtl = getComputedStyle(el).direction === 'rtl';
    el.style.setProperty('--range-dir', isRtl ? '270deg' : '90deg');
    el.style.setProperty('--range-pct', pct.toFixed(1) + '%');
  }

  function syncAllRanges(root = document) {
    if (!root || !root.querySelectorAll) return;
    root.querySelectorAll('input[type="range"]').forEach(syncRangeFill);
  }

  function initSpecularTracking() {
    document.addEventListener('input', (e) => {
      if (e.target && e.target.type === 'range') syncRangeFill(e.target);
    });
    requestAnimationFrame(() => syncAllRanges(document));

    window.addEventListener(
      'pointermove',
      (e) => {
        const surfaces = document.querySelectorAll('.aura-surface');
        for (let i = 0; i < surfaces.length; i++) {
          const el = surfaces[i];
          const r = el.getBoundingClientRect();
          if (
            e.clientX >= r.left - 80 &&
            e.clientX <= r.right + 80 &&
            e.clientY >= r.top - 80 &&
            e.clientY <= r.bottom + 80
          ) {
            el.style.setProperty('--mx', e.clientX - r.left + 'px');
            el.style.setProperty('--my', e.clientY - r.top + 'px');
          }
        }
      },
      { passive: true }
    );
  }

  // ==================== Subtle Tactile Harmonic Micro-Sound ====================
  let sfxCtx = null;
  function playTick(freq = 520, dur = 0.022, vol = 0.025) {
    if (!soundEnabled) return;
    try {
      if (!sfxCtx) sfxCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (sfxCtx.state === 'suspended') sfxCtx.resume();
      const osc = sfxCtx.createOscillator();
      const gain = sfxCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, sfxCtx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.55, sfxCtx.currentTime + dur);
      gain.gain.setValueAtTime(vol, sfxCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, sfxCtx.currentTime + dur);
      osc.connect(gain);
      gain.connect(sfxCtx.destination);
      osc.start();
      osc.stop(sfxCtx.currentTime + dur + 0.005);
    } catch (_) {}
  }

  const sfx = {
    tap: () => playTick(580, 0.02, 0.02),
    bloom: () => {
      playTick(440, 0.035, 0.022);
      setTimeout(() => playTick(660, 0.045, 0.018), 28);
    },
    world: () => {
      playTick(392, 0.05, 0.025);
      setTimeout(() => playTick(587.33, 0.07, 0.022), 45);
    }
  };

  // ==================== Custom Icon Pack Studio Renderer ====================
  function detectGlyphKind(item) {
    if (!item) return 'app';
    if (item.glyph && item.glyph !== 'app') return item.glyph;
    if (item.kind === 'folder') return 'folder';
    const s = ((item.name || '') + ' ' + (item.targetPath || '') + ' ' + (item.launchPath || '')).toLowerCase();
    if (s.includes('chrome') || s.includes('edge') || s.includes('brave') || s.includes('firefox') || s.includes('browser'))
      return 'globe';
    if (s.includes('code') || s.includes('antigravity') || s.includes('studio') || s.includes('git') || s.includes('blender') || s.includes('fusion'))
      return 'code';
    if (s.includes('term') || s.includes('powershell') || s.includes('cmd'))
      return 'terminal';
    if (s.includes('discord') || s.includes('whatsapp') || s.includes('telegram') || s.includes('chat'))
      return 'chat';
    if (s.includes('spotify') || s.includes('music') || s.includes('vlc'))
      return 'music';
    if (s.includes('steam') || s.includes('game') || s.includes('saber') || s.includes('sorcery') || s.includes('roulette') || item.kind === 'url')
      return 'gamepad';
    if (s.includes('setting') || s.includes('control'))
      return 'settings';
    if (s.includes('recycle') || s.includes('trash'))
      return 'trash';
    if (s.includes('search'))
      return 'search';
    if (s.includes('aura'))
      return 'sparkles';
    if (item.kind === 'file') return 'doc';
    return 'app';
  }

  const ICON_STYLES = {
    aether: {
      bg1: '#1e2238',
      bg2: '#0b0d17',
      orb: '#818cf8',
      orb2: '#38bdf8',
      border: 'rgba(255,255,255,0.28)',
      fg: '#f8fafc',
      fg2: '#a5b4fc',
      radius: 64
    },
    nothing: {
      bg1: '#161618',
      bg2: '#09090b',
      orb: '#ff2e2e',
      orb2: '#27272a',
      border: 'rgba(255,255,255,0.22)',
      fg: '#ffffff',
      fg2: '#ff2e2e',
      radius: 48,
      dots: true
    },
    solaire: {
      bg1: '#fbf9f5',
      bg2: '#e7e0d3',
      orb: '#f59e0b',
      orb2: '#d6d3d1',
      border: 'rgba(28,25,23,0.16)',
      fg: '#1c1917',
      fg2: '#b45309',
      radius: 62
    },
    kinetic: {
      bg1: '#0b131e',
      bg2: '#04060a',
      orb: '#00f5d4',
      orb2: '#9b5de5',
      border: 'rgba(0,245,212,0.5)',
      fg: '#00f5d4',
      fg2: '#e0fbfc',
      radius: 44
    }
  };

  const renderedCache = new Map();

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function renderStyledIconDataUrl(item, styleId = 'aether', size = 256) {
    const normStyle = ICON_STYLES[styleId] ? styleId : 'aether';
    const glyph = detectGlyphKind(item);
    const ch = ((item && item.name) || 'A').trim().charAt(0).toUpperCase();
    const key = `${normStyle}:${glyph}:${ch}:${size}`;
    if (renderedCache.has(key)) return renderedCache.get(key);

    const pal = ICON_STYLES[normStyle];
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    const sc = size / 256;
    ctx.scale(sc, sc);

    const pad = 18;
    const box = 220;

    // Outer elevation shadow
    ctx.save();
    ctx.shadowColor = normStyle === 'solaire' ? 'rgba(28,25,23,0.22)' : 'rgba(0,0,0,0.65)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 8;
    roundRect(ctx, pad, pad, box, box, pal.radius);
    const bg = ctx.createLinearGradient(pad, pad, 238, 238);
    bg.addColorStop(0, pal.bg1);
    bg.addColorStop(1, pal.bg2);
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.restore();

    // Clipped interior atmosphere
    ctx.save();
    roundRect(ctx, pad, pad, box, box, pal.radius);
    ctx.clip();

    if (pal.dots) {
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      for (let y = 32; y < 228; y += 16) {
        for (let x = 32; x < 228; x += 16) {
          ctx.beginPath();
          ctx.arc(x, y, 1.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      // Nothing OS signature red status dot in top-right corner
      ctx.fillStyle = '#ff2e2e';
      ctx.beginPath();
      ctx.arc(204, 52, 7, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const glow = ctx.createRadialGradient(74, 62, 8, 92, 88, 155);
      glow.addColorStop(0, pal.orb + '58');
      glow.addColorStop(0.55, pal.orb2 + '20');
      glow.addColorStop(1, 'transparent');
      ctx.fillStyle = glow;
      ctx.fillRect(pad, pad, box, box);

      const sheen = ctx.createLinearGradient(0, pad, 0, 118);
      sheen.addColorStop(0, normStyle === 'solaire' ? 'rgba(255,255,255,0.85)' : 'rgba(255,255,255,0.16)');
      sheen.addColorStop(1, 'transparent');
      ctx.fillStyle = sheen;
      ctx.fillRect(pad, pad, box, 90);
    }
    ctx.restore();

    // Crisp rim stroke
    roundRect(ctx, pad, pad, box, box, pal.radius);
    ctx.lineWidth = 3;
    ctx.strokeStyle = pal.border;
    ctx.stroke();

    // Vector symbol
    ctx.save();
    const fg = ctx.createLinearGradient(74, 74, 182, 182);
    fg.addColorStop(0, pal.fg);
    fg.addColorStop(1, pal.fg2);
    ctx.strokeStyle = fg;
    ctx.fillStyle = fg;
    ctx.lineWidth = 10.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    drawCanvasGlyph(ctx, glyph, ch);
    ctx.restore();

    const url = canvas.toDataURL('image/png');
    if (renderedCache.size > 260) renderedCache.clear();
    renderedCache.set(key, url);
    return url;
  }

  function drawCanvasGlyph(ctx, glyph, ch) {
    switch (glyph) {
      case 'folder':
        ctx.beginPath();
        ctx.moveTo(68, 96);
        ctx.lineTo(106, 96);
        ctx.lineTo(120, 112);
        ctx.lineTo(188, 112);
        ctx.lineTo(188, 172);
        ctx.lineTo(68, 172);
        ctx.closePath();
        ctx.stroke();
        break;
      case 'globe':
        ctx.beginPath();
        ctx.arc(128, 128, 50, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(128, 128, 22, 50, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(78, 128);
        ctx.lineTo(178, 128);
        ctx.stroke();
        break;
      case 'code':
        ctx.beginPath();
        ctx.moveTo(102, 100);
        ctx.lineTo(74, 128);
        ctx.lineTo(102, 156);
        ctx.moveTo(154, 100);
        ctx.lineTo(182, 128);
        ctx.lineTo(154, 156);
        ctx.moveTo(136, 90);
        ctx.lineTo(120, 166);
        ctx.stroke();
        break;
      case 'terminal':
        roundRect(ctx, 68, 84, 120, 88, 18);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(92, 114);
        ctx.lineTo(112, 128);
        ctx.lineTo(92, 142);
        ctx.moveTo(124, 142);
        ctx.lineTo(152, 142);
        ctx.stroke();
        break;
      case 'gamepad':
        roundRect(ctx, 66, 98, 124, 64, 30);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(98, 118);
        ctx.lineTo(98, 142);
        ctx.moveTo(86, 130);
        ctx.lineTo(110, 130);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(152, 122, 5.5, 0, Math.PI * 2);
        ctx.arc(166, 136, 5.5, 0, Math.PI * 2);
        ctx.fill();
        break;
      case 'music':
        ctx.beginPath();
        ctx.moveTo(110, 156);
        ctx.lineTo(110, 90);
        ctx.lineTo(170, 78);
        ctx.lineTo(170, 144);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(96, 158, 14, 0, Math.PI * 2);
        ctx.arc(156, 146, 14, 0, Math.PI * 2);
        ctx.fill();
        break;
      case 'chat':
        roundRect(ctx, 70, 84, 116, 78, 26);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(106, 123, 5.5, 0, Math.PI * 2);
        ctx.arc(128, 123, 5.5, 0, Math.PI * 2);
        ctx.arc(150, 123, 5.5, 0, Math.PI * 2);
        ctx.fill();
        break;
      case 'search':
        ctx.beginPath();
        ctx.arc(120, 120, 35, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(146, 146);
        ctx.lineTo(176, 176);
        ctx.stroke();
        break;
      case 'trash':
        ctx.beginPath();
        ctx.moveTo(84, 96);
        ctx.lineTo(172, 96);
        ctx.moveTo(94, 96);
        ctx.lineTo(100, 174);
        ctx.lineTo(156, 174);
        ctx.lineTo(162, 96);
        ctx.stroke();
        break;
      case 'settings':
        ctx.beginPath();
        ctx.arc(128, 128, 22, 0, Math.PI * 2);
        ctx.stroke();
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI) / 4;
          ctx.beginPath();
          ctx.moveTo(128 + Math.cos(a) * 34, 128 + Math.sin(a) * 34);
          ctx.lineTo(128 + Math.cos(a) * 48, 128 + Math.sin(a) * 48);
          ctx.stroke();
        }
        break;
      case 'sparkles':
        ctx.beginPath();
        ctx.moveTo(128, 70);
        ctx.quadraticCurveTo(132, 124, 186, 128);
        ctx.quadraticCurveTo(132, 132, 128, 186);
        ctx.quadraticCurveTo(124, 132, 70, 128);
        ctx.quadraticCurveTo(124, 124, 128, 70);
        ctx.closePath();
        ctx.fill();
        break;
      default:
        ctx.font = '700 82px Outfit, Rubik, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(ch || 'A', 128, 132);
        break;
    }
  }

  // ==================== Living Procedural Audio-Reactive Wallpapers ====================
  function createWallpaperAnimator(canvas, getOptions) {
    const ctx = canvas.getContext('2d');
    let rafId = null;
    const startTs = performance.now();

    function drawFrame(now, customW, customH, customCtx) {
      const c = customCtx || ctx;
      const w = customW || canvas.width;
      const h = customH || canvas.height;
      const opts = getOptions() || {};
      const preset = opts.preset || 'aether';
      const speed = opts.speed ?? 1.0;
      const audioBoost = (opts.audioPeak || 0) * 0.35;
      const t = (now - startTs) * 0.001 * speed;

      if (preset === 'aether' || preset === 'aurora') {
        const bg = c.createLinearGradient(0, 0, w, h);
        bg.addColorStop(0, '#05070e');
        bg.addColorStop(0.5, '#090d1a');
        bg.addColorStop(1, '#060913');
        c.fillStyle = bg;
        c.fillRect(0, 0, w, h);

        const orbs = [
          { x: 0.28 + Math.sin(t * 0.32) * 0.12, y: 0.34 + Math.cos(t * 0.24) * 0.08, r: 0.48 + audioBoost, col: 'rgba(99, 102, 241, 0.28)' },
          { x: 0.72 + Math.cos(t * 0.28) * 0.1, y: 0.62 + Math.sin(t * 0.3) * 0.09, r: 0.46 + audioBoost, col: 'rgba(56, 189, 248, 0.22)' },
          { x: 0.52 + Math.sin(t * 0.2) * 0.14, y: 0.25 + Math.cos(t * 0.35) * 0.07, r: 0.36 + audioBoost, col: 'rgba(232, 121, 249, 0.16)' }
        ];
        for (const o of orbs) {
          const rg = c.createRadialGradient(w * o.x, h * o.y, 10, w * o.x, h * o.y, Math.max(w, h) * o.r);
          rg.addColorStop(0, o.col);
          rg.addColorStop(1, 'transparent');
          c.fillStyle = rg;
          c.fillRect(0, 0, w, h);
        }

        // Silk light wave
        c.save();
        for (let k = 0; k < 3; k++) {
          c.beginPath();
          for (let x = 0; x <= w; x += Math.max(10, w / 90)) {
            const nx = x / w;
            const y =
              h * (0.45 + k * 0.07) +
              Math.sin(nx * Math.PI * 2.2 + t * 0.55 + k) * h * (0.07 + audioBoost * 0.2);
            if (x === 0) c.moveTo(x, y);
            else c.lineTo(x, y);
          }
          c.strokeStyle = k === 0 ? 'rgba(129,140,248,0.22)' : 'rgba(56,189,248,0.14)';
          c.lineWidth = 2;
          c.stroke();
        }
        c.restore();
      } else if (preset === 'dotfield' || preset === 'nothing') {
        c.fillStyle = '#070709';
        c.fillRect(0, 0, w, h);

        const step = Math.max(22, Math.round(w / 58));
        const cx = w * (0.5 + Math.sin(t * 0.35) * 0.18);
        const cy = h * (0.5 + Math.cos(t * 0.28) * 0.14);

        for (let y = step / 2; y < h; y += step) {
          for (let x = step / 2; x < w; x += step) {
            const dist = Math.hypot(x - cx, y - cy) / Math.hypot(w, h);
            const wave = Math.sin(dist * 18 - t * 2.2) * 0.5 + 0.5;
            const radius = 1.1 + wave * (2.2 + audioBoost * 6);
            if (wave > 0.92) {
              c.fillStyle = `rgba(255, 46, 46, ${(0.35 + wave * 0.5).toFixed(2)})`;
            } else {
              c.fillStyle = `rgba(255, 255, 255, ${(0.06 + wave * 0.22).toFixed(2)})`;
            }
            c.beginPath();
            c.arc(x, y, radius, 0, Math.PI * 2);
            c.fill();
          }
        }
      } else if (preset === 'solaire') {
        const bg = c.createLinearGradient(0, 0, w, h);
        bg.addColorStop(0, '#f7f4ed');
        bg.addColorStop(0.55, '#ede7db');
        bg.addColorStop(1, '#e2dacb');
        c.fillStyle = bg;
        c.fillRect(0, 0, w, h);

        const sunX = w * (0.72 + Math.sin(t * 0.18) * 0.05);
        const sunY = h * (0.28 + Math.cos(t * 0.15) * 0.04);
        const rg = c.createRadialGradient(sunX, sunY, 10, sunX, sunY, Math.max(w, h) * 0.52);
        rg.addColorStop(0, 'rgba(245, 158, 11, 0.26)');
        rg.addColorStop(0.5, 'rgba(217, 119, 6, 0.08)');
        rg.addColorStop(1, 'transparent');
        c.fillStyle = rg;
        c.fillRect(0, 0, w, h);
      } else if (preset === 'kinetic') {
        c.fillStyle = '#030407';
        c.fillRect(0, 0, w, h);

        for (let i = 0; i < 5; i++) {
          c.beginPath();
          for (let x = 0; x <= w; x += Math.max(10, w / 90)) {
            const nx = x / w;
            const y =
              h * 0.5 +
              Math.sin(nx * Math.PI * (2 + i * 0.4) + t * (0.8 + i * 0.15)) *
                h *
                (0.11 + audioBoost * 0.35) *
                Math.sin(nx * Math.PI);
            if (x === 0) c.moveTo(x, y);
            else c.lineTo(x, y);
          }
          c.strokeStyle = i % 2 === 0 ? 'rgba(0, 245, 212, 0.32)' : 'rgba(155, 93, 229, 0.28)';
          c.lineWidth = 2.2;
          c.stroke();
        }
      } else {
        // nebula
        c.fillStyle = '#04060e';
        c.fillRect(0, 0, w, h);
        const rg = c.createRadialGradient(w * 0.5, h * 0.45, 20, w * 0.5, h * 0.45, w * 0.55);
        rg.addColorStop(0, 'rgba(129, 140, 248, 0.25)');
        rg.addColorStop(0.5, 'rgba(14, 165, 233, 0.12)');
        rg.addColorStop(1, 'transparent');
        c.fillStyle = rg;
        c.fillRect(0, 0, w, h);
      }
    }

    function loop(now) {
      const opts = getOptions() || {};
      if (opts.enabled !== false) {
        drawFrame(now);
      } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
      rafId = requestAnimationFrame(loop);
    }

    return {
      start() {
        if (!rafId) rafId = requestAnimationFrame(loop);
      },
      stop() {
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      },
      exportHighResDataUrl(presetName, width = 2560, height = 1440) {
        const off = document.createElement('canvas');
        off.width = width;
        off.height = height;
        const offCtx = off.getContext('2d');
        const saved = getOptions() || {};
        const temp = createWallpaperAnimator(off, () => ({
          ...saved,
          preset: presetName || saved.preset,
          enabled: true
        }));
        temp.drawInternal(startTs + 3800, width, height, offCtx);
        return off.toDataURL('image/png');
      },
      drawInternal: drawFrame
    };
  }

  // ==================== Safe Markdown Formatter for AI Replies ====================
  function formatInlineMarkdown(escapedLine) {
    const codeTokens = [];
    let s = escapedLine.replace(/`([^`\n]+)`/g, (_, code) => {
      const idx = codeTokens.length;
      codeTokens.push(`<code class="md-code">${code}</code>`);
      return `\u0000CODE${idx}\u0000`;
    });
    s = s.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/__([^_\n]+)__/g, '<strong>$1</strong>');
    s = s.replace(/(^|[\s(])\*([^*\n]+)\*(?=[\s).,!?:;]|$)/g, '$1<em>$2</em>');
    s = s.replace(/\u0000CODE(\d+)\u0000/g, (_, idx) => codeTokens[Number(idx)] || '');
    return s;
  }

  function formatMarkdown(rawText) {
    const escaped = String(rawText ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

    const lines = escaped.split(/\r?\n/);
    const out = [];
    let inCodeBlock = false;
    let codeLines = [];

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (line.trim().startsWith('```')) {
        if (inCodeBlock) {
          out.push(`<pre class="md-pre"><code>${codeLines.join('\n')}</code></pre>`);
          codeLines = [];
          inCodeBlock = false;
        } else {
          inCodeBlock = true;
        }
        continue;
      }
      if (inCodeBlock) {
        codeLines.push(line);
        continue;
      }
      if (!line.trim()) {
        if (out.length > 0 && out[out.length - 1] !== '<div class="md-gap"></div>') {
          out.push('<div class="md-gap"></div>');
        }
        continue;
      }
      const headingMatch = line.match(/^\s*#{1,3}\s+(.+)$/);
      if (headingMatch) {
        out.push(`<div class="md-heading">${formatInlineMarkdown(headingMatch[1])}</div>`);
        continue;
      }
      const bulletMatch = line.match(/^\s*[*-]\s+(.+)$/);
      if (bulletMatch) {
        out.push(`<div class="md-li"><span class="md-bullet"></span><span>${formatInlineMarkdown(bulletMatch[1])}</span></div>`);
        continue;
      }
      const numMatch = line.match(/^\s*(\d+[.)])\s+(.+)$/);
      if (numMatch) {
        out.push(`<div class="md-li"><span class="md-num">${numMatch[1]}</span><span>${formatInlineMarkdown(numMatch[2])}</span></div>`);
        continue;
      }
      out.push(`<div class="md-p">${formatInlineMarkdown(line)}</div>`);
    }

    if (inCodeBlock && codeLines.length > 0) {
      out.push(`<pre class="md-pre"><code>${codeLines.join('\n')}</code></pre>`);
    }
    return out.join('');
  }

  return {
    icon,
    sfx,
    applyThemeVars,
    initSpecularTracking,
    syncRangeFill,
    syncAllRanges,
    formatMarkdown,
    detectGlyphKind,
    renderStyledIconDataUrl,
    createWallpaperAnimator
  };
})();
