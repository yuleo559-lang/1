# EXTRACTION ZERO Phase 5 Final Test Report

Branch: `cursor/phase-3-3-to-5-ff2d`  
Base: `phase2/core-systems` @ `0b1ee9ea6d79b5f22151b7e839fc9d94145eca70`  
Date: 2026-12-27

This report covers Batch 3: Phase 3.3 → 4 → 4.1 → 4.2 → 5. `main` was not modified.

## Git commits

| Phase | SHA | Message |
| --- | --- | --- |
| 3.3 | `b76dc8c3e8dc0f3a714596b39e5e5cf98a2185b3` | Phase 3.3: Enterable interiors, lighting/weather/audio polish, and placeholder cleanup |
| 4 | `d0bf0eb460a5ad54c2b6506977d33d2240f4897c` | Phase 4: Commercial main menu, clean tactical HUD, and customizable controls |
| 4.1 | `9255270c647e0a2126637c5eadacc5b43ced9e1f` | Phase 4.1: Transactional offline save system with corruption fallback and anti-dupe guards |
| 4.2 | `368c485c76240a1711b9d0820aab204bbb04ed9e` | Phase 4.2: Real Low/Medium/High quality presets, pooling, LOD/ASTC/AI tiering for iPad 10 |
| 5 | branch HEAD after this commit | Phase 5: Full E2E integration tests, bilingual docs, license audit, and final report |

## Web verification on this Linux VM

Commands:

```bash
cd web
npm run build
npx playwright test
npm run preview -- --host 127.0.0.1 --port 4173
npm run test:phase5
```

Results from the final verification pass:

| Suite | Result |
| --- | --- |
| `npm run build` | PASS |
| Playwright `e2e/phase22-ai.spec.ts` | PASS |
| Playwright `e2e/phase23-inventory.spec.ts` | PASS |
| Playwright `e2e/phase24-extraction.spec.ts` | PASS |
| Playwright `e2e/phase3-stash.spec.ts` | PASS |
| Playwright `e2e/phase31-progress.spec.ts` | PASS |
| Playwright `e2e/phase32-gunsmith.spec.ts` | PASS |
| Playwright `e2e/phase33-environment.spec.ts` | PASS |
| Playwright `e2e/phase4-menu-hud.spec.ts` | PASS |
| Playwright `e2e/phase41-save.spec.ts` | PASS |
| Playwright `e2e/phase42-quality.spec.ts` | PASS |
| `web/tests/phase5-e2e.mjs` 22-step suite | PASS 22/22 |

Phase 5 steps:

1. First launch — PASS  
2. Profile init — PASS  
3. Main Menu — PASS  
4. Stash — PASS  
5. Equip weapon/armor — PASS  
6. Select map — PASS  
7. Enter raid — PASS  
8. AI active — PASS  
9. Loot into Backpack and Secure Container — PASS  
10. Combat — PASS  
11. Die — PASS  
12. Backpack/gear lost, Secure Container preserved — PASS  
13. Reload, zero duplication — PASS  
14. Restart raid — PASS  
15. Loot and fight — PASS  
16. Reach extraction point — PASS  
17. Complete countdown — PASS  
18. Settlement and stash transfer — PASS  
19. Buy/sell/sort at trader — PASS  
20. Reload page — PASS  
21. Progress and saves persist — PASS  
22. No page errors and artifacts written — PASS  

## Screenshots (1280×720)

- `/opt/cursor/artifacts/final_main_menu.png`
- `/opt/cursor/artifacts/final_raid_combat.png`
- `/opt/cursor/artifacts/final_stash_gunsmith.png`
- `/opt/cursor/artifacts/final_extraction_result.png`

## Unity wiring inventory

These scripts exist in the Unity project and are referenced by CombatSlice bootstrap or editor menus. They were **not** compiled in the Unity Editor on this VM.

| Area | Files |
| --- | --- |
| Environment | `EZEnvironmentDirector`, `EZInteriorLighting`, `EZWeatherAtmosphere`, `EZAmbientSoundscape`, `EZPlaceholderAudit` |
| UI | `EZMainMenuController`, `EZTacticalHud`, updated `ControlSettingsData` (`showFps` default false, volumes, default 1P) |
| Save | `EZAtomicSave` temp-write + backup swap, `EZOfflineSaveManager` checksum/version/backup recovery, `EZRaidSettlement` idempotent death settlement |
| Performance | `EZQualityPresetRuntime`, `EZObjectPool`, `EZLodOcclusionSetup`, `EZGpuInstancingSetup`, `EZIpad10Profile`, editor `EZAstcTexturePreset` |
| Combat glue | `EZCombatSliceBootstrap` adds environment + performance components; `EZInventoryDirector` places interior loot and dressed crates |
| Maps | `forest_outskirts.json` / `military_base.json` interior, weather, and elevation metadata |

## License audit

`unity/ExtractionZero/Assets/ThirdParty/THIRD_PARTY_LICENSES.md` was re-read. Phase 3.3–5 added no new third-party art or audio packs. Existing Sketchfab CC BY 4.0, Poly Haven CC0, Mixamo, Three.js MIT, and Unity-FPS-Foundation MIT notices remain the inventory.

## Unverified items (honest)

The following were **not** run and no numbers are claimed:

- Unity Editor compilation of `unity/ExtractionZero`
- Unity Play Mode on CombatSlice
- Xcode archive / `.ipa` install
- Physical iPad 10 (A14) FPS, frame time, thermals, battery, or memory
- On-device ASTC import visual check
- iOS gyroscope permission on Safari/WKWebView hardware

Web quality presets were verified to change renderer values in Playwright. That is not a substitute for iPad 10 hardware profiling.
