# EXTRACTION ZERO / 零号撤离

Phase 1 of a realistic 3D military offline extraction shooter. This repository contains:

1. A **playable 3D web build** (`/web`) using Vite + TypeScript + Three.js
2. A **Unity 6 URP iOS project** (`/unity/ExtractionZero`)
3. **GitHub Actions** workflows for GitHub Pages and unsigned/signed `.ipa` export

Phase 1 is the foundation only: training compound, full locomotion, 1P/3P camera, customizable controls, gyroscope aiming, HUD layout editor, and graphics presets. Combat, AI, inventory, and extraction loops belong to later phases.

Batch 1 art overhaul adds Poly Haven CC0 1K PBR textures, the Ahornsteig HDRI, scanned props, the Three.js/Mixamo `Soldier.glb`, and Quaternius CC0 weapon models. Environment assets are credited to [Poly Haven](https://polyhaven.com). ADS or Inspect from third person temporarily switches to first person, then returns.

---

## What is playable in Phase 1 / Phase 1 已完成内容

- Forest-edge military training compound with enterable bunker and warehouse, sandbags, crates, vaultable barriers, watchtower, fog, sun shadows, and procedural PBR-style materials
- Walk, sprint, crouch, prone, jump, vault, sprint-slide, left/right lean
- Smooth stance height and camera transitions, stamina
- Seamless first-person / third-person toggle; 3P over-the-shoulder camera with wall collision pull-in
- Weapon switch / reload / tactical reload / inspect / fire **hooks and preview animations** (full weapon ballistics is Phase 2)
- Desktop keyboard + mouse, plus iOS/mobile touch HUD
- Custom sensitivity (general, ADS, 1P, 3P), joystick deadzone/size
- Gyroscope: Off / Always / ADS-Only, X/Y sensitivity, invert, iOS Safari permission request
- Custom button layout editor: drag every HUD button, per-button scale and opacity, `localStorage` save, reset default
- Graphics presets Low / Medium / High and live FPS / frame-time HUD

---

## Play the web version / 运行网页版

```bash
cd web
npm install
npm run dev
```

Open the printed local URL (default `http://localhost:4173`). Production build:

```bash
npm run build
npm run preview
```

From the repository root you can also run `npm run dev` / `npm run build`.

### Desktop controls

| Input | Action |
| --- | --- |
| WASD | Move |
| Mouse | Look (click canvas for pointer lock) |
| Shift | Sprint |
| C | Crouch / slide if sprinting |
| Z | Prone |
| Space | Jump / vault |
| Q / E | Lean left / right |
| V | Toggle 1P / 3P |
| R | Reload preview |
| Shift+R | Tactical reload preview |
| F | Weapon inspect |
| 1 / 2 / 3 | Weapon switch preview |
| Esc | Settings |

### Mobile / iPad

Left side: floating or fixed joystick. Right side: look. Action buttons can be rearranged in **设置 → 打开自定义按键编辑器**. Enable **在桌面预览/使用触控 HUD** to test the layout on a computer.

On iOS Safari, open Settings and tap **请求 iOS 陀螺仪权限** before enabling gyro aim. Safari only grants `DeviceOrientationEvent.requestPermission()` from a user gesture.

---

## Open the Unity 6 project / 打开 Unity 工程

1. Install **Unity 6** `6000.0.x` (this repo pins `6000.0.32f1`) with **iOS Build Support**.
2. Open `unity/ExtractionZero`.
3. Wait for Package Manager to resolve URP, Input System, Cinemachine, Timeline, AI Navigation, and uGUI.
4. Run menu **Extraction Zero → Generate Phase 1 Scene**.
5. Open `Assets/Scenes/Phase1_TrainingGround.unity` and press Play.

The generator builds lighting, the training compound, player rig, 1P/3P camera, and mobile HUD. It exists so the scene does not depend on fragile hand-authored YAML.

C# layout:

- `Assets/Scripts/Player/` movement, camera, gyro, animator bridge
- `Assets/Scripts/UI/` settings, touch HUD, layout editor, quality
- `Assets/Scripts/SaveSystem/` JSON local save
- `Assets/Editor/` scene generator and CI build entry
- Remaining `Assets/Scripts/{Weapons,Inventory,AI,Maps,Extraction,Health,Economy,Missions,Skins}` folders are reserved for later phases

---

## GitHub Actions IPA / 导出 iOS 安装包

This cloud workspace cannot compile a signed iOS `.ipa` by itself. Final IPA compilation needs Unity 6, a Unity license, and Xcode on macOS.

1. Push this repository to GitHub.
2. In **Settings → Secrets and variables → Actions**, add:
   - `UNITY_LICENSE` — Unity license file contents (`.ulf`)
   - `UNITY_EMAIL` — Unity account email
   - `UNITY_PASSWORD` — Unity account password
3. Optional signed IPA secrets:
   - `IOS_CERTIFICATE_BASE64` — base64 of the `.p12` distribution/development certificate
   - `IOS_CERTIFICATE_PASSWORD`
   - `IOS_PROVISION_PROFILE_BASE64` — base64 of the `.mobileprovision`
   - `IOS_TEAM_ID`
   - `KEYCHAIN_PASSWORD`
4. Open **Actions → Build iOS IPA → Run workflow**.
   - `unsigned` produces an IPA for AltStore / SideStore / TrollStore testing
   - `signed` uses the Apple secrets above
5. Download the `extraction-zero-ipa` artifact.

The workflow:

1. `game-ci/unity-builder@v4` exports an Xcode project (`ExtractionZero.EditorTools.IosBuild.Build`, which generates the Phase 1 scene if needed)
2. `macos-latest` archives with Xcode and zips `Payload/*.app` into an `.ipa`

Unity Personal licenses may require a one-time manual activation to obtain `UNITY_LICENSE`. See GameCI activation docs.

Web deploy: **Actions → Build Web** builds `/web` and publishes GitHub Pages. Optional Unity WebGL export is a manual workflow input.

---

## Honest limits / 当前限制

- The web build is the immediately playable Phase 1 client.
- Unity C# is complete Phase 1 gameplay code, but the training scene is generated in the Editor rather than committed as a giant YAML scene.
- iOS `.ipa` output requires GitHub Actions (or a local Mac + Unity 6 + Xcode). It is not produced inside this Linux agent.
- Phase 2+ systems (full weapons, AI, inventory, extraction, economy) are intentionally not implemented yet.
