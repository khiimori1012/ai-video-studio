import React, {Suspense, lazy, useEffect, useRef, useState} from 'react';
import {
  type ItemStatus,
  type ReferenceCatalogItem,
  type ReproductionOption,
  STATUS_LABELS,
} from '../types';
import {PlayerErrorBoundary} from './ErrorBoundary';
import {SafeZoneOverlay} from './SafeZoneOverlay';

const LazyRemotionPlayer = lazy(() => import('./LazyRemotionPlayer'));

const ALLOWED_UPLOAD_EXTS = ['.mp4', '.mov', '.png', '.jpg', '.jpeg', '.webp'];
const MAX_FILE_BYTES = 500 * 1024 * 1024;
const FORMAT_ERROR_MSG = '仅支持常见视频（MP4/MOV）或图片（PNG/JPG/WebP），单个不超过 500MB';
const BACKEND_STAGES = ['解析', '下载', '抽帧', '建档'];

interface ReferencesSectionProps {
  copyrightNotice: string;
  references: ReferenceCatalogItem[];
  reproductionOptions: ReproductionOption[];
  searchQuery: string;
  onRefresh: () => Promise<void>;
  onSaveReference: (
    id: string,
    payload: {
      rating?: number | null;
      status?: ItemStatus;
      notes?: string;
      reproductionComponentId?: string | null;
    },
  ) => Promise<boolean>;
  onShowToast: (msg: string) => void;
  onCopyText: (text: string, key: string) => void;
  copiedKey: string | null;
  onResetSearch: () => void;
}

interface JobStatusResponse {
  state?: 'running' | 'done' | 'error';
  stage?: string;
  result?: {id?: string; ok?: boolean};
  error_code?: string;
  platform?: string;
  message?: string;
}

async function pollImportJob(
  jobId: string,
  onStage: (stage: string) => void,
): Promise<JobStatusResponse> {
  for (;;) {
    const resp = await fetch(`/api/jobs/${encodeURIComponent(jobId)}`, {cache: 'no-store'});
    const data: JobStatusResponse = await resp.json();
    if (data.stage) {
      onStage(data.stage);
    }
    if (data.state === 'done' || data.state === 'error') {
      return data;
    }
    await new Promise((resolve) => window.setTimeout(resolve, 350));
  }
}

