# 按口播选动效

先找这句话在讲什么，再点零件名看用法。每个零件都能预览横屏和竖屏。示例中的数字只演示动作，出片前换成有依据的读数。

## 圈重点、讲步骤和看产品

口播说到 | 选这个零件 | 动作卡在哪里
---|---|---
我要强调一个结论 | [手绘圈注高亮](./components/annotation/RoughHighlightCallout.tsx) | 让荧光笔落在关键词上
这几项要逐一确认 | [手绘要点勾选卡](./components/annotation/RoughSketchCard.tsx) | 按口播顺序打勾
还有几项并列变化 | [多卡弹性交错弹入](./components/typography/GsapStaggerReveal.tsx) | 一张卡承接一个短句
点这里，会发生什么 | [模拟光标点击与代码同步高亮](./components/ui-interaction/MockCursorCodeSync.tsx) | 先指位置，再亮出对应内容
先看基线，再看变化 | [原地变形柱状数据图](./components/data-viz/D3MorphMetricChart.tsx) | 同一组柱子原地升降
先看看产品长什么样 | [暖白磨砂立体悬浮卡片舞台](./components/three-3d/ThreeWarmFloatingStage.tsx) | 用缓慢起伏带出产品层次

## 展示功能、范围和价格

口播说到 | 选这个零件 | 动作卡在哪里
---|---|---
有哪些功能 | [整墙模块原位点亮](./components/ui-entrance/BentoWallLightup.tsx) | 让六个模块按讲解次序亮起
从一处传到全屋 | [点阵波纹扩散上电](./components/ui-entrance/RadialPulseGrid.tsx) | 以发送点为起点，让节点依次响应
主机比价，收费变免费 | [详情比价卡逐字段装配](./components/ui-entrance/ProgressiveSpecCard.tsx) | 先看旧价，再亮出新价和关键卖点

## 逛界面和选方案

口播说到 | 选这个零件 | 动作卡在哪里
---|---|---
后台界面巡礼 | [倾角界面掠过贴落](./components/camera/PerspectiveUiGlide.tsx) | 让注解贴在正在讲的区域
比较之后选哪一款 | [多层视差景深焦点推进](./components/camera/MultiplaneDepthStage.tsx) | 把要推荐的方案推到中央

## 看变化、查异常和读结果

口播说到 | 选这个零件 | 动作卡在哪里
---|---|---
优化前后对比 | [前后对比滑块拉幕](./components/data-viz/BeforeAfterScrub.tsx) | 两张截图使用同一机位，快甩后回扫
刚才突然卡了 | [实时波形流线尖峰告警](./components/data-viz/LiveOscilloscopeSpike.tsx) | 让尖峰对准出问题的那一刻
性能爆表，超过原刻度 | [折线爆表冲顶与轴重标](./components/data-viz/AxisShockGrowth.tsx) | 先冲顶后换刻度，标出实际倍数
跑分揭晓 | [仪表盘满弧自检读数](./components/data-viz/GaugeSelftestReadout.tsx) | 指针回摆到真值时读出结果

前六件沿用暖白。后九件默认暖白杂志，也可选冷淡白描或深黑旗舰。先切好画幅和配色，检查竖屏避让框，再复制复用提示词。
