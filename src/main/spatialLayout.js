// Aura OS 2.0 — AI Spatial Layout Engine, DPI-Aware Geometry Solver & Agentic Action Parser

const { THEMES } = require('../shared/themes');

const LAYOUT_PRESETS = [
  {
    id: 'studio_symmetric',
    name: 'סימטריה אדריכלית',
    tag: 'RECOMMENDED',
    desc: 'יישור אנכי חד בימין ובשמאל, הסתרת אייקוני Windows ומרכז מסך פתוח ונושם.'
  },
  {
    id: 'minimal_zen',
    name: 'זן נקי ומינימליסטי',
    tag: 'ULTRA CLEAN',
    desc: 'רק שעון ו-Sonic Deck עם קפסולות Stacks מכווצות — 82% מהמסך נקי לחלוטין.'
  },
  {
    id: 'right_monolith',
    name: 'מונוליט ימני מאוחד',
    tag: 'RTL FLOW',
    desc: 'כל הווידג׳טים וקפסולות ה-Stacks מרוכזים בימין המסך כדי לפנות את הצד השמאלי לעבודה.'
  },
  {
    id: 'focus_creator',
    name: 'מרחב פוקוס ויצירה',
    tag: 'DEEP WORK',
    desc: 'שעון, טיימר פומודורו ולוח מחשבות לצד בקרת שמע ו-Stack עבודה ראשי.'
  },
  {
    id: 'cyber_cockpit',
    name: 'קוקפיט ביצועים וגיימינג',
    tag: 'TELEMETRY',
    desc: 'ניטור CPU/RAM חי, מיקסר שמע מלא ושני ה-Stacks פתוחים ומיושרים ללא חפיפה.'
  },
  {
    id: 'top_horizon',
    name: 'פסגה פנורמית',
    tag: 'GALLERY',
    desc: 'סידור גלריה בחלק העליון של המסך שמשאיר את מרכז ותחתית הטפט פתוחים.'
  }
];

const WORKSPACE_SCENES = [
  {
    id: 'creator_full',
    name: 'סטודיו מלא',
    tag: 'FULL SUITE',
    icon: 'orb',
    desc: 'כל הכלים הפעילים ביישור אדריכלי: משימות, לוח העתקות חכם, שעון ותחזית, שמע ו-Stacks.'
  },
  {
    id: 'deep_focus',
    name: 'פוקוס עמוק',
    tag: 'DEEP WORK',
    icon: 'listCheck',
    desc: 'טיימר פומודורו, לוח משימות, סינתיסייזר גשם מרגיע והסתרת הסחות דעת לעבודה מרוכזת.'
  },
  {
    id: 'gaming_boost',
    name: 'גיימינג וביצועים',
    tag: '0% OVERHEAD',
    icon: 'gamepad',
    desc: 'עיצוב פלזמה OLED חד, ניטור CPU/RAM חי, מיקסר שמע לאפליקציות וכיבוי שיידרים לחיסכון ב-GPU.'
  },
  {
    id: 'cinema_lounge',
    name: 'קולנוע ולילה',
    tag: 'OLED DIM',
    icon: 'film',
    desc: 'פריסת זן נקייה (82% מסך פנוי), פילטר עמעום לילה חם ושיידר תאורה מגיב למוזיקה.'
  }
];

const OBJ_DIMS = {
  clock: { w: 344, h: 178 },
  telemetry: { w: 344, h: 220 },
  media: { w: 344, h: 252 },
  focus: { w: 332, h: 214 },
  tasks: { w: 316, h: 252 },
  quickhub: { w: 316, h: 248 },
  stackExpanded: { w: 332, h: 304 },
  stackCollapsed: { w: 262, h: 54 }
};

function roundCoord(px, total) {
  return Math.round(Math.max(0.008, Math.min(0.96, px / total)) * 1000) / 1000;
}

function distributeColumn(heights, topY, bottomY, idealGap = 16) {
  if (!heights.length) return [];
  const totalH = heights.reduce((a, b) => a + b, 0);
  const avail = Math.max(totalH, bottomY - topY);
  const gap =
    heights.length > 1
      ? Math.max(10, Math.min(idealGap, Math.floor((avail - totalH) / (heights.length - 1))))
      : 0;
  const ys = [];
  let cur = topY;
  for (let i = 0; i < heights.length; i++) {
    ys.push(cur);
    cur += heights[i] + gap;
  }
  return ys;
}

