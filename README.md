# EXTRACTION ZERO / 零号撤离

Offline realistic 3D military extraction shooter. This repository contains:

1. A playable 3D web client (`/web`) using Vite + TypeScript + Three.js
2. A Unity 6 URP iOS/iPadOS project (`/unity/ExtractionZero`)
3. Shared JSON game data (`/shared/data`)
4. GitHub Actions for GitHub Pages and optional `.ipa` export

Chinese documentation: [README.zh-CN.md](README.zh-CN.md)

## Current playable loop

- Commercial main menu: Start Raid, Continue, Stash, Loadout, Traders, Quests, Gunsmith/Skins, Settings, Exit
- Five raid maps, 16-enemy AI roster, grid inventory, secure container, multi-point extraction
- Grid stash, nine equipment slots, four traders, quests, progression, eight weapon classes, gunsmith and offline skins
- Enterable military HQ interior, indoor/outdoor lighting, watchtower elevation, horizon landmarks, weather motes, ambient wind/footsteps
- Production tactical HUD: HP, armor, stamina, ammo, fire mode, weapon, minimap toggle, interact prompt, extraction countdown
- Versioned offline save with checksum, backup recovery, mid-raid reload death settlement, and idempotent settlement IDs
- Low / Medium / High quality presets that change pixel ratio, shadows, draw distance, lights, foliage, weather density, and AI tick scale

## Play the web version

```bash
cd web
npm install
npm run dev
```

Production build and tests:

```bash
cd web
npm run build
npx playwright test
npm run preview -- --host 127.0.0.1 --port 4173
npm run test:phase5
```

Desktop: WASD move, mouse look, LMB fire, RMB ADS, R reload, F search/inspect, V camera, Tab inventory, M minimap, Esc settings.

iPad / mobile: left stick, right look, customizable HUD buttons, gyroscope Off / Always / ADS-only.

## Unity 6 project

1. Install Unity 6 `6000.0.32f1` with iOS Build Support.
2. Open `unity/ExtractionZero`.
3. Open `Assets/Scenes/CombatSlice.unity` or run **Extraction Zero → Generate Combat Slice Scene**.
4. See [docs/IOS_BUILD_GUIDE.md](docs/IOS_BUILD_GUIDE.md) for the iPad `.ipa` workflow.

This Linux cloud workspace cannot compile Unity Editor scenes or measure physical iPad 10 FPS. Those checks remain unverified until a Mac + Unity 6 + device pass.

## Honest limits

- The web client is the immediately playable build verified on this VM.
- Unity C# systems for environment, menu, HUD, save, and iPad performance are wired in source. Editor compilation was not run here.
- Physical iPad 10 (A14) FPS, thermals, and ASTC import results require a real device and Unity Editor.
- See [docs/PHASE5_FINAL_TEST_REPORT.md](docs/PHASE5_FINAL_TEST_REPORT.md).
