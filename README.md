# STORMWAKE 2.0（迁移中）

开放海域的海盗冒险游戏：港口小镇、钓鱼、航海、船员与海战、航程任务、海怪泰坦、深渊潜艇、陆地远征与地下王国。

> **状态：** 正在从自研 WebGPU 引擎迁移到 **three.js r187 `WebGPURenderer` + TSL**，并压缩资源。
> 迁移期间 `main` 分支按阶段逐步恢复玩法。完整的旧版 V86 永久保存在标签 [`v86-legacy`](https://github.com/shangmomo/STORMWAKE/tree/v86-legacy) 和分支 `legacy/v86` 中。

## 在线游玩

GitHub Pages：<https://shangmomo.github.io/STORMWAKE/>（需要支持 WebGPU 的 Chrome/Edge，不支持时自动回退到 WebGL2）

## 本地开发

```bash
npm install
npm run dev        # 开发服务器
npm run build      # 生产构建，输出到 dist/
npm run check:size # 体积预算检查
```

## 体积预算（CI 强制检查）

| 项目 | 预算 |
|---|---|
| 资源总量 | ≤ 80 MB |
| 进入游戏前需下载 | ≤ 20 MB（各区域按需懒加载） |
| 单个模型 | ≤ 6 MB（Meshopt + KTX2 压缩） |
| JS 代码（gzip 后） | ≤ 1.5 MB |

## 迁移阶段

| 阶段 | 内容 | 状态 |
|---|---|---|
| P0 | 仓库清理、CI、Pages 部署 | 进行中 |
| P1 | 云端资源压缩管线 | 待开始 |
| P2 | three.js 引擎底座（状态机、系统注册表、i18n、存档） | 待开始 |
| P3 | 海洋与水体（TSL FFT） | 待开始 |
| P4 | 天空、光照与后处理 | 待开始 |
| P5 | 海岛世界 | 待开始 |
| P6 | 角色、船只与航行 | 待开始 |
| P7 | 钓鱼、经济与海岛生活 | 待开始 |
| P8 | 航程任务与海上事件 | 待开始 |
| P9 | 海怪与深渊 | 待开始 |
| P10 | 陆地冒险与地下王国 | 待开始 |
| P11 | UI/UX、引导、伙伴与音频 | 待开始 |
| P12 | 性能与体积终检 | 待开始 |
| P13 | 联机（可选） | 待定 |

## 开源与署名

代码采用 MIT 协议（见 `LICENSE`）。基于 Dan Greenheck 的 [Tidewater](https://github.com/dgreenheck/tidewater)（MIT）。第三方资源的署名见 [`CREDITS.md`](CREDITS.md)。