function getSafeMetrics(config, bounds) {
  const sw = Math.max(1024, bounds?.width || 1920);
  const sh = Math.max(700, bounds?.height || 1080);
  const marginX = Math.round(Math.max(22, Math.min(42, sw * 0.018)));
  const topY = config?.capsule?.enabled === false ? 26 : 64;
  const dockPad = config?.dock?.enabled === false ? 48 : config?.taskbar?.mode === 'dock_only' ? 110 : 150;
  const bottomY = sh - dockPad;
  return { sw, sh, marginX, topY, bottomY };
}

function ensureDefaultPortals(existingPortals) {
  const list = Array.isArray(existingPortals) && existingPortals.length > 0 ? existingPortals : [];
  const main = list.find((p) => p.id === 'stack-main' || p.category === 'apps') || {
    id: 'stack-main',
    title: 'מרחב עבודה ומשחקים',
    category: 'apps'
  };
  const files = list.find((p) => p.id === 'stack-files' || p.category === 'folders') || {
    id: 'stack-files',
    title: 'תיקיות ומסמכים',
    category: 'folders'
  };
  const extras = list.filter((p) => p.id !== main.id && p.id !== files.id);
  return [{ ...main, id: 'stack-main' }, { ...files, id: 'stack-files' }, ...extras];
}

