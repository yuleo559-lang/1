# Open-Source Integration Report

Date: 2026-12-26
Target project: `unity/ExtractionZero` on `https://github.com/yuleo559-lang/1`
Clones stayed in `/tmp/ExternalProjects/` and were not committed.

## Current project before this integration

- Unity: `6000.0.32f1`
- Pipeline: URP `17.0.3`
- Input System `1.11.2`, glTFast `6.9.1`, Cinemachine, AI Navigation, uGUI
- Working Phase 1 systems kept: movement, stances, 1P/3P, gyro, touch HUD, layout editor, graphics presets, local save
- Batch 1 art kept: Poly Haven CC0 textures/HDRI/props, Mixamo/Three.js `Soldier.glb`, Quaternius CC0 weapons
- 3P to 1P ADS and 3P to 1P Inspect kept in `CameraPerspectiveController`
- Existing C# at audit time: 13 gameplay/editor scripts. No asmdefs. Placeholder README folders for AI, inventory, extraction, weapons, economy

## Repo findings

### FreeSurvivalZombieKit
- URL: https://github.com/leandrovieiraa/FreeSurvivalZombieKit
- Clone: success, `--depth 1`, commit `622965fe995be252303598d38aafd83c3a07aef9`
- Unity: `2018.2.0f2`, built-in packages, no URP
- Files: 894 total, 20 C# scripts, multiple `.blend` weapon/arm models
- License: **no LICENSE / COPYING / THIRD_PARTY file found**. README says "FREE", which is not a redistribution grant
- Scripts inspected include `EnemyController.cs`, `PlayerController.cs`, `WeaponController.cs`, inventory scripts. `EnemyController` only stores health and deactivates the object. No day/night C# file was found despite the README claim
- Decision: do not import original scripts or models. Added labeled rewrite `AdaptedSurvivalSystems.cs`

### Unity-FPS-Foundation
- URL: https://github.com/fuchsteufelswild/Unity-FPS-Foundation
- Clone: success, commit `061da7c76651a630afa3e552e9f20be69b806f8d`
- Unity: `6000.0.45f1`, URP `17.0.4`, Input System `1.14.0`
- Files: 3240 total, 983 C# files, 36 FBX files under `Assets/FPSDemo/Demo/Art`
- License: MIT, Copyright (c) 2025 Alper Canal
- Demo art has no separate license file. Those FBX/animation assets were left out
- Integrated runtime only: FPSDemo 240 scripts, Inventory 51, Interaction 6
- Core folder in this repo differs from Unity-Core-Utilities and was not copied, to avoid duplicate `Nexora.Core`

### Unity-Core-Utilities
- URL: https://github.com/fuchsteufelswild/Unity-Core-Utilities
- Clone: success, commit `bc27be59856dc40d571221e999fd532de9d61d65`
- Unity: `6000.0.45f1`, URP `17.0.4`
- Files: 1604 total, 667 C# files, 0 FBX/GLB/OBJ
- License: MIT, Copyright (c) 2025 Alper Canal
- Integrated: Runtime scripts (saving, pooling, input, audio, animation, procedural motion), Odin Serializer sources with Apache-2.0 file headers, EditorToolbox runtime with its MIT license
- Not integrated: demo scenes, editor toolbox, TextMesh Pro, ProjectSettings

### FPSSample
- URL: https://github.com/Unity-Technologies/FPSSample
- Clone: success, commit `c8375e7cf29cd0bcc3764b0650028a99aecb7475`, 230 MB working tree
- Unity: `2018.3.8f1`, HDRP `4.6.0-preview`, Entities `0.0.12-preview.24`
- License: Unity Companion License
- LFS: clone used `GIT_LFS_SKIP_SMUDGE=1`. `git lfs ls-files` listed 2292 LFS paths. Sample file `Death.asset` is a pointer (`version https://git-lfs.github.com/spec/v1`), not the binary
- Inspected architecture: `Ability_AutoRifle` states Idle/Fire/Reload, `CharacterBehaviours` system ordering, `NetworkObjectPool`
- Decision: do not copy HDRP/ECS/2018 code or LFS assets. Applied the patterns in EXTRACTION ZERO adapters

## Integration matrix

| Module | Source used | How integrated | Honest note |
| --- | --- | --- | --- |
| Character controller | Existing `PlayerMovementController` | Kept as the live controller | FPS Foundation character scripts are present for later prefab wiring, but Phase 1 movement was not replaced |
| Weapon system | FPS Foundation `Handhelds/Weapons` runtime + local `WeaponStateMachine` | Scripts imported; runtime state machine bound to existing weapon hooks | Demo gun prefabs/FBX not imported |
| Recoil / reload / ammo / inspect | FPS Foundation gun behaviours + `WeaponStateMachine` + existing 3P-to-1P inspect camera | Hooks drive Idle/Fire/Reload/Inspect | Inspect camera behaviour remains the Phase 1 implementation |
| Inventory and item data | FPS Foundation inventory runtime + `GridInventory` | Grid backpack added for extraction | Nexora inventory needs definitions/prefabs that were not in the runtime-only import |
| Interaction | FPS Foundation interaction runtime | Scripts imported | No demo interactable prefabs imported |
| Surface impacts / audio / VFX | FPS Foundation `Surfaces` runtime | Scripts imported | No surface VFX prefabs or audio clips imported |
| Save / pooling / input / config | Unity-Core-Utilities runtime | Scripts imported beside existing `LocalSaveManager` | Existing JSON save remains the Phase 1 save path |
| AI | FreeSurvivalZombieKit rewrite | `AdaptedZombieBrain` + distance tick scheduler | Original AI scripts were unlicensed and not copied |
| Character / enemy / weapon / environment models | Batch 1 Poly Haven / Soldier / Quaternius kept | No new models imported from the 4 repos | Zombie kit blends and FPS Foundation demo FBX lacked a clean separate asset license or were demo-only |
| Extraction / secure container / economy | New EXTRACTION ZERO scripts | Grid backpack, 2x2/3x3/3x4 secure container, death clear vs extract keep, tier 1-6 penetration config | Economy beyond extraction retention is still a later phase |

## Compatibility fixes

- asmdef GUID references rewritten to assembly names
- `UNITY_PIPELINE_URP` added for iPhone, Android, Standalone, WebGL
- Unguarded `using UnityEditor` in copied `CategoryDefinition.cs` and `CharacterAudioPlayer.cs` wrapped in `UNITY_EDITOR`
- Post-processing animation scripts already default to URP types when HDRP is absent

## What was not done

- Unity 6 Editor is not installed on this Linux VM, so the Unity project was not opened or play-tested here
- `/web` was left unchanged by this integration
