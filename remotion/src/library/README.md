# `ai-video-studio` 暖白动效零件库规范（Remotion 4.0.549）

本目录沉淀面向 `ai-video-studio` 与 V2 视频制片的可复用、确定性、暖白杂志浅色风代码动效零件与外部参考复刻组件。

## 一、默认视觉规范与安全区

- **暖白杂志浅色风**（默认采用，新零件还可选冷白或深黑）：
  - 画布暖纸底：`#FAF5EE`
  - 卡片纯白底：`#FFFFFF`（圆角 `24px–32px`，浅米描边 `#EAE0D5`，柔和阴影）
  - 深炭正文字：`#1F1F1F`（次要说明 `#5C554E`）
  - 语义强调色：清爽蓝 `#2563EB`（主推/正向/高亮）、暖橙 `#EA580C`（警示/对比/重点）
- **双画幅自适应**：每个零件通过 `useVideoConfig()` 响应 `9:16`（`1080×1920`）与 `16:9`（`1920×1080`）。
- **小红书 `9:16` 安全区红线**：竖屏构图核心内容严格避让顶部 `175px`、右侧 `148px`、底部 `420px`、左侧 `64px`。

### 选用和扩充零件

- 先按[口播速查](./RECIPES_INDEX.md)选镜头。新增 `ui-entrance` 界面登场、`camera` 倾角和景深运镜，前后对比与读数沿用 `data-viz`。数据图分类现在包含原有一件和新增四件。
- 原有六件仍用 `WARM_THEME`。新件用 `getMotionTheme(theme)` 读取配色。省略或传入未知值回到 `warm-editorial` 暖白杂志，另有 `cool-minimal` 冷淡白描、`obsidian-tech` 深黑旗舰。深色基于旗舰片配色，细边线略提亮。
- `useMotionStage` 返回安全画布、内容框和按秒计算的进度时间。横屏换成 1920×1080，改帧率时按比例调整总帧数。相册卡的高亮词应是正文中的连续文字。点阵波源与巡礼标注用 0 到 1 的横纵坐标。对比截图请用同尺寸同机位的一对，缺图或读图报错时两边一起退回演示面板。
- 默认示例按六块功能卡、三条卖点、两到三枚标注、两到三只仪表编排。换用长标题、不同长度的读数或不同数量的条目后，先逐帧确认横竖排版。详情卡的内容、数据和展示参数通过组件传参替换。
- 新零件可只传主题或部分参数。空数据列表沿用演示数据，出片前请逐项换成实测值。功能卡可用 `featured` 选重点。巡礼按标注顺序分行，自动限制坐标以避开其他标注。焦点序号从零开始，越界取最近一张。
- 对比面板按顺序配对，最多三项。数值应同单位，不能直接比较的字符串可用 `barPct` 传同一量程的百分比。外图模式不加示例读数。波形用非负基线和一次峰值模拟信号，默认峰值为基线的 2.2 倍。
- 重标图的 `points` 接受数字或 `{value, label}`，用末两点算倍率，基准为零改列首尾值，末点没有超过旧量程就按普通增长绘制。量程小于数据时扩大至能容纳读数。
- 新零件的 `meta` 须直接写字面量，含主题、封面帧、适用口播及[来源](./UPSTREAM_ATTRIBUTION.md)。在 `remotion/` 运行 `npm run sync:library` 与 `npm run generate:posters`，再到 `lab/` 运行 `npm run build`。本地工作台启动时重新扫描并更新索引。没有指定封面帧的旧件仍取第 48 帧。

## 二、四大视觉库确定性渲染硬约束（严禁违反）

为保证 M5 Pro `--gl=angle` 多并发无头渲染零抖动、同帧号两次渲染像素 100% 一致，所有零件与复刻组件必须严守以下 4 条红线：

1. **3D（`three` + `@react-three/fiber@9.8.2` + `@remotion/three`）**
   - 3D 场景必须包裹在 `<ThreeCanvas width={width} height={height}>` 内并配置清晰光源。
   - **严禁使用 `@react-three/fiber` 的 `useFrame()`**；所有位移、旋转、网格顶点变形与材质动画必须由 Remotion 的 `useCurrentFrame()` 确定性计算驱动。
   - `<Sequence>` 内嵌于 `<ThreeCanvas>` 内时必须显式声明 `layout="none"`。
   - 单条视频同一时刻避免并行挂载多个重型 3D `<ThreeCanvas>`，控制几何体面数以兼顾渲染速度与显存。
2. **GSAP（`gsap` + `@remotion/gsap`）**
   - 必须使用官方 `@remotion/gsap` 提供的 `useGsapTimeline()` 在作用域 ref 上构建暂停状态时间轴，由框架随 `useCurrentFrame()` 自动 seek。
   - **严禁调用 `timeline.play()` / `timeline.resume()`**，严禁依赖 `onComplete` 等异步回调或未设种子的 `Math.random()`。
3. **Rough.js 与手绘标注（`roughjs` + `@remotion/rough-notation` + `@remotion/paths`）**
   - 在模块级或 `useMemo` 中创建 `rough.generator()` 实例，**每个手绘图形和标注组件必须传入固定整数 `seed`**，严禁每次渲染重新随机生成草图路径导致帧闪烁。
   - 描边进度动画必须由 `useCurrentFrame()` 计算 `0..1` 进度并交由 `@remotion/paths` 的 `evolvePath()` 或 `@remotion/rough-notation` 的 `progress` 属性驱动。
4. **D3 数据可视化（`d3` + React SVG）**
   - 仅使用 D3 的数学、比例尺与布局函数（如 `scaleBand`、`scaleLinear`、`line`、`curveMonotoneX`），由 React 声明式渲染 `<svg>`。
   - **严禁使用 `d3-transition`、`d3-timer` 或直接 `d3.select()` 操纵 DOM**；优先采用“同对象原地连续变形”配合旧基准淡灰虚线残影对照。

## 三、统一导出契约

每个零件模块位于 `remotion/src/library/components/<category>/<ComponentName>.tsx`，统一导出：
- `meta: MotionComponentMeta`
- `defaultProps`
- `<ComponentName>: React.FC<Props>`

新增零件后同步在 `remotion/src/library/registry.ts` 注册，并运行 `npm run sync:library` 更新 `library/components.json`。