function computeSmartLayoutPatch(presetId, config, bounds) {
  const id = LAYOUT_PRESETS.some((p) => p.id === presetId) ? presetId : 'studio_symmetric';
  const { sw, sh, marginX, topY, bottomY } = getSafeMetrics(config, bounds);
  const rightX = roundCoord(sw - OBJ_DIMS.clock.w - marginX, sw);
  const innerRightPx = Math.max(marginX + 350, sw - OBJ_DIMS.clock.w - marginX - OBJ_DIMS.tasks.w - 18);
  const innerRightX = roundCoord(innerRightPx, sw);
  const leftX = roundCoord(marginX, sw);
  const basePortals = ensureDefaultPortals(config?.desktop?.portals);

  let widgetsPatch = { enabled: true };
  let portalsNext = basePortals.map((p) => ({ ...p }));
  let desktopPatch = { portalsEnabled: true, nativeIconsVisible: false };

  if (id === 'minimal_zen') {
    widgetsPatch = {
      enabled: true,
      clock: { enabled: true, x: rightX, y: roundCoord(topY, sh) },
      telemetry: { enabled: false },
      media: { enabled: true, x: rightX, y: roundCoord(Math.max(topY + 180, bottomY - OBJ_DIMS.media.h), sh) },
      focus: { enabled: false },
      tasks: { enabled: false },
      quickhub: { enabled: false }
    };
    const pYs = distributeColumn([OBJ_DIMS.stackCollapsed.h, OBJ_DIMS.stackCollapsed.h], topY, bottomY, 12);
    portalsNext[0] = { ...portalsNext[0], x: leftX, y: roundCoord(pYs[0], sh), collapsed: true };
    portalsNext[1] = { ...portalsNext[1], x: leftX, y: roundCoord(pYs[1], sh), collapsed: true };
  } else if (id === 'right_monolith') {
    const rYs = distributeColumn(
      [OBJ_DIMS.clock.h, OBJ_DIMS.telemetry.h, OBJ_DIMS.media.h],
      topY,
      bottomY,
      16
    );
    const monoInnerPx = Math.max(marginX, sw - OBJ_DIMS.clock.w - marginX - OBJ_DIMS.tasks.w - 16);
    const monoInnerX = roundCoord(monoInnerPx, sw);
    const innerYs = distributeColumn(
      [OBJ_DIMS.stackCollapsed.h, OBJ_DIMS.stackCollapsed.h, OBJ_DIMS.tasks.h],
      topY,
      bottomY,
      12
    );

    widgetsPatch = {
      enabled: true,
      clock: { enabled: true, x: rightX, y: roundCoord(rYs[0], sh) },
      telemetry: { enabled: true, x: rightX, y: roundCoord(rYs[1], sh) },
      media: { enabled: true, x: rightX, y: roundCoord(rYs[2], sh) },
      focus: { enabled: false },
      tasks: { enabled: true, x: monoInnerX, y: roundCoord(innerYs[2], sh) },
      quickhub: { enabled: false }
    };
    portalsNext[0] = { ...portalsNext[0], x: monoInnerX, y: roundCoord(innerYs[0], sh), collapsed: true };
    portalsNext[1] = { ...portalsNext[1], x: monoInnerX, y: roundCoord(innerYs[1], sh), collapsed: true };
  } else if (id === 'focus_creator') {
    const rYs = distributeColumn(
      [OBJ_DIMS.clock.h, OBJ_DIMS.focus.h, OBJ_DIMS.media.h],
      topY,
      bottomY,
      16
    );
    const focusRightX = roundCoord(sw - OBJ_DIMS.focus.w - marginX, sw);
    const lYs = distributeColumn([OBJ_DIMS.stackExpanded.h, OBJ_DIMS.stackCollapsed.h], topY, bottomY, 14);
    const inYs = distributeColumn([OBJ_DIMS.tasks.h, OBJ_DIMS.quickhub.h], topY, bottomY, 16);

    widgetsPatch = {
      enabled: true,
      clock: { enabled: true, x: rightX, y: roundCoord(rYs[0], sh) },
      telemetry: { enabled: false },
      focus: { enabled: true, x: focusRightX, y: roundCoord(rYs[1], sh) },
      media: { enabled: true, x: rightX, y: roundCoord(rYs[2], sh) },
      tasks: { enabled: true, x: innerRightX, y: roundCoord(inYs[0], sh) },
      quickhub: { enabled: true, x: innerRightX, y: roundCoord(inYs[1], sh) }
    };
    portalsNext[0] = { ...portalsNext[0], x: leftX, y: roundCoord(lYs[0], sh), collapsed: false };
    portalsNext[1] = { ...portalsNext[1], x: leftX, y: roundCoord(lYs[1], sh), collapsed: true };
  } else if (id === 'cyber_cockpit') {
    const rYs = distributeColumn(
      [OBJ_DIMS.clock.h, OBJ_DIMS.telemetry.h, OBJ_DIMS.media.h],
      topY,
      bottomY,
      16
    );
    const bothFitExpanded = bottomY - topY >= OBJ_DIMS.stackExpanded.h * 2 + 12;
    const secondCollapsed = !bothFitExpanded;
    const lYs = distributeColumn(
      [OBJ_DIMS.stackExpanded.h, secondCollapsed ? OBJ_DIMS.stackCollapsed.h : OBJ_DIMS.stackExpanded.h],
      topY,
      bottomY,
      14
    );

    widgetsPatch = {
      enabled: true,
      clock: { enabled: true, x: rightX, y: roundCoord(rYs[0], sh) },
      telemetry: { enabled: true, x: rightX, y: roundCoord(rYs[1], sh) },
      media: { enabled: true, x: rightX, y: roundCoord(rYs[2], sh) },
      focus: { enabled: false },
      tasks: { enabled: false },
      quickhub: { enabled: true, x: innerRightX, y: roundCoord(topY, sh) }
    };
    portalsNext[0] = { ...portalsNext[0], x: leftX, y: roundCoord(lYs[0], sh), collapsed: false };
    portalsNext[1] = { ...portalsNext[1], x: leftX, y: roundCoord(lYs[1], sh), collapsed: secondCollapsed };
  } else if (id === 'top_horizon') {
    const midRightX = roundCoord(Math.max(marginX + 260, sw - OBJ_DIMS.clock.w - OBJ_DIMS.telemetry.w - marginX - 18), sw);
    const pYs = distributeColumn([OBJ_DIMS.stackCollapsed.h, OBJ_DIMS.stackCollapsed.h], topY, bottomY, 12);

    widgetsPatch = {
      enabled: true,
      clock: { enabled: true, x: rightX, y: roundCoord(topY, sh) },
      telemetry: { enabled: true, x: midRightX, y: roundCoord(topY, sh) },
      media: { enabled: true, x: rightX, y: roundCoord(topY + OBJ_DIMS.clock.h + 16, sh) },
      focus: { enabled: false },
      tasks: { enabled: true, x: midRightX, y: roundCoord(topY + OBJ_DIMS.telemetry.h + 16, sh) },
      quickhub: { enabled: false }
    };
    portalsNext[0] = { ...portalsNext[0], x: leftX, y: roundCoord(pYs[0], sh), collapsed: true };
    portalsNext[1] = { ...portalsNext[1], x: leftX, y: roundCoord(pYs[1], sh), collapsed: true };
  } else {
    // studio_symmetric (Default flagship symmetry)
    const rYs = distributeColumn(
      [OBJ_DIMS.clock.h, OBJ_DIMS.telemetry.h, OBJ_DIMS.media.h],
      topY,
      bottomY,
      16
    );
    const leftTotalWithFocus =
      OBJ_DIMS.stackExpanded.h + OBJ_DIMS.stackCollapsed.h + OBJ_DIMS.focus.h + 28;
    const includeFocus = bottomY - topY >= leftTotalWithFocus;
    const lHeights = includeFocus
      ? [OBJ_DIMS.stackExpanded.h, OBJ_DIMS.stackCollapsed.h, OBJ_DIMS.focus.h]
      : [OBJ_DIMS.stackExpanded.h, OBJ_DIMS.stackCollapsed.h];
    const lYs = distributeColumn(lHeights, topY, bottomY, 14);
    const inYs = distributeColumn([OBJ_DIMS.tasks.h, OBJ_DIMS.quickhub.h], topY, bottomY, 16);

    widgetsPatch = {
      enabled: true,
      clock: { enabled: true, x: rightX, y: roundCoord(rYs[0], sh) },
      telemetry: { enabled: true, x: rightX, y: roundCoord(rYs[1], sh) },
      media: { enabled: true, x: rightX, y: roundCoord(rYs[2], sh) },
      focus: includeFocus
        ? { enabled: true, x: leftX, y: roundCoord(lYs[2], sh) }
        : { enabled: false },
      tasks: { enabled: true, x: innerRightX, y: roundCoord(inYs[0], sh) },
      quickhub: { enabled: true, x: innerRightX, y: roundCoord(inYs[1], sh) }
    };
    portalsNext[0] = { ...portalsNext[0], x: leftX, y: roundCoord(lYs[0], sh), collapsed: false };
    portalsNext[1] = { ...portalsNext[1], x: leftX, y: roundCoord(lYs[1], sh), collapsed: true };
  }

  desktopPatch.portals = portalsNext;

  const outPatch = {
    layoutVersion: 5,
    activeLayoutPreset: id,
    activeScene: id === 'studio_symmetric' ? 'creator_full' : 'custom',
    widgets: widgetsPatch,
    desktop: desktopPatch
  };
  if (id !== 'cyber_cockpit' && config?.wallpaper?.liveEnabled === false) {
    outPatch.wallpaper = { ...(config.wallpaper || {}), liveEnabled: true };
  }
  return outPatch;
}