export const ReferencesSection: React.FC<ReferencesSectionProps> = ({
  copyrightNotice,
  references,
  reproductionOptions,
  searchQuery,
  onRefresh,
  onSaveReference,
  onShowToast,
  onCopyText,
  copiedKey,
  onResetSearch,
}) => {
  const [urlInput, setUrlInput] = useState('');
  const [importNote, setImportNote] = useState('');
  const [importingUrl, setImportingUrl] = useState(false);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [backendStage, setBackendStage] = useState<string>('解析');
  const [dragActive, setDragActive] = useState(false);
  const [authWarning, setAuthWarning] = useState<{platform: string; message: string} | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [leftTab, setLeftTab] = useState<'media' | 'contact' | 'brief'>('media');
  const [reproRatio, setReproRatio] = useState<'9:16' | '16:9'>('9:16');
  const [reproSafeZone, setReproSafeZone] = useState(false);

  const [editRating, setEditRating] = useState<number | null>(null);
  const [editNotes, setEditNotes] = useState('');
  const [editReproId, setEditReproId] = useState<string>('');
  const [savingMeta, setSavingMeta] = useState(false);
  const [promoting, setPromoting] = useState(false);
  const [extractPromptModal, setExtractPromptModal] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const filteredRefs = references.filter((ref) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.trim().toLowerCase();
    return (
      ref.title.toLowerCase().includes(q) ||
      ref.id.toLowerCase().includes(q) ||
      ref.platform.toLowerCase().includes(q) ||
      (ref.notes || '').toLowerCase().includes(q)
    );
  });

  useEffect(() => {
    if (filteredRefs.length === 0) {
      setSelectedId(null);
      return;
    }
    if (!selectedId || !filteredRefs.some((r) => r.id === selectedId)) {
      setSelectedId(filteredRefs[0].id);
    }
  }, [filteredRefs, selectedId]);

  const activeRef = filteredRefs.find((r) => r.id === selectedId) || null;

  useEffect(() => {
    if (!activeRef) return;
    setEditRating(activeRef.rating);
    setEditNotes(activeRef.notes || '');
    setEditReproId(activeRef.reproductionComponentId || '');
  }, [activeRef?.id, activeRef?.reproductionComponentId, activeRef?.notes, activeRef?.rating]);

  useEffect(() => {
    if (!extractPromptModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setExtractPromptModal(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [extractPromptModal]);

  const handleImportErrorPayload = (data: {
    error_code?: string;
    platform?: string;
    message?: string;
  }) => {
    if (data.error_code === 'PLATFORM_AUTH_REQUIRED') {
      setAuthWarning({
        platform: data.platform || '',
        message:
          data.message ||
          '该平台当前拦截免登录抓取，请改用右侧【导入本地视频/设计图】直接拖入文件，或配置本机 config/local_cookies.txt（0600 权限）后重试。',
      });
    } else {
      setUploadError(data.message || '解析下载失败，请改用本地文件导入。');
    }
  };

  const handleUrlImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!urlInput.trim() || importingUrl || uploadingFile) return;
    setAuthWarning(null);
    setUploadError(null);
    setImportingUrl(true);
    setBackendStage('解析');

    try {
      const resp = await fetch('/api/references/import', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Prefer: 'respond-async',
        },
        body: JSON.stringify({
          url: urlInput.trim(),
          note: importNote.trim(),
        }),
      });
      const data = await resp.json();

      let finalId: string | undefined;
      if (resp.status === 202 && data.job) {
        const settled = await pollImportJob(data.job, setBackendStage);
        if (settled.state === 'error') {
          handleImportErrorPayload(settled);
          return;
        }
        finalId = settled.result?.id;
      } else if (!resp.ok || data.ok === false) {
        handleImportErrorPayload(data);
        return;
      } else {
        finalId = data.id;
      }

      setUrlInput('');
      setImportNote('');
      await onRefresh();
      if (finalId) {
        setSelectedId(finalId);
        setLeftTab('contact');
      }
      onShowToast('参考视频已下载抽帧并归档');
    } catch {
      setUploadError('保存失败：本地服务未连接，请检查脚本是否运行');
    } finally {
      setImportingUrl(false);
    }
  };

  const handleUploadLocalFile = async (file: File) => {
    if (importingUrl || uploadingFile) return;
    setAuthWarning(null);
    setUploadError(null);

    const lowerName = file.name.toLowerCase();
    const validExt = ALLOWED_UPLOAD_EXTS.some((ext) => lowerName.endsWith(ext));
    if (!validExt || file.size <= 0 || file.size > MAX_FILE_BYTES) {
      setUploadError(FORMAT_ERROR_MSG);
      return;
    }

    setUploadingFile(true);
    setBackendStage('解析');
    try {
      const form = new FormData();
      form.append('file', file);
      if (importNote.trim()) {
        form.append('note', importNote.trim());
      }
      const resp = await fetch('/api/references/import', {
        method: 'POST',
        headers: {Prefer: 'respond-async'},
        body: form,
      });
      const data = await resp.json();
      let finalId: string | undefined;
      if (resp.status === 202 && data.job) {
        const settled = await pollImportJob(data.job, setBackendStage);
        if (settled.state === 'error') {
          setUploadError(settled.message || FORMAT_ERROR_MSG);
          return;
        }
        finalId = settled.result?.id;
      } else if (!resp.ok || data.ok === false) {
        setUploadError(data.message || FORMAT_ERROR_MSG);
        return;
      } else {
        finalId = data.id;
      }

      setImportNote('');
      await onRefresh();
      if (finalId) {
        setSelectedId(finalId);
        setLeftTab('media');
      }
      onShowToast('本地参考素材已抽帧归档');
    } catch {
      setUploadError('上传失败：本地服务未连接，请检查脚本是否运行');
    } finally {
      setUploadingFile(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleLinkReproChange = async (newCompId: string) => {
    setEditReproId(newCompId);
    if (!activeRef) return;
    setSavingMeta(true);
    try {
      const ok = await onSaveReference(activeRef.id, {
        reproductionComponentId: newCompId || null,
      });
      if (!ok) {
        setEditReproId(activeRef.reproductionComponentId || '');
      }
    } finally {
      setSavingMeta(false);
    }
  };

  const handleSaveRefMeta = async () => {
    if (!activeRef || savingMeta) return;
    setSavingMeta(true);
    try {
      await onSaveReference(activeRef.id, {
        rating: editRating,
        notes: editNotes,
        reproductionComponentId: editReproId || null,
      });
    } finally {
      setSavingMeta(false);
    }
  };

  // Promote is strictly gated by backend-confirmed link state & executes atomically in one request
  const confirmedReproId = activeRef?.reproductionComponentId || '';
  const canPromote =
    Boolean(activeRef) &&
    Boolean(confirmedReproId) &&
    confirmedReproId === editReproId &&
    !savingMeta &&
    !promoting;

  const handlePromote = async (mode: 'archive' | 'extract') => {
    if (!activeRef || !canPromote) return;
    setPromoting(true);
    setUploadError(null);
    try {
      const resp = await fetch(`/api/references/${encodeURIComponent(activeRef.id)}/promote`, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          mode,
          reproductionComponentId: confirmedReproId,
          notes: editNotes,
          rating: editRating,
        }),
      });
      const data = await resp.json();
      if (!resp.ok || data.ok === false) {
        setUploadError(data.message || '入库失败，请检查关联状态');
        return;
      }
      await onRefresh();
      onShowToast(data.message || '已入库并更新 Agent 索引');
      if (mode === 'extract' && data.extractPrompt) {
        setExtractPromptModal(data.extractPrompt);
      }
    } catch {
      setUploadError('保存失败：本地服务未连接，请检查脚本是否运行');
    } finally {
      setPromoting(false);
    }
  };

  const activeStageIdx = Math.max(0, BACKEND_STAGES.indexOf(backendStage));
  const copyBriefKey = activeRef ? `ref-brief-${activeRef.id}` : 'ref-brief';
  const busyImporting = importingUrl || uploadingFile;

  return (
    <div className="references-section" data-testid="references-section">
      {/* Mandatory Copyright Redline Banner */}
      <div className="copyright-banner" data-testid="copyright-banner">
        <span className="copyright-icon">⚠️</span>
        <span>
          <strong>版权提示：</strong>
          {copyrightNotice || '仅复刻动效规律与视觉结构，严禁搬运原片文案、Logo、画面与配乐'}
        </span>
      </div>

      {/* Top Import Workbench: URL paste + Local file dropzone */}
      <div className="import-grid">
        <form className="import-url-card" onSubmit={handleUrlImport}>
          <div className="import-card-title">粘贴外链一键下载与加密抽帧</div>
          <p className="import-card-sub">
            支持 YouTube / X / B站 / 抖音 / 小红书链接或整段分享文案（前 3 秒每 0.5s 抽帧，3 秒后每秒抽帧）
          </p>
          <div className="import-input-row">
            <input
              type="text"
              data-testid="ref-url-input"
              className="warm-input"
              value={urlInput}
              disabled={busyImporting}
              placeholder="粘贴 YouTube / X / B站 / 抖音 / 小红书 链接或分享文案..."
              onChange={(e) => setUrlInput(e.target.value)}
            />
            <button
              type="submit"
              data-testid="ref-url-submit"
              className="btn btn-primary"
              disabled={!urlInput.trim() || busyImporting}
            >
              {importingUrl ? (
                <span className="spinner-inline">
                  <span className="spinner-dot" />
                  正在{backendStage}…
                </span>
              ) : (
                '开始下载归档'
              )}
            </button>
          </div>
          <input
            type="text"
            className="warm-input warm-input-sm"
            value={importNote}
            disabled={busyImporting}
            placeholder="可选备注：写下看中了哪段运镜、转场或排版节奏..."
            onChange={(e) => setImportNote(e.target.value)}
          />

          {busyImporting && (
            <div className="stage-stepper" data-testid="import-stepper">
              {BACKEND_STAGES.map((stage, i) => (
                <span
                  key={stage}
                  className={`stage-chip ${
                    i < activeStageIdx ? 'done' : i === activeStageIdx ? 'current' : ''
                  }`}
                >
                  {i < activeStageIdx ? '✓ ' : i === activeStageIdx ? '● ' : ''}
                  {stage}
                </span>
              ))}
            </div>
          )}
        </form>

        <div
          className={`import-dropzone ${dragActive ? 'drag-over' : ''}`}
          data-testid="local-upload-dropzone"
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragActive(false);
            const file = e.dataTransfer.files?.[0];
            if (file) void handleUploadLocalFile(file);
          }}
          onClick={() => !busyImporting && fileInputRef.current?.click()}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".mp4,.mov,.png,.jpg,.jpeg,.webp"
            style={{display: 'none'}}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleUploadLocalFile(file);
            }}
          />
          <div className="dropzone-icon">📁</div>
          <div className="dropzone-title">
            {uploadingFile ? `正在${backendStage}本地素材…` : '导入本地视频 / 设计图'}
          </div>
          <div className="dropzone-hint">
            拖拽或点击选择 MP4 / MOV / PNG / JPG / WebP（单个 ≤ 500MB）
          </div>
        </div>
      </div>

      {/* Warm Amber Guidance Card on Douyin/XHS Anti-Bot Block */}
      {authWarning && (
        <div className="amber-warning-card" data-testid="amber-auth-warning" role="status">
          <div className="amber-warning-head">
            <strong>需要改用本地导入或配置本机 Cookie</strong>
            <button type="button" className="link-btn" onClick={() => setAuthWarning(null)}>
              关闭提示
            </button>
          </div>
          <p>{authWarning.message}</p>
        </div>
      )}

      {uploadError && (
        <div className="inline-error-banner" data-testid="ref-upload-error" role="alert">
          <span>{uploadError}</span>
          <button type="button" className="link-btn" onClick={() => setUploadError(null)}>
            关闭
          </button>
        </div>
      )}

      {/* References Strip + Split-View Comparison Stage */}
      {filteredRefs.length === 0 ? (
        <div className="empty-state-card" data-testid="empty-filter-state">
          <div className="empty-state-title">
            {references.length === 0 ? '暂无外部参考档案' : '当前筛选条件下暂无条目'}
          </div>
          <p className="empty-state-desc">
            {references.length === 0
              ? '粘贴上方 YouTube / B站 / X 链接，或拖入本地参考视频/设计图即可自动抽帧建档。'
              : '试试清空搜索关键词查看全部参考档案。'}
          </p>
          {references.length > 0 && (
            <button type="button" className="btn btn-primary" onClick={onResetSearch}>
              重置筛选
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="ref-list-strip">
            {filteredRefs.map((ref) => (
              <button
                key={ref.id}
                type="button"
                data-testid={`ref-item-${ref.id}`}
                className={`ref-chip-card ${ref.id === selectedId ? 'selected' : ''}`}
                onClick={() => setSelectedId(ref.id)}
              >
                <div className="ref-chip-top">
                  <span className="engine-pill">{ref.platform}</span>
                  <span className={`status-pill status-${ref.status}`}>
                    {STATUS_LABELS[ref.workflow] || STATUS_LABELS[ref.status] || ref.status}
                  </span>
                </div>
                <div className="ref-chip-title">{ref.title}</div>
                <div className="ref-chip-meta">
                  {ref.mediaType === 'video' && ref.durationSec ? `${ref.durationSec}s · ` : '静态图 · '}
                  {ref.framesCount} 帧
                  {ref.reproductionComponentId ? ' · 已关联复刻' : ' · 待关联复刻'}
                </div>
              </button>
            ))}
          </div>

          {activeRef && (
            <section className="split-compare-shell" data-testid="split-compare-panel">
              <div className="split-compare-header">
                <div>
                  <h3 className="split-title">原片 vs Remotion 复刻双栏对比 · {activeRef.title}</h3>
                  <div className="split-meta">
                    档案：{activeRef.id} · 规格：{activeRef.width || '?'}×{activeRef.height || '?'} · 抽帧：
                    {activeRef.frameSchedule}（共 {activeRef.framesCount} 帧）
                  </div>
                </div>
                <div className="split-header-actions">
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => onCopyText(activeRef.reproBrief || activeRef.reproBriefPath, copyBriefKey)}
                  >
                    {copiedKey === copyBriefKey ? '已复制 ✓' : '复制复刻任务卡给V2'}
                  </button>
                </div>
              </div>

              <div className="split-compare-grid">
                {/* Left Pane: Reference Media / Contact Sheet / Brief */}
                <div className="compare-pane">
                  <div className="pane-toolbar">
                    <span className="pane-badge">左栏 · 参考原片与抽帧</span>
                    <div className="segmented-group">
                      <button
                        type="button"
                        className={`seg-btn ${leftTab === 'media' ? 'active' : ''}`}
                        onClick={() => setLeftTab('media')}
                      >
                        原片预览
                      </button>
                      <button
                        type="button"
                        className={`seg-btn ${leftTab === 'contact' ? 'active' : ''}`}
                        onClick={() => setLeftTab('contact')}
                      >
                        关键帧联系表
                      </button>
                      <button
                        type="button"
                        className={`seg-btn ${leftTab === 'brief' ? 'active' : ''}`}
                        onClick={() => setLeftTab('brief')}
                      >
                        复刻任务卡
                      </button>
                    </div>
                  </div>

                  <div className="pane-stage">
                    {leftTab === 'media' && activeRef.mediaUrl ? (
                      activeRef.mediaType === 'video' ? (
                        <video
                          key={activeRef.mediaUrl}
                          src={activeRef.mediaUrl}
                          controls
                          playsInline
                          preload="metadata"
                          className="pane-video"
                        />
                      ) : (
                        <img src={activeRef.mediaUrl} alt={activeRef.title} className="pane-img" />
                      )
                    ) : leftTab === 'contact' && activeRef.contactSheetUrl ? (
                      <img
                        src={activeRef.contactSheetUrl}
                        alt={`${activeRef.title} 关键帧联系表`}
                        className="pane-img-scroll"
                      />
                    ) : (
                      <pre className="pane-brief-pre">{activeRef.reproBrief || '暂无复刻任务书内容'}</pre>
                    )}
                  </div>
                </div>

                {/* Right Pane: Remotion Reproduction Player (Lazy Loaded) */}
                <div className="compare-pane">
                  <div className="pane-toolbar">
                    <span className="pane-badge pane-badge-blue">右栏 · Remotion 复刻 Player</span>
                    <div className="pane-controls-inline">
                      <select
                        data-testid="repro-component-select"
                        className="warm-select"
                        value={editReproId}
                        disabled={savingMeta}
                        onChange={(e) => void handleLinkReproChange(e.target.value)}
                      >
                        <option value="">-- 请选择关联的复刻组件 --</option>
                        {reproductionOptions.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            {opt.name} ({opt.id})
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        className={`seg-btn ${reproRatio === '9:16' ? 'active' : ''}`}
                        onClick={() => setReproRatio('9:16')}
                      >
                        9:16
                      </button>
                      <button
                        type="button"
                        className={`seg-btn ${reproRatio === '16:9' ? 'active' : ''}`}
                        onClick={() => {
                          setReproRatio('16:9');
                          setReproSafeZone(false);
                        }}
                      >
                        16:9
                      </button>
                      <label className="safezone-toggle compact">
                        <input
                          type="checkbox"
                          checked={reproSafeZone}
                          disabled={reproRatio !== '9:16'}
                          onChange={(e) => setReproSafeZone(e.target.checked)}
                        />
                        <span>安全区</span>
                      </label>
                    </div>
                  </div>

                  <div className={`pane-stage ${reproRatio === '9:16' ? 'pane-stage-portrait' : ''}`}>
                    {confirmedReproId ? (
                      <div className="pane-player-wrap">
                        <PlayerErrorBoundary label={confirmedReproId}>
                          <Suspense
                            fallback={
                              <div className="player-loading-stage">
                                <span className="player-loading-pill">正在载入复刻播放器…</span>
                              </div>
                            }
                          >
                            <LazyRemotionPlayer
                              componentId={confirmedReproId}
                              ratio={reproRatio}
                              initialFrame={54}
                              controls
                              loop
                            />
                          </Suspense>
                        </PlayerErrorBoundary>
                        <SafeZoneOverlay visible={reproSafeZone} ratio={reproRatio} />
                      </div>
                    ) : (
                      <div className="unlinked-placeholder">
                        <div className="unlinked-icon">🧩</div>
                        <div className="unlinked-title">尚未关联 Remotion 复刻组件</div>
                        <p>
                          请在右上角下拉菜单选择已复刻组件（例如示例组件「暖白丝带波纹复刻演示」），或复制左侧复刻任务卡交给 V2 制片完成 1:1 原创重写。
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Bottom Notes + Atomic Promote Actions */}
              <div className="split-footer">
                <div className="split-notes-area">
                  <div className="star-row compact">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        className={`star-btn ${editRating !== null && star <= editRating ? 'filled' : ''}`}
                        onClick={() => setEditRating(star)}
                      >
                        ★{star}
                      </button>
                    ))}
                  </div>
                  <input
                    type="text"
                    className="warm-input"
                    value={editNotes}
                    placeholder="填写对比微调意见（如曲线阻尼、色板、入场延迟等）..."
                    onChange={(e) => setEditNotes(e.target.value)}
                  />
                  <button
                    type="button"
                    className="btn btn-outline"
                    disabled={savingMeta}
                    onClick={() => void handleSaveRefMeta()}
                  >
                    {savingMeta ? 'saving...' : '保存微调意见'}
                  </button>
                </div>

                <div className="split-promote-area">
                  {!confirmedReproId && (
                    <span className="promote-disabled-hint" data-testid="promote-unlinked-hint">
                      请先完成复刻组件关联
                    </span>
                  )}
                  <button
                    type="button"
                    data-testid="promote-archive-btn"
                    className="btn btn-primary"
                    disabled={!canPromote}
                    title={!confirmedReproId ? '请先完成复刻组件关联' : '标记满意并归档至板块三'}
                    onClick={() => void handlePromote('archive')}
                  >
                    {promoting ? '处理中...' : '满意入库'}
                  </button>
                  <button
                    type="button"
                    data-testid="promote-extract-btn"
                    className="btn btn-accent"
                    disabled={!canPromote}
                    title={!confirmedReproId ? '请先完成复刻组件关联' : '生成 V2 通用零件提炼指令'}
                    onClick={() => void handlePromote('extract')}
                  >
                    标记提炼通用零件
                  </button>
                </div>
              </div>
            </section>
          )}
        </>
      )}

      {extractPromptModal && (
        <div className="modal-backdrop" onClick={() => setExtractPromptModal(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <h3>已生成 V2 通用零件提炼指令</h3>
              <button type="button" className="icon-btn" onClick={() => setExtractPromptModal(null)}>
                ✕
              </button>
            </div>
            <textarea className="warm-textarea mono" rows={8} readOnly value={extractPromptModal} />
            <div className="modal-actions">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => onCopyText(extractPromptModal, 'extract-modal')}
              >
                {copiedKey === 'extract-modal' ? '已复制 ✓' : '复制指令给 V2'}
              </button>
              <button type="button" className="btn btn-outline" onClick={() => setExtractPromptModal(null)}>
                关闭
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
