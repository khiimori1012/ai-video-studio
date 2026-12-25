# AI Video Studio

把中文分镜、图片、录屏和配音合成横竖两版视频。可以单独生成分镜，也可以从已有的分镜和录音开始。成片、封面、字幕和手机预览保存在本地，项目不会代你发布。

## 从示例分镜开始

在仓库根目录操作。建议使用 Python 3.12。以下命令适用于 macOS 或 Linux。

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python scripts/run_pipeline.py --mode mock --script-only --topic "本地视频剪辑示例" --job-id demo
```

打开 `outputs/demo/storyboard.json` 查看八个镜头。这一步无需密钥，也不调用在线服务。示例文案、数字和链接仅用来演示排版，使用前请换成已核实的内容。完整模拟流程默认会连接在线语音服务。

## 本地合成和动效预览

需要 FFmpeg、ffprobe、Node.js、npm、Chrome 或 Chromium，以及支持中文的字体。使用以下命令安装视频模板所需的依赖并打开预览。

```bash
npm --prefix remotion ci
npm --prefix remotion run studio
```

- `MotionLibrary` 提供 15 种动效，`MotionReproductions` 有一个演示。专题模板的原视频、录音与截图未随代码分发，使用前请提供自己的素材。
- 如需定制，复制 `config/pipeline.example.yaml` 为 `config/pipeline.yaml`，设置 `project.channel_brand` 和 `visual.font_candidates`。样板中的字体路径适用于 macOS。
- 将可用素材的副本放入 `assets/flow_inbox/`，再执行 `python scripts/run_pipeline.py --ingest-flow-inbox`。导入会移动文件并去重。
- 可选的动效工作台需先执行 `npm --prefix remotion/lab ci` 和 `npm --prefix remotion/lab run build`，再运行 `python scripts/motion_lab_server.py`，打开终端显示的本机地址。

## 可选服务和个人配置

只有用到在线服务时才需要复制 `.env.example` 为 `.env` 并填写对应项。请勿提交密钥、录音、登录记录或任务输出。在线生成、云端算力及第三方素材可能需要额外授权或费用，请先核对服务条款和预算。

- 快速模式需要安装 `google-genai` 并设置 `GEMINI_API_KEY`。也可使用系统环境变量。项目不会自动读取其他应用的登录资料。
- 云端工具从系统搜索路径或用户目录下的 `.local/bin` 查找 `colab`。先在自己的终端完成授权。运行 `python scripts/colab/run_colab_ab.py --help` 查看本地演练和云端任务的区别。不要公开登录检查输出。
- 可选的苹果芯片加速工具见 [scripts/m5pro](scripts/m5pro)，需要按各工具说明另行安装依赖。

## 开发检查

完整测试需要前述依赖、本机回环连接和 18 个独立下载的音效。首次运行以下第一条命令会联网获取音效。后续可改用 `python scripts/setup_sfx_library.py --verify-only`。缺少音效会导致两项测试失败。非默认安装的浏览器请用 `REMOTION_BROWSER_EXECUTABLE` 指定测试所用的可执行文件。

```bash
python scripts/setup_sfx_library.py
python -m unittest discover -s tests -v
npm --prefix remotion run typecheck
npm --prefix remotion/lab run typecheck
```

## 用已有素材在本机合成

复制一份 `storyboard.json`。每个镜头的 `duration_sec` 填两个相邻切点间的秒数，总时长与总音轨对齐。按镜头添加以下字段，素材路径以这份分镜所在目录为准。

```json
{
  "visual_role": "comparison",
  "visual_assets": {
    "xiaohongshu": "shots/05-vertical.mp4",
    "x": "shots/05-horizontal.mp4"
  }
}
```

- `opening` 可指定浅色开场素材，也可直接用本地暖白排版。`tool` 用真实截图或录屏，`principle` 和 `comparison` 用动图。动图交 MP4 或 MOV，截图交 PNG 或 JPEG。默认两个画幅分别等比放入各自的画面区。
- `summary` 使用 `subpoints` 显示完整步骤。缺素材的镜头使用分镜里的标题、对比数据和要点；工具镜也可以沿用旧字段 `screenshot_path`。
- 竖屏的画面区默认从 `(64, 175)` 到 `(932, 1320)`，字幕另占下方空间。两画幅共用柔白圆角底条、深炭字和蓝色重点词。横屏画面区默认从 `(88, 48)` 到 `(1832, 892)`。

素材已经按目标画幅排好标题、图表和总结时，在该镜头加 `"visual_full_frame": true`。从 `visual_assets` 取对应画幅铺满全屏，只叠安全区字幕。小红书素材用 9:16，X 素材用 16:9。全画幅素材比该镜短时，画面保持在末帧直到切镜。

```bash
python scripts/run_pipeline.py \
  --from-storyboard path/to/storyboard.json \
  --local-audio path/to/master.wav \
  --local-subtitles path/to/subtitles.srt \
  --local-output path/to/new-output
```

离线入口直接使用指定画面、总音轨和字幕。输入 AAC 格式的 `.m4a` 总音轨时，两个 1080p 原片直接封装原有 AAC 数据。手机预览照常按体积上限编码。如果分镜里已有每镜字幕时间，可以省略 `--local-subtitles`。

正式出片、Colab 本地回收和离线合成都默认使用暖白模板。旧的 `--style cinema_v2` 和 `--style tech_card` 命令也使用暖白版。3:4 封面默认用本地排版。如需指定浅色插图，在分镜的 `copy` 中填写 `xhs_cover_image_path`，路径相对于分镜文件。

正常成片时会同时生成 1080p 原片和两份手机预览。给已有成片补预览时，目录中需有 `xiaohongshu_9x16.mp4` 和 `x_16x9.mp4`。

```bash
python scripts/run_pipeline.py --preview-from path/to/masters \
  --preview-output path/to/previews
```

预览名为 `preview_xiaohongshu_9x16.mp4` 和 `preview_x_16x9.mp4`，均为 720p，每份最多 5,000,000 字节。省略 `--preview-output` 时，预览与原片放在同一目录。

## 参考与许可

请参阅[剪辑手册](.agents/skills/ai-video-editing-playbook/SKILL.md)和[动效索引](remotion/src/library/RECIPES_INDEX.md)。
本项目原创代码采用 [MIT 许可](LICENSE)。第三方工具、参考资料和素材沿用各自的授权条件。

- [动效来源与授权](remotion/src/library/UPSTREAM_ATTRIBUTION.md)记录了借鉴的镜头手法和原作者。
- 随附的 [Remotion 技能文档](https://github.com/remotion-dev/skills)来自上游项目，文档检索示例及本机路径已改为占位示例。使用前请查看 [Remotion 许可说明](https://www.remotion.dev/docs/license)。