function resolveSpatialCollisions(cfg, bounds) {
  if (!cfg || !cfg.widgets) return cfg;
  const { sw, sh, marginX, topY, bottomY } = getSafeMetrics(cfg, bounds);
  const boxes = [];

  if (cfg.widgets.enabled) {
    for (const key of ['clock', 'telemetry', 'media', 'focus', 'tasks', 'quickhub']) {
      const wObj = cfg.widgets[key];
      if (!wObj || !wObj.enabled) continue;
      const dim = OBJ_DIMS[key] || { w: 320, h: 220 };
      const px = Math.max(marginX, Math.min(sw - dim.w - marginX, Math.round((wObj.x ?? 0.8) * sw)));
      const py = Math.max(topY, Math.min(bottomY - dim.h, Math.round((wObj.y ?? 0.1) * sh)));
      boxes.push({ kind: 'widget', key, x: px, y: py, w: dim.w, h: dim.h });
    }
  }

  if (cfg.desktop?.portalsEnabled && Array.isArray(cfg.desktop.portals)) {
    cfg.desktop.portals.forEach((p, idx) => {
      const dim = p.collapsed ? OBJ_DIMS.stackCollapsed : OBJ_DIMS.stackExpanded;
      const px = Math.max(marginX, Math.min(sw - dim.w - marginX, Math.round((p.x ?? 0.02) * sw)));
      const py = Math.max(topY, Math.min(bottomY - dim.h, Math.round((p.y ?? 0.1) * sh)));
      boxes.push({ kind: 'portal', idx, id: p.id, x: px, y: py, w: dim.w, h: dim.h });
    });
  }

  // Sort top-to-bottom and resolve vertical overlaps within columns
  boxes.sort((a, b) => a.y - b.y);
  const minGap = 12;
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i];
      const b = boxes[j];
      const horizOverlap = a.x < b.x + b.w + minGap && a.x + a.w + minGap > b.x;
      const vertOverlap = a.y < b.y + b.h + minGap && a.y + a.h + minGap > b.y;
      if (horizOverlap && vertOverlap) {
        const pushedY = a.y + a.h + minGap;
        if (pushedY + b.h <= bottomY + 12) {
          b.y = pushedY;
        } else {
          // Shift horizontally toward center if column is full
          const shiftRight = a.x < sw / 2;
          b.x = shiftRight
            ? Math.min(sw - b.w - marginX, a.x + a.w + 16)
            : Math.max(marginX, a.x - b.w - 16);
        }
      }
    }
  }

  for (const b of boxes) {
    if (b.kind === 'widget') {
      cfg.widgets[b.key].x = roundCoord(b.x, sw);
      cfg.widgets[b.key].y = roundCoord(b.y, sh);
    } else if (b.kind === 'portal' && cfg.desktop.portals[b.idx]) {
      cfg.desktop.portals[b.idx].x = roundCoord(b.x, sw);
      cfg.desktop.portals[b.idx].y = roundCoord(b.y, sh);
    }
  }

  return cfg;
}

