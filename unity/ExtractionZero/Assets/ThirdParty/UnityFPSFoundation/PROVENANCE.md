# Unity-FPS-Foundation provenance

- Source: https://github.com/fuchsteufelswild/Unity-FPS-Foundation
- Commit: `061da7c76651a630afa3e552e9f20be69b806f8d`
- License: MIT, Copyright (c) 2025 Alper Canal
- Copied runtime only:
  - `Assets/FPSDemo/Scripts/Runtime` (240 C# files): character, weapons, recoil, reload, ammo, surfaces
  - `Assets/InventorySystem/Scripts/Runtime` (51 C# files)
  - `Assets/InteractionSystem/Scripts/Runtime` (6 C# files)
- Not copied: `Assets/FPSDemo/Demo` FBX/animation art (no separate asset license beyond the repo MIT claim; treated as unclear demo art), scenes, TextMesh Pro, Core duplicate (Core comes from Unity-Core-Utilities), ProjectSettings
- Local fix: `CharacterAudioPlayer.cs` editor using guarded with `UNITY_EDITOR`
