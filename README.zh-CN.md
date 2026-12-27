# EXTRACTION ZERO / 零号撤离

离线写实 3D 军事撤离射击。本仓库包含：

1. 可玩的 3D 网页客户端（`/web`，Vite + TypeScript + Three.js）
2. Unity 6 URP iOS/iPadOS 工程（`/unity/ExtractionZero`）
3. 共享 JSON 数据（`/shared/data`）
4. GitHub Pages 与可选 `.ipa` 导出工作流

英文说明见 [README.md](README.md)。

## 当前可玩循环

- 商业主菜单：开始突袭、继续、仓库、装备/战备、商人、任务、枪匠/皮肤、设置、退出
- 五张突袭地图、16 人 AI 名册、网格背包、安全箱、多撤离点
- 网格仓库、九个装备槽、四名商人、任务、成长、八类武器、枪匠与离线皮肤
- 可进入的军事建筑室内、室内外光照过渡、瞭望塔高差、远景地标、天气粒子、风声与脚步环境音
- 正式战术 HUD：生命、护甲、体力、弹药、射击模式、当前武器、小地图开关、搜索提示、撤离倒计时
- 带版本号与校验和的离线存档、备份恢复、突袭中刷新按阵亡结算、幂等结算 ID
- 低/中/高画质会实际改变像素比、阴影、视距、动态光、植被、天气密度和 AI 更新频率

## 运行网页版

```bash
cd web
npm install
npm run dev
```

构建与测试：

```bash
cd web
npm run build
npx playwright test
npm run preview -- --host 127.0.0.1 --port 4173
npm run test:phase5
```

桌面：WASD 移动，鼠标视角，左键开火，右键瞄准，R 换弹，F 搜索/检视，V 切换视角，Tab 背包，M 小地图，Esc 设置。

iPad / 移动端：左侧摇杆、右侧视角、可自定义按键、陀螺仪关闭/始终/仅开镜。

## Unity 6 工程

1. 安装 Unity 6 `6000.0.32f1` 与 iOS Build Support。
2. 打开 `unity/ExtractionZero`。
3. 打开 `Assets/Scenes/CombatSlice.unity`，或运行 **Extraction Zero → Generate Combat Slice Scene**。
4. iPad `.ipa` 流程见 [docs/IOS_BUILD_GUIDE.md](docs/IOS_BUILD_GUIDE.md)。

本 Linux 云主机无法编译 Unity Editor，也无法测量实体 iPad 10 帧率。这些项目在 Mac + Unity 6 + 真机验证前均未核实。

## 当前限制

- 网页客户端是本环境中已验证可玩的版本。
- 环境、菜单、HUD、存档与 iPad 性能相关的 Unity C# 已写入工程，但此处未运行 Editor 编译。
- 实体 iPad 10（A14）帧率、发热与 ASTC 导入结果需要真机和 Unity Editor。
- 详见 [docs/PHASE5_FINAL_TEST_REPORT.md](docs/PHASE5_FINAL_TEST_REPORT.md)。