function parseAiActionsFromReply(rawReply) {
  if (!rawReply || typeof rawReply !== 'string') {
    return { cleanText: '', actions: null };
  }

  let actions = null;
  let cleanText = rawReply;

  const tagRegex = /<aura_actions>([\s\S]*?)<\/aura_actions>/i;
  const match = rawReply.match(tagRegex);
  if (match) {
    cleanText = rawReply.replace(tagRegex, '').trim();
    const inner = match[1]
      .replace(/```json/gi, '')
      .replace(/```/g, '')
      .trim();
    try {
      actions = JSON.parse(inner);
    } catch (_) {
      const braceMatch = inner.match(/\{[\s\S]*\}/);
      if (braceMatch) {
        try {
          actions = JSON.parse(braceMatch[0]);
        } catch (__) {}
      }
    }
  }

  // Strip stray unclosed tag if model truncated, and deduplicate consecutive identical lines from free cloud proxies
  cleanText = cleanText.replace(/<aura_actions>[\s\S]*$/i, '').trim();
  const dedupedLines = [];
  for (const line of cleanText.split('\n')) {
    const trimmed = line.trim();
    if (
      dedupedLines.length > 0 &&
      trimmed.length > 0 &&
      dedupedLines[dedupedLines.length - 1].trim().replace(/[^\u0590-\u05FF\w\s.,!?-]/g, '').trim() ===
        trimmed.replace(/[^\u0590-\u05FF\w\s.,!?-]/g, '').trim()
    ) {
      dedupedLines[dedupedLines.length - 1] = trimmed;
      continue;
    }
    dedupedLines.push(line);
  }
  cleanText = dedupedLines.join('\n').trim();
  return { cleanText, actions };
}

