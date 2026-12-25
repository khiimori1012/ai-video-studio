# AI Video Studio 协作指南

## 工作范围

- 在当前仓库内工作。先查看已有改动，只修改与任务有关的内容。
- 从 README 的本地示例开始。命令相对于仓库根目录运行，放在其他位置的资源通过配置传入。
- 示例只用虚构内容和空白配置。不得记录真实账号、密钥、本机目录、登录状态、私人录音或未公开稿件。
- 不替使用者登录、申请云端资源、产生费用、上传素材或发布作品。每项操作都需要使用者明确授权。

## 修改与检查

- 修改视频模板时，同步检查 `remotion/src/Root.tsx` 的导入、默认参数和注册项。新增动效要在 `remotion/src/library/registry.ts` 注册，再运行 `npm --prefix remotion run sync:library`。
- 按 [README](README.md) 准备依赖，运行 `python -m unittest discover -s tests -v` 和 `npm --prefix remotion run typecheck`。改动预览工作台时也运行 `npm --prefix remotion/lab run typecheck`。
- 保留第三方来源说明。对外发布前检查文件清单、提交署名和更新记录，分清本地验证与实际发布。

## 视频交付

按[剪辑手册](.agents/skills/ai-video-editing-playbook/SKILL.md)准备镜头表。只用有权使用的画面、声音和字体。一次导出一条，检查横竖屏构图、字幕、声音和手机预览。交付本地预览不代表已经获准发布。
