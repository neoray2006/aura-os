# Aura OS 2.5 — Spatial Desktop & AI Environment for Windows

All-in-One next-generation spatial desktop environment for Windows 11 featuring 4 material design worlds (`Aether Spatial`, `Monolith Dot`, `Solaire Ceramic`, `Kinetic OLED`), morphing Dynamic Capsule, real-time CoreAudio Sonic Deck & Per-App Audio Mixer, Multi-Provider AI & API Key Studio, Tasks & Daily Agenda, Smart Clipboard Vault & Quick OS Hub, 3-Day Weather Forecast, OLED Night Comfort Filter, Smart Workspace Scenes, Magnetic App Stacks, Spatial Dock, and Super Command Bar.

## Key Features
- **4 Material Design Worlds**: Switch seamlessly between `Aether Spatial`, `Monolith Dot`, `Solaire Ceramic`, and `Kinetic OLED` (`Alt + T`).
- **Multi-Provider AI & API Key Studio (`Alt + A`)**:
  - Works out-of-the-box for free with **Aura Free Cloud** (zero API key required), or connect your own private API key for **Google Gemini**, **OpenAI (`gpt-4o`, `gpt-4o-mini`)**, **Anthropic Claude (`claude-3-7-sonnet`)**, **Groq Cloud**, or **OpenRouter / Custom OpenAI-Compatible Endpoint**.
  - Dedicated API Key Studio in **Aura Studio -> Aura AI** and quick **`API`** drawer in the floating AI window, with masked local storage (`data/aura-ai-secrets.json`, git-ignored), Show/Hide key toggle, Clear Key, custom Model ID & Base URL, and live **Save & Test Connection** verification.
  - Full spatial director capabilities: natural-language widget layout, 1-click Undo, task creation, workspace scene switching, app launching, audio/ambient control, and OLED dimmer control.
- **1-Click Smart Workspace Scenes**:
  - **Creator Studio (`סטודיו מלא`)**: Full symmetric spatial suite with Tasks, Clipboard Hub, Apps, and Audio.
  - **Deep Focus (`פוקוס עמוק`)**: Minimal distraction-free layout with Tasks, Pomodoro, and soothing Rain synth.
  - **Gaming & Boost (`גיימינג וביצועים`)**: Kinetic OLED mode with CPU/RAM telemetry, Game Portal, and 0% shader overhead.
  - **Cinema & Night (`קולנוע ולילה`)**: Minimal Zen layout with audio-reactive shader and warm OLED night comfort dimmer.
- **Tasks & Daily Agenda Widget**: Interactive desktop task checklist with completion progress bar, priority stars, quick add/remove, and AI-driven task management.
- **Smart Clipboard Vault & Quick OS Hub**: Live Windows clipboard history (1-click re-copy, pin items, clear history, automatic API-key secret filtering) + 1-click OS utilities (Screen Snip `ms-screenclip:`, OLED Night Filter, Scene Switcher, Lock PC).
- **Interactive 3-Day Weather Forecast & OLED Night Dimmer**: Expandable 3-day High/Low forecast with quick city cycling inside the spatial Clock, plus adjustable warm OLED screen dimming across the desktop.
- **CoreAudio Sonic Engine & Per-App Audio Mixer**: Real Windows CoreAudio master volume slider/mute + per-application volume & mute/unmute controls with live 60fps spectrum and WebAudio ambient synth (`TAPE`, `RAIN`, `DRONE`).
- **Dynamic Top Capsule & Spatial Dock**: Active window telemetry, quick scene switcher, smooth dock icon magnification, running windows integration, and transparent/glass/hidden Windows taskbar modes.
- **Super Command Bar (`Alt + Space`)**: Direct AI commands (`? <prompt>` / `ai <prompt>`), web shortcuts (`yt ...`, `gh ...`, `g ...`, URLs), live Clipboard Vault search (`clip`), Smart Scenes, API Key settings, instant math calculator, and 180+ installed apps.

## Quick Start

```powershell
npm.cmd install
npm.cmd run build:native
npm.cmd start
```

Or launch windowlessly via `Start-Aura-Desktop.vbs`.

## Global Shortcuts
- `Alt + Space` — Toggle Aura Super Command Bar
- `Alt + A` — Toggle Aura AI Director Window
- `Alt + D` — Toggle native Windows desktop icons
- `Alt + T` — Cycle through the 4 Aura Design Worlds