function computeWorkspaceScenePatch(sceneId, config, bounds) {
  const id = WORKSPACE_SCENES.some((s) => s.id === sceneId) ? sceneId : 'creator_full';
  if (id === 'deep_focus') {
    const lp = computeSmartLayoutPatch('focus_creator', config, bounds);
    lp.widgets.media = { ...(lp.widgets.media || {}), ambientSound: 'rain' };
    return {
      ...lp,
      activeScene: 'deep_focus',
      screenFilter: { dimmer: 10, warmth: 35 },
      wallpaper: { liveEnabled: false }
    };
  }
  if (id === 'gaming_boost') {
    const lp = computeSmartLayoutPatch('cyber_cockpit', config, bounds);
    lp.widgets.media = { ...(lp.widgets.media || {}), ambientSound: 'off' };
    return {
      ...lp,
      activeScene: 'gaming_boost',
      themeId: 'kinetic',
      screenFilter: { dimmer: 0, warmth: 15 },
      wallpaper: { liveEnabled: false, preset: 'kinetic' },
      taskbar: { mode: 'clear', opacity: 140 }
    };
  }
  if (id === 'cinema_lounge') {
    const lp = computeSmartLayoutPatch('minimal_zen', config, bounds);
    return {
      ...lp,
      activeScene: 'cinema_lounge',
      screenFilter: { dimmer: 22, warmth: 42 },
      wallpaper: { liveEnabled: true, preset: 'nebula' }
    };
  }
  // creator_full
  const lp = computeSmartLayoutPatch('studio_symmetric', config, bounds);
  return {
    ...lp,
    activeScene: 'creator_full',
    screenFilter: { dimmer: 0, warmth: 28 }
  };
}

