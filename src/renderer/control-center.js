// Aura Studio 2.0 — Flagship Spatial Control Center

(function () {
  window.AuraUI.initSpecularTracking();

  let state = null;
  let audioPeak = 0;
  let toastTimer = null;

  // Inject bespoke crisp SVG icons everywhere (Zero emojis)
  document.getElementById('brandJewel').innerHTML = window.AuraUI.icon('orb', 17);
  document.getElementById('topPerfBtn').innerHTML = `${window.AuraUI.icon('gauge', 14)} <span>מעבדת ביצועים</span>`;
  document.getElementById('topAiBtn').innerHTML = `${window.AuraUI.icon('sparkle', 14)} <span>Aura AI</span>`;
  document.getElementById('topCmdBtn').innerHTML = `${window.AuraUI.icon('search', 14)} <span>Alt+Space</span>`;
  document.getElementById('topResetBtn').innerHTML = `${window.AuraUI.icon('reset', 14)} <span>איפוס ל-Windows רגיל</span>`;
  document.getElementById('winMin').innerHTML = window.AuraUI.icon('minimize', 14);
  document.getElementById('winMax').innerHTML = window.AuraUI.icon('maximize', 13);
  document.getElementById('winClose').innerHTML = window.AuraUI.icon('close', 14);

  document.getElementById('navWorlds').innerHTML = `${window.AuraUI.icon('worlds', 18)} <span>עולמות עיצוב</span>`;
  document.getElementById('navAi').innerHTML = `${window.AuraUI.icon('sparkle', 18)} <span>Aura AI וסידור חכם</span>`;
  document.getElementById('navShell').innerHTML = `${window.AuraUI.icon('capsule', 18)} <span>קפסולה ודוק מרחבי</span>`;
  document.getElementById('navStacks').innerHTML = `${window.AuraUI.icon('stacks', 18)} <span>Stacks ואייקונים</span>`;
  document.getElementById('navObjects').innerHTML = `${window.AuraUI.icon('widgets', 18)} <span>אובייקטים חיים</span>`;
  document.getElementById('navShaders').innerHTML = `${window.AuraUI.icon('wallpaper', 18)} <span>טפטים ופקודות</span>`;

  document.getElementById('quitFullBtn').innerHTML = `${window.AuraUI.icon('power', 14)} <span>סגירה מלאה</span>`;
  document.getElementById('customPanelTitle').innerHTML = `${window.AuraUI.icon('orb', 17)} <span>כיול חומרי ותאורה אישי</span>`;
  document.getElementById('capsuleTitle').innerHTML = `${window.AuraUI.icon('capsule', 18)} <span>הקפסולה הדינמית בראש המסך (Aura Capsule)</span>`;
  document.getElementById('dockTitle').innerHTML = `${window.AuraUI.icon('dock', 18)} <span>הדוק המרחבי החי (Spatial Dock)</span>`;
  document.getElementById('studioAiConsoleTitle').innerHTML = `${window.AuraUI.icon('sparkle', 18)} <span>פקודת עיצוב, משימות וסידור חופשית ל-AI</span>`;
  document.getElementById('studioApiKeysTitle').innerHTML = `${window.AuraUI.icon('key', 18)} <span>מנוע AI, ספקי ענן והזנת מפתח API אישי</span>`;
  document.getElementById('studioScenesTitle').innerHTML = `${window.AuraUI.icon('zap', 18)} <span>מצבי מרחב חכמים (Smart Workspace Scenes)</span>`;
  document.getElementById('studioLayoutsTitle').innerHTML = `${window.AuraUI.icon('layout', 18)} <span>תבניות אדריכלות מרחביות בלחיצה אחת</span>`;
  document.getElementById('studioOpenAiFloatBtn').innerHTML = `${window.AuraUI.icon('sparkle', 15)} <span>פתח חלון AI צף (Alt+A)</span>`;
  document.getElementById('studioAiUndoBtn').innerHTML = `${window.AuraUI.icon('undo', 14)} <span>בטל שינוי אחרון</span>`;

  function notify(msg) {
    const el = document.getElementById('toastPill');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2500);
  }

  function escapeHtml(s) {
    return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  // Navigation
  function navigate(tab) {
    window.AuraUI.sfx.tap();
    document.querySelectorAll('.rail-item').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
    document.querySelectorAll('.view-pane').forEach((p) => p.classList.toggle('active', p.id === 'pane-' + tab));
  }
  document.querySelectorAll('.rail-item').forEach((b) => {
    b.addEventListener('click', () => navigate(b.dataset.tab));
  });

  // Chrome actions
  document.querySelectorAll('[data-win]').forEach((b) => {
    b.addEventListener('click', () => window.aura.windowControl(b.dataset.win));
  });
  document.getElementById('quitFullBtn').onclick = () => window.aura.windowControl('quit-app');
  document.getElementById('topPerfBtn').onclick = () => {
    window.AuraUI.sfx.tap();
    window.aura.openOptimizerWindow();
  };
  document.getElementById('topAiBtn').onclick = () => {
    window.AuraUI.sfx.tap();
    window.aura.openAiWindow();
  };
  document.getElementById('studioOpenAiFloatBtn').onclick = () => {
    window.AuraUI.sfx.tap();
    window.aura.openAiWindow();
    notify('חלון Aura AI הצף נפתח על שולחן העבודה');
  };
  document.getElementById('studioAiUndoBtn').onclick = async () => {
    window.AuraUI.sfx.tap();
    const r = await window.aura.undoAiAction();
    if (r && r.ok) notify('הסידור הקודם שוחזר בהצלחה');
  };
  document.getElementById('topCmdBtn').onclick = () => window.aura.toggleLauncher();
  document.getElementById('launchPaletteBtn').onclick = () => window.aura.toggleLauncher();
  document.getElementById('topResetBtn').onclick = async () => {
    window.AuraUI.sfx.world();
    const res = await window.aura.resetAllToWindowsDefault();
    if (res && res.mode === 'aura_restored') {
      notify('חוויית Aura OS המלאה הופעלה מחדש על שולחן העבודה');
    } else {
      notify('המחשב הוחזר ל-Windows רגיל — לחץ שוב על הכפתור להפעלת Aura OS');
    }
  };

  // Live Interactive Stage Preview Animator
  const stageCanvas = document.getElementById('stagePreviewCanvas');
  const stageAnim = window.AuraUI.createWallpaperAnimator(stageCanvas, () => ({
    enabled: true,
    preset: state?.config?.wallpaper?.preset || 'aether',
    speed: state?.config?.wallpaper?.speed ?? 1.0,
    audioPeak
  }));
  stageAnim.start();

  function updateStageClock() {
    const now = new Date();
    const t = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    document.getElementById('previewTimeMini').textContent = t;
    document.getElementById('previewClockHero').textContent = t;
  }
  setInterval(updateStageClock, 5000);
  updateStageClock();

  // ==================== 1. Render Worlds ====================
  function renderWorlds() {
    if (!state) return;
    const grid = document.getElementById('worldsGrid');
    grid.innerHTML = '';

    Object.values(state.themes).forEach((t) => {
      const sel = state.config.themeId === t.id;
      const card = document.createElement('div');
      card.className = 'world-card aura-surface' + (sel ? ' selected' : '');
      card.innerHTML = `
        <div class="world-swatch" style="background:${t.previewBg};">
          <span class="tag-chip" style="background:rgba(0,0,0,0.55);color:#fff;border-color:rgba(255,255,255,0.22);">
            ${escapeHtml(t.tag)}
          </span>
          <div class="swatch-dots">
            <span style="background:${t.accent};"></span>
            <span style="background:${t.accent2};"></span>
          </div>
        </div>
        <div>
          <div class="world-meta-top">
            <span class="world-title">${escapeHtml(t.hebrewName || t.name)}</span>
            <span class="world-en">${escapeHtml(t.name)}</span>
          </div>
          <div class="world-desc" style="margin-top:4px;">${escapeHtml(t.subtitle)}</div>
        </div>
      `;
      card.addEventListener('click', async () => {
        window.AuraUI.sfx.world();
        await window.aura.applyTheme(t.id);
        notify(`עולם העיצוב "${t.hebrewName || t.name}" הופעל`);
      });
      grid.appendChild(card);
    });
  }

  function pushCustom() {
    window.aura.updateConfig({
      customOverrides: {
        enabled: true,
        accent: document.getElementById('cAccent1').value,
        accent2: document.getElementById('cAccent2').value,
        radiusPx: Number(document.getElementById('cRadius').value),
        glowStrength: Number(document.getElementById('cGlow').value) / 100
      }
    });
  }
  document.getElementById('customToggle').onchange = (e) =>
    window.aura.updateConfig({ customOverrides: { enabled: e.target.checked } });
  ['cAccent1', 'cAccent2', 'cRadius', 'cGlow'].forEach((id) => {
    document.getElementById(id).addEventListener('input', pushCustom);
  });
  document.getElementById('soundFxToggle').onchange = (e) =>
    window.aura.updateConfig({ soundEffects: e.target.checked });

  // ==================== 2. Shell (Capsule, Dock, Taskbar) ====================
  document.getElementById('capsuleToggle').onchange = (e) =>
    window.aura.updateConfig({ capsule: { enabled: e.target.checked } });

  document.getElementById('dockToggle').onchange = (e) =>
    window.aura.updateConfig({ dock: { enabled: e.target.checked } });

  document.getElementById('dockOpenWinsToggle').onchange = (e) =>
    window.aura.updateConfig({ dock: { showOpenWindows: e.target.checked } });

  let dockRangeTimer = null;
  document.getElementById('dockSizeRange').oninput = (e) => {
    const val = Number(e.target.value);
    clearTimeout(dockRangeTimer);
    dockRangeTimer = setTimeout(() => {
      window.aura.updateConfig({ dock: { iconSize: val } });
    }, 45);
  };

  document.getElementById('dockMagRange').oninput = (e) => {
    const val = Number(e.target.value) / 100;
    clearTimeout(dockRangeTimer);
    dockRangeTimer = setTimeout(() => {
      window.aura.updateConfig({ dock: { magnification: val } });
    }, 45);
  };

  document.getElementById('dockDodgeToggle').onchange = (e) =>
    window.aura.updateConfig({ dock: { autoDodgeMaximized: e.target.checked } });

  document.getElementById('dockThemedToggle').onchange = (e) =>
    window.aura.updateConfig({ dock: { useThemedIcons: e.target.checked } });

  function renderDockPins() {
    if (!state) return;
    const wrap = document.getElementById('pinsWrap');
    wrap.innerHTML = '';
    const pins = state.config.dock.pinnedApps || [];
    const styleId = state.config.desktop.activeIconPackStyle || 'aether';

    pins.forEach((p, idx) => {
      if (p.builtinId === 'aura-control' || p.builtinId === 'aura-search') return;
      const chip = document.createElement('div');
      chip.className = 'pin-pill';
      const ico = p.iconDataUrl || window.AuraUI.renderStyledIconDataUrl(p, styleId, 64);
      chip.innerHTML = `
        <img src="${ico}" alt="" />
        <span>${escapeHtml(p.name)}</span>
        <button class="pin-del" title="הסר">×</button>
      `;
      chip.querySelector('.pin-del').onclick = () => {
        const next = pins.filter((_, i) => i !== idx);
        window.aura.updateConfig({ dock: { pinnedApps: next } });
      };
      wrap.appendChild(chip);
    });

    const sel = document.getElementById('pinAppSelect');
    const prev = sel.value;
    sel.innerHTML = '';
    (state.apps || []).slice(0, 80).forEach((a, i) => {
      const opt = document.createElement('option');
      opt.value = String(i);
      opt.textContent = a.name;
      sel.appendChild(opt);
    });
    if (prev) sel.value = prev;
  }

  document.getElementById('pinAddBtn').onclick = () => {
    if (!state) return;
    const sel = document.getElementById('pinAppSelect');
    const app = (state.apps || [])[Number(sel.value)];
    if (!app) return;
    window.AuraUI.sfx.tap();
    const next = [
      ...(state.config.dock.pinnedApps || []),
      {
        id: 'pin-' + Date.now(),
        name: app.name,
        launchPath: app.launchPath,
        iconSourcePath: app.iconSourcePath,
        iconDataUrl: app.iconDataUrl || null
      }
    ];
    window.aura.updateConfig({ dock: { pinnedApps: next } });
    notify(`"${app.name}" נוסף לדוק המרחבי`);
  };

  document.querySelectorAll('#tbModeTabs .pill-tab').forEach((b) => {
    b.onclick = () => {
      window.AuraUI.sfx.tap();
      window.aura.updateConfig({ taskbar: { mode: b.dataset.tb } });
      notify('מצב שורת המשימות עודכן');
    };
  });

  // ==================== 3. Stacks & Icon Studio ====================
  document.getElementById('hideWinIconsToggle').onchange = (e) => {
    window.AuraUI.sfx.tap();
    window.aura.updateConfig({ desktop: { nativeIconsVisible: !e.target.checked } });
    notify(e.target.checked ? 'אייקוני Windows הוסתרו למראה מרחבי נקי' : 'אייקוני Windows הוצגו מחדש');
  };

  document.getElementById('stacksEnabledToggle').onchange = (e) =>
    window.aura.updateConfig({ desktop: { portalsEnabled: e.target.checked } });

  document.getElementById('stacksThemedToggle').onchange = (e) =>
    window.aura.updateConfig({ desktop: { portalUseThemedIcons: e.target.checked } });

  document.querySelectorAll('#iconStyleTabs .pill-tab').forEach((b) => {
    b.onclick = () => {
      window.AuraUI.sfx.tap();
      window.aura.updateConfig({ desktop: { activeIconPackStyle: b.dataset.istyle } });
    };
  });

  function renderIconGallery() {
    if (!state) return;
    const gal = document.getElementById('iconGallery');
    gal.innerHTML = '';
    const styleId = state.config.desktop.activeIconPackStyle || 'aether';

    let items = (state.desktopItems || []).filter((d) => d.kind === 'shortcut' || d.kind === 'folder' || d.kind === 'url');
    if (items.length === 0) {
      items = [
        { name: 'Browser', glyph: 'globe' },
        { name: 'Projects', kind: 'folder' },
        { name: 'Games', glyph: 'gamepad' },
        { name: 'Studio Code', glyph: 'code' },
        { name: 'Music', glyph: 'music' },
        { name: 'Terminal', glyph: 'terminal' }
      ];
    }

    items.slice(0, 16).forEach((it) => {
      const tile = document.createElement('div');
      tile.className = 'icon-tile';
      const url = window.AuraUI.renderStyledIconDataUrl(it, styleId, 160);
      tile.innerHTML = `
        <img src="${url}" alt="" />
        <span>${escapeHtml(it.name)}</span>
      `;
      gal.appendChild(tile);
    });
  }

  document.getElementById('applyIcoBtn').onclick = async () => {
    if (!state) return;
    const styleId = state.config.desktop.activeIconPackStyle || 'aether';
    const writable = (state.desktopItems || []).filter(
      (d) => d.writable && (d.kind === 'shortcut' || d.kind === 'folder')
    );
    if (!writable.length) {
      notify('לא נמצאו קיצורי דרך או תיקיות אישיות לעדכון על הדסקטופ');
      return;
    }
    notify('מייצר קובצי .ICO ומעדכן את הדסקטופ...');
    const batch = writable.map((it, i) => ({
      path: it.path,
      iconId: `${styleId}-${i}-${Date.now()}`,
      pngBase64: window.AuraUI.renderStyledIconDataUrl(it, styleId, 256)
    }));
    try {
      const r = await window.aura.applyDesktopIconPack(batch);
      notify(`עודכנו ${r.updatedCount || 0} אייקונים בדסקטופ`);
    } catch (err) {
      notify('שגיאה: ' + err.message);
    }
  };

  document.getElementById('restoreIcoBtn').onclick = async () => {
    try {
      const r = await window.aura.restoreDesktopIcons();
      notify(`שוחזרו ${r.restoredCount || 0} אייקונים מקוריים`);
    } catch (err) {
      notify('שגיאה: ' + err.message);
    }
  };

  // ==================== 4. Sculptural Objects ====================
  document.getElementById('objMasterToggle').onchange = (e) =>
    window.aura.updateConfig({ widgets: { enabled: e.target.checked } });
  document.getElementById('objClockToggle').onchange = (e) =>
    window.aura.updateConfig({ widgets: { clock: { enabled: e.target.checked } } });
  document.getElementById('objTelToggle').onchange = (e) =>
    window.aura.updateConfig({ widgets: { telemetry: { enabled: e.target.checked } } });
  document.getElementById('objMediaToggle').onchange = (e) =>
    window.aura.updateConfig({ widgets: { media: { enabled: e.target.checked } } });
  document.getElementById('objFocusToggle').onchange = (e) =>
    window.aura.updateConfig({ widgets: { focus: { enabled: e.target.checked } } });
  document.getElementById('objTasksToggle').onchange = (e) =>
    window.aura.updateConfig({ widgets: { tasks: { enabled: e.target.checked } } });
  document.getElementById('objQuickhubToggle').onchange = (e) =>
    window.aura.updateConfig({ widgets: { quickhub: { enabled: e.target.checked } } });
  document.getElementById('screenDimmerRange').oninput = (e) => {
    const val = Number(e.target.value);
    document.getElementById('dimmerPctLabel').textContent = `${val}%`;
    window.aura.updateConfig({ screenFilter: { dimmer: val } });
  };

  let nameTimer = null;
  document.getElementById('userNameField').addEventListener('input', (e) => {
    clearTimeout(nameTimer);
    const v = e.target.value.trim();
    nameTimer = setTimeout(() => {
      window.aura.updateConfig({ widgets: { clock: { greetingName: v } } });
    }, 380);
  });

  document.getElementById('cityField').onchange = (e) => {
    const [city, lat, lon] = e.target.value.split('|');
    window.aura.updateConfig({
      weather: { city, lat: parseFloat(lat), lon: parseFloat(lon) }
    });
    notify(`מזג האוויר עודכן ל${city}`);
  };

  document.getElementById('arrangeObjectsBtn').onclick = async () => {
    window.AuraUI.sfx.world();
    await window.aura.applyLayoutPreset('studio_symmetric');
    notify('כל האובייקטים וה-Stacks סודרו בסימטריה אדריכלית');
  };

  // ==================== Aura AI Spatial Director Studio Controls ====================
  const SCHEMATIC_BLOCKS = {
    studio_symmetric: [
      { l: '6%', t: '14%', w: '19%', h: '30%', accent: false },
      { l: '6%', t: '48%', w: '15%', h: '9%', accent: false },
      { l: '6%', t: '61%', w: '19%', h: '21%', accent: false },
      { l: '53%', t: '14%', w: '18%', h: '24%', accent: true },
      { l: '53%', t: '42%', w: '18%', h: '22%', accent: false },
      { l: '74%', t: '14%', w: '20%', h: '20%', accent: true },
      { l: '74%', t: '38%', w: '20%', h: '20%', accent: false },
      { l: '74%', t: '62%', w: '20%', h: '22%', accent: true }
    ],
    minimal_zen: [
      { l: '6%', t: '15%', w: '15%', h: '10%', accent: false },
      { l: '6%', t: '30%', w: '15%', h: '10%', accent: false },
      { l: '74%', t: '15%', w: '20%', h: '22%', accent: true },
      { l: '74%', t: '60%', w: '20%', h: '24%', accent: true }
    ],
    right_monolith: [
      { l: '55%', t: '15%', w: '15%', h: '10%', accent: false },
      { l: '55%', t: '30%', w: '15%', h: '10%', accent: false },
      { l: '74%', t: '14%', w: '20%', h: '20%', accent: true },
      { l: '74%', t: '38%', w: '20%', h: '20%', accent: false },
      { l: '74%', t: '62%', w: '20%', h: '22%', accent: true }
    ],
    focus_creator: [
      { l: '6%', t: '14%', w: '20%', h: '36%', accent: false },
      { l: '6%', t: '55%', w: '15%', h: '10%', accent: false },
      { l: '74%', t: '14%', w: '20%', h: '20%', accent: true },
      { l: '74%', t: '38%', w: '20%', h: '21%', accent: true },
      { l: '74%', t: '63%', w: '20%', h: '21%', accent: false }
    ],
    cyber_cockpit: [
      { l: '6%', t: '14%', w: '20%', h: '34%', accent: true },
      { l: '6%', t: '52%', w: '20%', h: '32%', accent: false },
      { l: '74%', t: '14%', w: '20%', h: '20%', accent: true },
      { l: '74%', t: '38%', w: '20%', h: '20%', accent: true },
      { l: '74%', t: '62%', w: '20%', h: '22%', accent: true }
    ],
    top_horizon: [
      { l: '6%', t: '15%', w: '15%', h: '11%', accent: false },
      { l: '6%', t: '30%', w: '15%', h: '11%', accent: false },
      { l: '51%', t: '15%', w: '20%', h: '21%', accent: false },
      { l: '74%', t: '15%', w: '20%', h: '21%', accent: true },
      { l: '74%', t: '40%', w: '20%', h: '22%', accent: true }
    ]
  };

  function renderAiLayouts() {
    if (!state) return;
    const grid = document.getElementById('aiLayoutsGrid');
    if (!grid) return;
    grid.innerHTML = '';

    const presets = state.layoutPresets || [];
    const activeId = state.config?.activeLayoutPreset || 'studio_symmetric';

    presets.forEach((p) => {
      const card = document.createElement('div');
      card.className = 'layout-card aura-surface' + (activeId === p.id ? ' selected' : '');
      const blocks = (SCHEMATIC_BLOCKS[p.id] || SCHEMATIC_BLOCKS.studio_symmetric)
        .map(
          (b) =>
            `<span class="schem-block${b.accent ? ' accent' : ''}" style="left:${b.l};top:${b.t};width:${b.w};height:${b.h};"></span>`
        )
        .join('');

      card.innerHTML = `
        <div class="layout-schematic">
          <span class="schem-block accent" style="left:41%;top:4%;width:18%;height:6%;border-radius:99px;"></span>
          ${blocks}
          <span class="schem-block" style="left:33%;bottom:5%;width:34%;height:7%;border-radius:99px;"></span>
        </div>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
          <span class="layout-card-title">${escapeHtml(p.name)}</span>
          <span class="tag-chip" style="font-size:9.5px;padding:2px 8px;">${escapeHtml(p.tag)}</span>
        </div>
        <div class="layout-card-desc">${escapeHtml(p.desc)}</div>
      `;

      card.addEventListener('click', async () => {
        window.AuraUI.sfx.world();
        await window.aura.applyLayoutPreset(p.id);
        notify(`הופעלה פריסת AI: "${p.name}"`);
      });

      grid.appendChild(card);
    });
  }

  // ==================== Studio API Key Manager & Smart Scenes ====================
  const STUDIO_PROV_META = {
    pollinations: { label: 'FREE CLOUD • ACTIVE', url: '', keyField: '', hasProp: '', modelHint: '' },
    gemini: { label: 'GOOGLE GEMINI • API', url: 'https://aistudio.google.com/apikey', keyField: 'geminiKey', hasProp: 'hasGeminiKey', modelHint: 'Model ID (e.g. gemini-2.5-flash)' },
    openai: { label: 'OPENAI • API', url: 'https://platform.openai.com/api-keys', keyField: 'openaiKey', hasProp: 'hasOpenaiKey', modelHint: 'Model ID (default: gpt-4o-mini or gpt-4o)' },
    anthropic: { label: 'ANTHROPIC CLAUDE • API', url: 'https://console.anthropic.com/settings/keys', keyField: 'anthropicKey', hasProp: 'hasAnthropicKey', modelHint: 'Model ID (claude-3-7-sonnet-latest)' },
    groq: { label: 'GROQ CLOUD • API', url: 'https://console.groq.com/keys', keyField: 'groqKey', hasProp: 'hasGroqKey', modelHint: 'Model ID (llama-3.3-70b-versatile)' },
    openrouter: { label: 'OPENROUTER / CUSTOM • API', url: 'https://openrouter.ai/keys', keyField: 'openrouterKey', hasProp: 'hasOpenrouterKey', modelHint: 'Model ID (e.g. openai/gpt-4o or :free)' }
  };

  let studioAiSettings = { provider: 'pollinations', customModel: '', customBaseUrl: '', maskedKeys: {} };

  function syncStudioApiPanel(s) {
    if (s) studioAiSettings = { ...studioAiSettings, ...s };
    const prov = studioAiSettings.provider || 'pollinations';
    const meta = STUDIO_PROV_META[prov] || STUDIO_PROV_META.pollinations;
    const hasKey = meta.hasProp ? !!studioAiSettings[meta.hasProp] : false;
    const masked = (studioAiSettings.maskedKeys && studioAiSettings.maskedKeys[prov]) || '';

    document.getElementById('studioActiveProviderChip').textContent =
      prov === 'pollinations'
        ? 'FREE CLOUD • ACTIVE'
        : hasKey
          ? `${meta.label} • CONNECTED`
          : `${meta.label} • KEY NEEDED`;

    document.querySelectorAll('#studioProviderTabs .pill-tab').forEach((b) => {
      b.classList.toggle('active', b.dataset.sprov === prov);
    });

    const freeNotice = document.getElementById('studioFreeCloudNotice');
    const editor = document.getElementById('studioKeyEditor');
    if (prov === 'pollinations') {
      freeNotice.style.display = 'block';
      editor.style.display = 'none';
    } else {
      freeNotice.style.display = 'none';
      editor.style.display = 'flex';
      document.getElementById('studioKeyStatusLabel').textContent = hasKey
        ? `מפתח שמור ומחובר (${masked}) — הדבק חדש אם תרצה להחליף:`
        : `הזן מפתח API עבור ${prov.toUpperCase()}:`;
      const keyInp = document.getElementById('studioApiKeyInput');
      keyInp.placeholder = hasKey ? `${masked} (Saved on device)` : 'Paste API Key (sk-... / AIza... / gsk_...)';
      const mdlInp = document.getElementById('studioCustomModelInput');
      mdlInp.placeholder = meta.modelHint || 'Model ID (optional)';
      if (document.activeElement !== mdlInp) mdlInp.value = studioAiSettings.customModel || '';
      const urlInp = document.getElementById('studioCustomUrlInput');
      if (document.activeElement !== urlInp) urlInp.value = studioAiSettings.customBaseUrl || '';
      urlInp.style.display = prov === 'openrouter' || prov === 'openai' ? 'block' : 'none';
    }
  }

  document.querySelectorAll('#studioProviderTabs .pill-tab').forEach((btn) => {
    btn.addEventListener('click', async () => {
      window.AuraUI.sfx.tap();
      const prov = btn.dataset.sprov;
      document.getElementById('studioKeyTestStatus').textContent = '';
      const res = await window.aura.saveAiSettings({ provider: prov });
      syncStudioApiPanel(res);
      if (prov === 'pollinations') notify('הופעל Aura Free Cloud (חינם ללא מפתח)');
    });
  });

  document.getElementById('studioGetKeyLinkBtn').addEventListener('click', () => {
    const url = STUDIO_PROV_META[studioAiSettings.provider]?.url;
    if (url) window.aura.openExternalUrl(url);
  });

  document.getElementById('studioToggleKeyEyeBtn').addEventListener('click', () => {
    const inp = document.getElementById('studioApiKeyInput');
    const isPw = inp.type === 'password';
    inp.type = isPw ? 'text' : 'password';
    document.getElementById('studioToggleKeyEyeBtn').textContent = isPw ? 'Hide' : 'Show';
  });

  document.getElementById('studioClearKeyBtn').addEventListener('click', async () => {
    const meta = STUDIO_PROV_META[studioAiSettings.provider];
    if (!meta || !meta.keyField) return;
    window.AuraUI.sfx.tap();
    const res = await window.aura.saveAiSettings({ [meta.keyField]: '' });
    document.getElementById('studioApiKeyInput').value = '';
    document.getElementById('studioKeyTestStatus').style.color = '#94a3b8';
    document.getElementById('studioKeyTestStatus').textContent = 'המפתח נמחק מהמכשיר.';
    syncStudioApiPanel(res);
    notify('מפתח ה-API נמחק');
  });

  document.getElementById('studioSaveTestKeyBtn').addEventListener('click', async () => {
    const meta = STUDIO_PROV_META[studioAiSettings.provider];
    if (!meta) return;
    window.AuraUI.sfx.tap();
    const rawKey = document.getElementById('studioApiKeyInput').value.trim();
    const customModel = document.getElementById('studioCustomModelInput').value.trim();
    const customBaseUrl = document.getElementById('studioCustomUrlInput').value.trim();

    const patch = { provider: studioAiSettings.provider, customModel, customBaseUrl };
    if (rawKey && meta.keyField) patch[meta.keyField] = rawKey;

    const btn = document.getElementById('studioSaveTestKeyBtn');
    const statusEl = document.getElementById('studioKeyTestStatus');
    btn.textContent = 'בודק חיבור...';
    statusEl.style.color = 'var(--text-muted)';
    statusEl.textContent = 'שומר הגדרות ומבצע בדיקת חיבור מול שרת ה-AI...';

    const testRes = await window.aura.testAiConnection(patch);
    btn.textContent = 'שמור ובדוק מפתח';
    document.getElementById('studioApiKeyInput').value = '';
    if (testRes && testRes.settings) syncStudioApiPanel(testRes.settings);

    if (testRes && testRes.ok) {
      window.AuraUI.sfx.world();
      statusEl.style.color = '#4ade80';
      statusEl.textContent = `החיבור הצליח! מודל פעיל: ${testRes.modelLabel}`;
      notify(`מפתח ה-API נשמר ואומת (${testRes.modelLabel})`);
    } else {
      statusEl.style.color = '#f87171';
      statusEl.textContent = testRes?.error || 'המפתח נשמר אך בדיקת החיבור נכשלה — ודא שהמפתח תקין.';
    }
  });

  function renderWorkspaceScenes() {
    if (!state) return;
    const grid = document.getElementById('studioScenesGrid');
    if (!grid) return;
    grid.innerHTML = '';
    const scenes = state.workspaceScenes || [];
    const activeScene = state.config?.activeScene || 'creator_full';

    scenes.forEach((sc) => {
      const card = document.createElement('div');
      card.className = 'world-card aura-surface' + (activeScene === sc.id ? ' selected' : '');
      card.style.padding = '16px 18px';
      card.innerHTML = `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:8px;">
          <div style="display:flex;align-items:center;gap:10px;">
            <span style="color:var(--accent);display:inline-flex;">${window.AuraUI.icon(sc.icon || 'zap', 20)}</span>
            <span class="world-title">${escapeHtml(sc.name)}</span>
          </div>
          <span class="tag-chip" style="font-size:9.5px;">${escapeHtml(sc.tag)}</span>
        </div>
        <div class="world-desc">${escapeHtml(sc.desc)}</div>
      `;
      card.addEventListener('click', async () => {
        window.AuraUI.sfx.world();
        await window.aura.applyWorkspaceScene(sc.id);
        notify(`הופעל מצב מרחב: "${sc.name}"`);
      });
      grid.appendChild(card);
    });
  }

  let studioAiBusy = false;
  const studioAiInput = document.getElementById('studioAiInput');
  const studioAiRunBtn = document.getElementById('studioAiRunBtn');
  const studioAiResultCard = document.getElementById('studioAiResultCard');
  const studioAiReplyText = document.getElementById('studioAiReplyText');
  const studioAiExecBadges = document.getElementById('studioAiExecBadges');

  async function runStudioAiPrompt(rawPrompt) {
    const prompt = (rawPrompt ?? studioAiInput.value).trim();
    if (!prompt || studioAiBusy) return;
    studioAiBusy = true;
    window.AuraUI.sfx.tap();
    studioAiInput.value = '';
    studioAiRunBtn.textContent = 'מבצע...';
    studioAiResultCard.classList.add('visible');
    studioAiReplyText.textContent = 'Aura AI מנתח ומסדר את שולחן העבודה שלך...';
    studioAiExecBadges.innerHTML = '';

    const reqId = 'studio-ai-' + Date.now();
    const res = await window.aura.sendAiChat({
      reqId,
      messages: [{ role: 'user', content: prompt }]
    });

    studioAiBusy = false;
    studioAiRunBtn.textContent = 'בצע ב-AI';

    if (res && res.ok) {
      window.AuraUI.sfx.world();
      studioAiReplyText.innerHTML = window.AuraUI.formatMarkdown(
        res.text || 'שולחן העבודה עודכן בהצלחה.'
      );
      studioAiExecBadges.innerHTML = '';
      (res.executedActions || []).forEach((lbl) => {
        const b = document.createElement('span');
        b.className = 'ai-exec-badge';
        b.innerHTML = `${window.AuraUI.icon('check', 12)} <span></span>`;
        b.querySelector('span').textContent = lbl;
        studioAiExecBadges.appendChild(b);
      });
      if ((res.executedActions || []).length > 0) {
        notify('Aura AI סידר ועדכן את המסך בזמן אמת');
      }
    } else {
      studioAiReplyText.textContent = res?.error || 'לא ניתן היה להשלים את הבקשה כרגע.';
    }
  }

  studioAiRunBtn.addEventListener('click', () => runStudioAiPrompt());
  studioAiInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      runStudioAiPrompt();
    }
  });
  document.querySelectorAll('#studioAiQuickChips .pill-tab').forEach((chip) => {
    chip.addEventListener('click', () => runStudioAiPrompt(chip.dataset.aiprompt));
  });

  // ==================== 5. Living Shaders ====================
  document.getElementById('liveShaderToggle').onchange = (e) => {
    window.AuraUI.sfx.tap();
    window.aura.updateConfig({ wallpaper: { liveEnabled: e.target.checked } });
    notify(e.target.checked ? 'שיידר חי הופעל על שולחן העבודה' : 'שיידר חי כובה');
  };

  document.querySelectorAll('#shaderTabs .pill-tab').forEach((b) => {
    b.onclick = () => {
      window.AuraUI.sfx.tap();
      window.aura.updateConfig({ wallpaper: { liveEnabled: true, preset: b.dataset.wp } });
      notify('סצנת השיידר החי הופעלה על שולחן העבודה');
    };
  });

  document.getElementById('shaderSpeed').oninput = (e) =>
    window.aura.updateConfig({ wallpaper: { liveEnabled: true, speed: Number(e.target.value) / 100 } });

  document.getElementById('exportWpBtn').onclick = async () => {
    if (!state) return;
    notify('מייצא טפט 2K ומגדיר ב-Windows...');
    const url = stageAnim.exportHighResDataUrl(state.config.wallpaper.preset, 2560, 1440);
    const res = await window.aura.saveStaticWallpaper(url);
    if (res && res.ok) notify('הטפט החדש הוגדר כרקע של Windows');
  };

  document.getElementById('darkWinBtn').onclick = async () => {
    await window.aura.systemAction('set_windows_dark_mode', { dark: true });
    notify('Windows הועבר למצב כהה');
  };
  document.getElementById('lightWinBtn').onclick = async () => {
    await window.aura.systemAction('set_windows_dark_mode', { dark: false });
    notify('Windows הועבר למצב בהיר');
  };

  // ==================== Sync State ====================
  function syncState(st) {
    state = st;
    window.AuraUI.applyThemeVars(st.effectiveTheme, st.config);
    renderWorlds();
    renderWorkspaceScenes();
    renderAiLayouts();
    renderDockPins();
    renderIconGallery();
    if (st.aiSettings) syncStudioApiPanel(st.aiSettings);

    const undoEl = document.getElementById('studioAiUndoBtn');
    if (undoEl) undoEl.style.display = st.canUndoAi ? 'inline-flex' : 'none';

    const resetBtn = document.getElementById('topResetBtn');
    if (resetBtn) {
      if (st.windowsVanillaMode) {
        resetBtn.className = 'ai-top-cta';
        resetBtn.innerHTML = `${window.AuraUI.icon('orb', 14)} <span>החזר את Aura OS למסך</span>`;
      } else {
        resetBtn.className = 'btn-subtle';
        resetBtn.style.padding = '7px 14px';
        resetBtn.innerHTML = `${window.AuraUI.icon('reset', 14)} <span>איפוס ל-Windows רגיל</span>`;
      }
    }

    const cfg = st.config;
    const eff = st.effectiveTheme;

    document.getElementById('customToggle').checked = !!cfg.customOverrides.enabled;
    document.getElementById('cAccent1').value = eff.accent;
    document.getElementById('cAccent2').value = eff.accent2.startsWith('#') ? eff.accent2 : '#38bdf8';
    document.getElementById('cRadius').value = eff.radiusPx ?? 28;
    document.getElementById('cGlow').value = Math.round((eff.glowStrength ?? 0.55) * 100);
    document.getElementById('soundFxToggle').checked = cfg.soundEffects !== false;

    document.getElementById('capsuleToggle').checked = cfg.capsule?.enabled !== false;
    document.getElementById('dockToggle').checked = !!cfg.dock.enabled;
    document.getElementById('dockOpenWinsToggle').checked = cfg.dock.showOpenWindows !== false;
    document.getElementById('dockSizeRange').value = cfg.dock.iconSize || 50;
    document.getElementById('dockMagRange').value = Math.round((cfg.dock.magnification || 1.38) * 100);
    document.getElementById('dockDodgeToggle').checked = !!cfg.dock.autoDodgeMaximized;
    document.getElementById('dockThemedToggle').checked = !!cfg.dock.useThemedIcons;

    document.querySelectorAll('#tbModeTabs .pill-tab').forEach((b) => {
      b.classList.toggle('active', b.dataset.tb === cfg.taskbar.mode);
    });

    document.getElementById('hideWinIconsToggle').checked = !cfg.desktop.nativeIconsVisible;
    document.getElementById('stacksEnabledToggle').checked = !!cfg.desktop.portalsEnabled;
    document.getElementById('stacksThemedToggle').checked = !!cfg.desktop.portalUseThemedIcons;
    document.querySelectorAll('#iconStyleTabs .pill-tab').forEach((b) => {
      b.classList.toggle('active', b.dataset.istyle === cfg.desktop.activeIconPackStyle);
    });

    document.getElementById('objMasterToggle').checked = !!cfg.widgets.enabled;
    document.getElementById('objClockToggle').checked = !!cfg.widgets.clock.enabled;
    document.getElementById('objTelToggle').checked = !!cfg.widgets.telemetry.enabled;
    document.getElementById('objMediaToggle').checked = !!cfg.widgets.media.enabled;
    document.getElementById('objFocusToggle').checked = !!cfg.widgets.focus.enabled;
    document.getElementById('objTasksToggle').checked = cfg.widgets.tasks?.enabled !== false;
    document.getElementById('objQuickhubToggle').checked = cfg.widgets.quickhub?.enabled !== false;
    const dimVal = cfg.screenFilter?.dimmer || 0;
    document.getElementById('screenDimmerRange').value = dimVal;
    document.getElementById('dimmerPctLabel').textContent = `${dimVal}%`;

    const nameEl = document.getElementById('userNameField');
    if (document.activeElement !== nameEl) nameEl.value = cfg.widgets.clock.greetingName || '';

    const citySel = document.getElementById('cityField');
    if (citySel && cfg.weather?.city) {
      const matchOpt = Array.from(citySel.options).find((o) => o.value.startsWith(cfg.weather.city + '|'));
      if (matchOpt) citySel.value = matchOpt.value;
    }

    document.getElementById('liveShaderToggle').checked = !!cfg.wallpaper.liveEnabled;
    document.querySelectorAll('#shaderTabs .pill-tab').forEach((b) => {
      b.classList.toggle('active', b.dataset.wp === cfg.wallpaper.preset);
    });
    document.getElementById('shaderSpeed').value = Math.round((cfg.wallpaper.speed ?? 1.0) * 100);

    window.AuraUI.syncAllRanges();
    if (st.telemetry) updateRailTelemetry(st.telemetry);
  }

  function updateRailTelemetry(tel) {
    const cpu = Math.round(tel.cpu || 0);
    const ram = Math.round(tel.ramPercent || 0);
    document.getElementById('railCpu').textContent = `${cpu}%`;
    document.getElementById('railCpuBar').style.width = `${Math.max(5, cpu)}%`;
    document.getElementById('railRam').textContent = `${tel.ramUsedGb || 0}/${tel.ramTotalGb || 0}GB`;
    document.getElementById('railRamBar').style.width = `${Math.max(5, ram)}%`;
  }

  window.aura.onNavigateTab((tab) => {
    const map = {
      themes: 'worlds',
      worlds: 'worlds',
      ai: 'ai',
      dock: 'shell',
      icons: 'stacks',
      widgets: 'objects',
      wallpapers: 'shaders'
    };
    navigate(map[tab] || tab);
  });
  window.aura.onAudioPulse((p) => {
    audioPeak = p || 0;
  });
  window.aura.onStateUpdate((st) => syncState(st));
  window.aura.onAiSettingsUpdate((s) => syncStudioApiPanel(s));
  window.aura.onTelemetry((tel) => updateRailTelemetry(tel));

  window.aura.getState().then((st) => syncState(st));
})();
