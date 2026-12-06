# STORMWAKE 2.0（风暴航迹）

基于 **three.js r187 `WebGPURenderer` + TSL**（支持自动回退 WebGL2）重构的开放海域 3D 海盗冒险游戏：港口小镇、3D 垂钓与经济系统、风帆物理与海战、7 条航程任务与海上世界事件、6 只深海巨兽、鹦鹉螺号深渊潜艇、陆地探险、地下暗湖与深界三厅地宫。

> 完整的旧版 V86 永久保存在标签 [`v86-legacy`](https://github.com/shangmomo/STORMWAKE/tree/v86-legacy) 和分支 `legacy/v86` 中。

## 在线游玩

GitHub Pages：<https://shangmomo.github.io/STORMWAKE/>（推荐使用支持 WebGPU 的 Chrome/Edge，不支持时自动回退 WebGL2）

## 核心操作

| 按键 | 功能 |
|---|---|
| `WASD` | 步行 / 游泳 / 掌舵升降帆与转向 / 潜艇推进转向 |
| `Shift` / `Space` | 奔跑 / 跳跃 / 起抛锚 / 潜艇下潜与上浮 |
| `E` | 上下文交互（掌舵、登船、老乔鱼市、玛塔船坞、小屋、矿井升降梯、潜艇、传送门） |
| `R` + `左键` | 取出钓竿，按住左键蓄力抛竿、咬钩提竿与张力遛鱼 |
| `左键`（未持竿） | 陆地燧发枪战斗 / 舰炮齐射 / 潜艇声呐鱼雷 |
| `M` / `J` / `I` | 风暴海图 / 航海日志（含大副向导） / 背包与鱼类图鉴 |
| `V` / `Esc` | 切换第一/第三人称视角 / 暂停与设置（中英切换、画质、音量） |

## 本地开发

```bash
npm install
npm run dev        # 启动开发服务器
npm test           # 运行全部单元测试（29/29）
npm run build      # 生产构建，输出到 dist/
npm run check:size # 体积预算检查
```

## 体积预算与实测（CI 强制检查）

| 项目 | 预算 | 当前实测 |
|---|---|---|
| 资源总量（`public/assets/`） | ≤ 80 MB | **68.39 MB**（较旧版 424.32 MB 缩减 **84%**） |
| 首次进入需下载 | ≤ 20 MB | **< 1 MB**（核心 JS+WASM；巨兽/潜艇/陆地模型按距离懒加载） |
| 单个模型最大体积 | ≤ 6 MB | **4.42 MB**（全部 GLB 经 Meshopt + KTX2 压缩） |
| JS 代码（gzip 后） | ≤ 1.5 MB | **~0.45 MB** |

## 架构重构里程碑

| 阶段 | 内容 | 状态 |
|---|---|---|
| P0 | 仓库清理、标签归档、CI 与 Pages 部署管线 | ✅ 已完成 |
| P1 | 云端 GitHub Actions 资源压缩管线（Meshopt + KTX2 + Opus） | ✅ 已完成 |
| P2 | three.js r187 WebGPU 引擎底座（状态机、系统注册表、存档、i18n） | ✅ 已完成 |
| P3 | GPU Stockham FFT 海洋（3 级联 JONSWAP + 折射/吸收/焦散 + WebGL2 回退） | ✅ 已完成 |
| P4 | 天空散射、24 分钟昼夜星空、5 档天气、雨幕与闪电、GTAO/Bloom | ✅ 已完成 |
| P5 | 2048×2048 火山海岛、港口栈桥、海盗村落、植被、珊瑚礁与海湾生态 | ✅ 已完成 |
| P6 | 船长控制器、统一船只物理与浮力、舰炮弹道、敌方海盗船与 HUD | ✅ 已完成 |
| P7 | 3D 垂钓与张力小游戏、老乔鱼市、玛塔船坞、小屋装潢、海图与图鉴 | ✅ 已完成 |
| P8 | 7 条模块化航程任务、航海日志、幽灵战舰、海上漩涡与漂流物资 | ✅ 已完成 |
| P9 | 6 只按需懒加载深海巨兽 + 鹦鹉螺号潜艇、深渊海沟与深海魔鲸 | ✅ 已完成 |
| P10 | 陆地远征（灯塔/海盗营地/化石谷霸王龙/野生动物）+ 地下暗湖与深界三厅地宫 | ✅ 已完成 |
| P11 | WebAudio 海洋音效、线性新手启航指引、离线大副巴纳比向导与 UI 打磨 | ✅ 已完成 |
| P12 | 体积/性能终检、测试覆盖与文档收尾 | ✅ 已完成 |
| P13 | 多人联机（可选后续扩展） | 待定 |

## 开源与署名

代码采用 MIT 协议（见 `LICENSE`）。基于 Dan Greenheck 的 [Tidewater](https://github.com/dgreenheck/tidewater)（MIT），海洋 FFT 计算管线参考 [iodiot/webgpu-ocean](https://github.com/iodiot/webgpu-ocean)（MIT），渲染使用 [three.js](https://threejs.org/)（MIT）。完整第三方开源项目与美术音效署名见 [`CREDITS.md`](CREDITS.md)。