function inferFallbackActionsFromPrompt(userText) {
  const raw = String(userText || '').trim();
  const t = raw.toLowerCase();
  if (!t) return null;

  const out = {};
  let matched = false;

  if (/(בטל|תחזיר אחורה|שחזר מצב קודם|\bundo\b)/.test(t)) {
    return { undo: true };
  }

  // Task creation intent ("תוסיף משימה ...", "הוסף משימה: ...")
  const taskMatch = raw.match(/(?:תוסיף|הוסף|צור|תכתוב)\s+משימה[:\s-]+(.+)/i);
  if (taskMatch && taskMatch[1]) {
    out.addTasks = [taskMatch[1].trim()];
    matched = true;
  }

  // Workspace Scene intent
  if (/מצב\s*(גיימינג|משחק|ביצועים)|gaming\s*mode/.test(t)) {
    out.scene = 'gaming_boost';
    matched = true;
  } else if (/מצב\s*(קולנוע|סרט|לילה)|cinema\s*mode/.test(t)) {
    out.scene = 'cinema_lounge';
    matched = true;
  } else if (/מצב\s*(פוקוס|עבודה|ריכוז)|focus\s*mode/.test(t)) {
    out.scene = 'deep_focus';
    matched = true;
  } else if (/מצב\s*(סטודיו|מלא|יוצר)/.test(t)) {
    out.scene = 'creator_full';
    matched = true;
  }

  // Dimmer / Night comfort
  if (/(עמעום|תעמעם|כהה יותר|לילה|פילטר לילה|dim)/.test(t)) {
    out.dimmer = /(כבה|אפס|בטל|רגיל)/.test(t) ? 0 : 24;
    matched = true;
  }

  // Ambient synth audio
  if (/(צליל|רעש|סאונד|אווירה|תפעיל)\s*(גשם|rain)/.test(t)) {
    out.ambientSound = 'rain';
    matched = true;
  } else if (/(צליל|סאונד|אווירה|תפעיל)\s*(לופיי|קלטת|lofi|tape)/.test(t)) {
    out.ambientSound = 'lofi';
    matched = true;
  }

  // Layout / arrangement intent
  const wantsLayout =
    !out.scene &&
    /(סדר|לסדר|תסדר|ארגן|תארגן|יישר|תיישר|בלגן|מבולגן|יראה טוב|נראה טוב|פריסה|layout|arrange|clean)/.test(t);

  if (/(מינימל|זן|שקט|נקי מאוד|הכי נקי|minimal|zen)/.test(t) && !out.scene) {
    out.layoutPreset = 'minimal_zen';
    matched = true;
  } else if (/(בימין|לצד ימין|בצד ימין|הכל ימין|מונוליט ימני)/.test(t) && wantsLayout) {
    out.layoutPreset = 'right_monolith';
    matched = true;
  } else if (/(פוקוס|ריכוז|למידה|עבודה עמוקה|פומודורו)/.test(t) && wantsLayout) {
    out.layoutPreset = 'focus_creator';
    matched = true;
  } else if (/(גיימינג|קוקפיט|ביצועים|מלא|הכל פתוח|cockpit|gaming)/.test(t) && wantsLayout) {
    out.layoutPreset = 'cyber_cockpit';
    matched = true;
  } else if (/(למעלה|פסגה|פנורמ|עליון|top)/.test(t) && wantsLayout) {
    out.layoutPreset = 'top_horizon';
    matched = true;
  } else if (wantsLayout) {
    out.layoutPreset = 'studio_symmetric';
    matched = true;
  }

  // Theme / World switching intent
  if (/(בהיר|לבן|קרמיקה|חם|solaire)/.test(t) && /(ערכת|עולם|עיצוב|צבע|מראה|תעביר|שנה|החלף)/.test(t)) {
    out.themeId = 'solaire';
    matched = true;
  } else if (/(ניאון|קינט|פלזמה|טורקיז|oled|kinetic)/.test(t) && !out.scene) {
    out.themeId = 'kinetic';
    matched = true;
  } else if (/(מונוליט|נקודות|תעשייתי|אדום|nothing)/.test(t) && /(ערכת|עולם|עיצוב|תעביר|שנה|החלף)/.test(t)) {
    out.themeId = 'nothing';
    matched = true;
  } else if (/(אתרי|כחול|סגול|זכוכית כהה|aether)/.test(t) && /(ערכת|עולם|עיצוב|תעביר|שנה|החלף)/.test(t)) {
    out.themeId = 'aether';
    matched = true;
  }

  // Windows icons visibility
  if (/(הסתר|תסתיר|תעלים|נקה).*(אייקונ|סמל)/.test(t)) {
    out.hideWindowsIcons = true;
    matched = true;
  } else if (/(הצג|תציג|תחזיר|הראה).*(אייקונ|סמל)/.test(t)) {
    out.hideWindowsIcons = false;
    matched = true;
  }

  // Taskbar mode
  if (/(הסתר|תסתיר|תעלים|בלי).*(שורת המשימות|שורת משימות|taskbar)/.test(t)) {
    out.taskbarMode = 'dock_only';
    matched = true;
  } else if (/(החזר|תחזיר|רגיל).*(שורת המשימות|שורת משימות|taskbar)/.test(t)) {
    out.taskbarMode = 'default';
    matched = true;
  }

  // Stacks collapse/expand
  if (/(כווץ|תכווץ|קפל|תקפל).*(stack|תיקיות|אפליקציות|הכל)/.test(t)) {
    out.stacks = { collapseAll: true };
    matched = true;
  } else if (/(פתח|תפתח|הרחב).*(stack|תיקיות)/.test(t)) {
    out.stacks = { expandAll: true };
    matched = true;
  }

  // Live wallpaper
  if (/(הפעל|תפעיל|שים|תדליק).*(טפט חי|רקע חי|שיידר)/.test(t)) {
    out.liveWallpaper = true;
    matched = true;
  } else if (/(כבה|תכבה|עצור).*(טפט חי|רקע חי|שיידר)/.test(t)) {
    out.liveWallpaper = false;
    matched = true;
  }

  return matched ? out : null;
}

