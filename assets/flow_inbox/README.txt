将有权使用的视频、封面和音乐的副本放在这个目录。
在仓库根目录运行 python scripts/run_pipeline.py --ingest-flow-inbox。
程序会把素材移动到 assets/flow_vault/，按类型分类并去重。
轮换间隔可在 config/pipeline.yaml 中调整。请另外保存原始文件。
