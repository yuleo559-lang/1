# iOS / iPadOS Build Guide

EXTRACTION ZERO Unity project: `unity/ExtractionZero`  
Pinned editor: **Unity 6 `6000.0.32f1`** with **iOS Build Support**.

This Linux agent cannot run the Unity Editor, Xcode, or a physical iPad. Use this guide on a Mac.

## 1. Editor setup

1. Install Unity Hub and Unity `6000.0.32f1`.
2. Add modules: iOS Build Support, and optionally Mac Build Support.
3. Open `unity/ExtractionZero` and wait for URP, Input System, Cinemachine, AI Navigation, uGUI, and glTFast to resolve.
4. Confirm Color Space is Linear and the active pipeline is URP.
5. Menu **Extraction Zero → Generate Combat Slice Scene**, then open `Assets/Scenes/CombatSlice.unity`.
6. Menu **Extraction Zero → Apply ASTC iPad Preset** after textures import.

## 2. iPad 10 / A14 player settings

- Target: iPadOS, landscape left + landscape right
- Architecture: ARM64
- Target minimum iOS: 15.0 or the team’s current floor
- Graphics API: Metal
- Scripting backend: IL2CPP
- Managed stripping: Medium
- Target frame rate: Medium preset 30 FPS thermal-safe default; High preset 60 FPS ceiling
- Quality: start on Medium for iPad 10 (A14)

Texture importer preset used by `EZAstcTexturePreset`:

| Map type | iOS format | Max size | Fallback |
| --- | --- | --- | --- |
| Albedo / color | ASTC 6x6 | 1024 | ASTC 8x8 if 6x6 is unavailable |
| Normal / ARM / roughness / mask | ASTC 8x8 | 1024 | ASTC 8x8 |

## 3. Local unsigned / development IPA

1. File → Build Settings → iOS → Switch Platform.
2. Player Settings → Identification: set Bundle ID and signing team if using a development certificate.
3. Build to `Builds/iOS`.
4. Open the generated Xcode project.
5. Select a development team, plug in an iPad, Run. Or Archive → Distribute for Ad Hoc / Development.

Unsigned CI export is also available:

1. Add GitHub secrets `UNITY_LICENSE`, `UNITY_EMAIL`, `UNITY_PASSWORD`.
2. Optional signed secrets: `IOS_CERTIFICATE_BASE64`, `IOS_CERTIFICATE_PASSWORD`, `IOS_PROVISION_PROFILE_BASE64`, `IOS_TEAM_ID`, `KEYCHAIN_PASSWORD`.
3. Run **Actions → Build iOS IPA**.

## 4. iPad 10 profiling checklist

Do these on a physical iPad 10 (A14). Do not treat editor Game View numbers as device results.

- [ ] Cold launch to main menu under 8 seconds on Medium
- [ ] Start Raid → forest outskirts, 3P and 1P, no pink shaders
- [ ] Enter HQ interior: lighting shifts, door collision is clean, interior loot searchable
- [ ] Prone behind sandbags: body contacts the ground
- [ ] 8-minute raid on Medium: note average FPS, 1% low, thermal state, battery drain
- [ ] Repeat on Low and High
- [ ] Confirm Low reduces resolution/shadows and High restores them
- [ ] Gyro ADS, touch layout save, force-quit mid-raid, relaunch: death settlement, secure container kept, no duplicated rewards
- [ ] Corrupt a copied save JSON and confirm backup recovery
- [ ] Instruments / Xcode GPU capture: draw calls, shadow cost, memory peak

Record the actual device numbers in a lab note. This repository’s Phase 5 report does **not** invent those numbers.