function buildSpatialDirectorSystemPrompt(config, telemetry, bounds) {
  const activeTheme = THEMES[config.themeId] || THEMES.aether;
  const sw = bounds?.width || 1920;
  const sh = bounds?.height || 1080;
  const widgetsSummary = ['clock', 'telemetry', 'media', 'focus', 'tasks', 'quickhub']
    .map((k) => {
      const w = config.widgets?.[k] || {};
      return `${k}(on=${!!w.enabled},x=${w.x ?? 0},y=${w.y ?? 0})`;
    })
    .join(', ');
  const stacksSummary = (config.desktop?.portals || [])
    .map((p) => `${p.id}(collapsed=${!!p.collapsed},x=${p.x},y=${p.y})`)
    .join(', ');
  const taskCount = (config.widgets?.tasks?.items || []).filter((i) => !i.done).length;

  return [
    `אתה Aura AI — הבמאי המרחבי והעוזר החכם של מערכת שולחן העבודה Aura OS 2.5 (${sw}x${sh}).`,
    `מצב נוכחי: עולם עיצוב="${activeTheme.hebrewName}" (${config.themeId}), סצנה="${config.activeScene || 'creator_full'}", פריסה="${config.activeLayoutPreset || 'custom'}", משימות פתוחות=${taskCount}, אייקוני Windows מוסתרים=${!config.desktop?.nativeIconsVisible}, שורת משימות=${config.taskbar?.mode}, עמעום לילה=${config.screenFilter?.dimmer || 0}%, טפט חי=${!!config.wallpaper?.liveEnabled}, CPU=${Math.round(telemetry?.cpu || 0)}%, RAM=${Math.round(telemetry?.ramPercent || 0)}%, שמע=${telemetry?.masterVolume ?? 75}%.`,
    `ווידג'טים: ${widgetsSummary}. Stacks: ${stacksSummary}.`,
    `יש לך שליטה מלאה בזמן אמת על סידור המסך, סצנות חכמות (פוקוס/גיימינג/קולנוע/סטודיו), משימות אישיות, פתיחת אפליקציות ואתרים, עמעום מסך לילה, עולמות עיצוב, צבעים, אייקוני Windows, שורת המשימות והשמע!`,
    `כאשר המשתמש מבקש לסדר/לעצב את המסך, להפעיל מצב/סצנה, להוסיף משימה, לפתוח תוכנה/אתר או לשלוט במערכת — ענה בעברית קצרה, חיה ואלגנטית (משפט או שניים), והוסף בסוף התשובה בלוק פקודה מדויק בפורמט הבא בלבד:`,
    `<aura_actions>{"layoutPreset":"studio_symmetric"}</aura_actions>`,
    `שדות JSON אפשריים בתוך <aura_actions> (שלב רק מה שרלוונטי לבקשה):`,
    `- "layoutPreset": "studio_symmetric" | "minimal_zen" | "right_monolith" | "focus_creator" | "cyber_cockpit" | "top_horizon"`,
    `- "scene": "creator_full" | "deep_focus" | "gaming_boost" | "cinema_lounge"`,
    `- "themeId": "aether" | "nothing" | "solaire" | "kinetic"`,
    `- "accent": "#hex", "accent2": "#hex", "radiusPx": 8..34`,
    `- "addTasks": ["טקסט משימה חדשה"], "clearCompletedTasks": true`,
    `- "launchApp": "שם אפליקציה או URL לפתיחה" (למשל "spotify", "brave", "vscode", "https://youtube.com")`,
    `- "dimmer": 0..60 (אחוז פילטר עמעום לילה למסך), "ambientSound": "off" | "lofi" | "rain" | "space"`,
    `- "hideWindowsIcons": true | false, "taskbarMode": "dock_only" | "clear" | "glass" | "tinted" | "default"`,
    `- "liveWallpaper": true | false, "wallpaperPreset": "aether" | "dotfield" | "solaire" | "kinetic" | "nebula"`,
    `- "widgets": { "clock"|"telemetry"|"media"|"focus"|"tasks"|"quickhub": { "enabled": bool, "x": 0.02..0.82, "y": 0.06..0.72 } }`,
    `- "stacks": { "enabled": bool, "collapseAll": bool, "expandAll": bool }`,
    `- "masterVolume": 0..100, "masterMuted": bool, "undo": true`,
    `אם המשתמש שואל שאלת ידע כללית, כתיבת קוד או עזרה שלא דורשת שינוי במסך — ענה בעברית ברורה, מפורטת ומועילה ללא <aura_actions>.`
  ].join('\n');
}

module.exports = {
  LAYOUT_PRESETS,
  WORKSPACE_SCENES,
  computeSmartLayoutPatch,
  computeWorkspaceScenePatch,
  resolveSpatialCollisions,
  parseAiActionsFromReply,
  inferFallbackActionsFromPrompt,
  buildSpatialDirectorSystemPrompt
};
