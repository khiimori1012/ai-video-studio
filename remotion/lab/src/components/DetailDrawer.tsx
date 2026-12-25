import React, {Suspense, lazy, useEffect, useState} from 'react';
import {
  type ComponentCatalogItem,
  type ItemStatus,
  type ProductionCatalogItem,
  STATUS_LABELS,
  THEME_LABELS,
} from '../types';
import {PlayerErrorBoundary} from './ErrorBoundary';
import {SafeZoneOverlay} from './SafeZoneOverlay';

const LazyRemotionPlayer = lazy(() => import('./LazyRemotionPlayer'));

export type DrawerTarget =
  | {section: 'components'; item: ComponentCatalogItem}
  | {section: 'productions'; item: ProductionCatalogItem};

interface DetailDrawerProps {
  target: DrawerTarget | null;
  onClose: () => void;
  onSaveState: (
    section: 'components' | 'productions',
    id: string,
    payload: {rating: number | null; status: ItemStatus; notes: string},
  ) => Promise<boolean>;
  onCopyText: (text: string, key: string) => void;
  copiedKey: string | null;
}

const DRAWER_STATUSES: Array<{value: ItemStatus; label: string}> = [
  {value: 'unrated', label: '尚待评分'},
  {value: 'recommended', label: '建议复用'},
  {value: 'top_pick', label: '高分优选'},
  {value: 'archived', label: '已入库归档'},
];

export const DetailDrawer: React.FC<DetailDrawerProps> = ({
  target,
  onClose,
  onSaveState,
  onCopyText,
  copiedKey,
}) => {
  const [ratio, setRatio] = useState<'9:16' | '16:9'>('9:16');
  const [selectedTheme, setSelectedTheme] = useState<keyof typeof THEME_LABELS>('warm-editorial');
  const [showSafeZone, setShowSafeZone] = useState(false);
  const [showAuditImage, setShowAuditImage] = useState(false);
  const [rating, setRating] = useState<number | null>(null);
  const [status, setStatus] = useState<ItemStatus>('unrated');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  // Sync local draft ONLY when switching to a different item (preserves unsaved draft on server error)
  useEffect(() => {
    if (!target) return;
    setSelectedTheme('warm-editorial');
    setRating(target.item.rating);
    setStatus(target.item.status || 'unrated');
    setNotes(target.item.notes || '');
    setShowAuditImage(false);
    if (target.section === 'productions') {
      setRatio(target.item.hasVertical ? '9:16' : '16:9');
    } else {
      setRatio('9:16');
    }
  }, [target?.section, target?.item.id]);

  // Keyboard Escape closes the drawer cleanly
  useEffect(() => {
    if (!target) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [target, onClose]);

  if (!target) return null;

  const isComponent = target.section === 'components';
  const compItem = isComponent ? target.item : null;
  const prodItem = !isComponent ? target.item : null;

  const canHorizontal = isComponent
    ? Boolean(compItem?.aspectRatios.includes('16:9'))
    : Boolean(prodItem?.hasHorizontal);

  const activeProdVideo =
    prodItem && ratio === '16:9'
      ? prodItem.horizontalVideoUrl || prodItem.horizontalFullVideoUrl
      : prodItem?.verticalVideoUrl || prodItem?.verticalFullVideoUrl;

  const handleSave = async () => {
    if (saving) return;
    setSaving(true);
    try {
      await onSaveState(target.section, target.item.id, {
        rating,
        status,
        notes,
      });
    } finally {
      setSaving(false);
    }
  };

  const hasVerifiedSource = isComponent || Boolean(prodItem?.sourcePath);
  const themes = compItem?.themes;
  const multiTheme = themes && themes.length > 1;
  const relations = compItem?.narrativeRelations?.map(text => text.trim()).filter(Boolean).join(' · ');
  const v2Prompt = multiTheme && compItem
    ? `请复用本地动效零件「${compItem.name}」（ID: ${compItem.id}，源码路径：${compItem.sourcePath}，引擎：${compItem.engine.join('/')}，画幅：${ratio}），选择${THEME_LABELS[selectedTheme]} theme="${selectedTheme}"，遵守小红书安全区避让规范。${relations ? '适用口播：' + relations + '。' : ''}${notes ? `主人微调备注：${notes}` : ''}`
    : isComponent && compItem
      ? `请复用本地暖白动效零件「${compItem.name}」（ID: ${compItem.id}，源码路径：${compItem.sourcePath}，引擎：${compItem.engine.join('/')}，默认画幅：${ratio}），保持暖白杂志浅色风（#FAF5EE / #FFFFFF / #1F1F1F）与小红书安全区避让规范。${notes ? `主人微调备注：${notes}` : ''}`
      : prodItem
        ? `请参考历史成片「${prodItem.title}」（任务ID: ${prodItem.id}，产物目录：${prodItem.outputDir}${prodItem.sourcePath ? `，模板源码：${prodItem.sourcePath}` : '，源码位置待人工核实'}）的排版与节奏规范。${notes ? `主人备注：${notes}` : ''}`
        : '';

  const copyPromptKey = `drawer-prompt-${target.item.id}`;
  const copyPathKey = `drawer-path-${target.item.id}`;

  return (
    <aside
      className="detail-drawer"
      data-testid="detail-drawer"
      role="dialog"
      aria-label="详情与打分抽屉"
    >
      <div className="drawer-header">
        <div>
          <div className="drawer-kicker">
            {isComponent ? '板块一 · 动效零件详情' : '板块二 · 已做成片详情'}
          </div>
          <h2 className="drawer-title">
            {isComponent ? compItem?.name : prodItem?.title}
          </h2>
        </div>
        <button
          type="button"
          className="icon-btn"
          data-testid="drawer-close"
          onClick={onClose}
          aria-label="关闭抽屉"
        >
          ✕
        </button>
      </div>

      {/* Stage controls: 9:16 / 16:9 + XHS Safe-Zone overlay */}
      <div className="drawer-toolbar">
        <div className="segmented-group">
          <button
            type="button"
            className={`seg-btn ${ratio === '9:16' ? 'active' : ''}`}
            disabled={!isComponent && !prodItem?.hasVertical}
            onClick={() => {
              setRatio('9:16');
              setShowAuditImage(false);
            }}
          >
            9:16 竖屏
          </button>
          <button
            type="button"
            className={`seg-btn ${ratio === '16:9' ? 'active' : ''}`}
            disabled={!canHorizontal}
            title={!canHorizontal ? '无横屏版本' : '切换 16:9 横屏'}
            onClick={() => {
              setRatio('16:9');
              setShowAuditImage(false);
              setShowSafeZone(false);
            }}
          >
            {canHorizontal ? '16:9 横屏' : '无横屏版本'}
          </button>
        </div>

        <label className="safezone-toggle" data-testid="safezone-toggle">
          <input
            type="checkbox"
            checked={showSafeZone}
            disabled={ratio !== '9:16'}
            onChange={(e) => setShowSafeZone(e.target.checked)}
          />
          <span>小红书安全区</span>
        </label>
      </div>

      {!isComponent && prodItem?.safezoneAuditUrl && (
        <div className="drawer-audit-toggle">
          <button
            type="button"
            className={`btn btn-sm ${showAuditImage ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => setShowAuditImage((v) => !v)}
          >
            {showAuditImage ? '返回成片播放' : '查看安全区自检图 (xhs_safezone_audit.png)'}
          </button>
        </div>
      )}

      {multiTheme && (
        <div className="segmented-group theme-picker" role="group" aria-label="预览主题">
          {themes.map(theme => (
            <button key={theme} type="button" data-testid={`theme-${theme}`}
              className={`seg-btn ${selectedTheme === theme ? 'active' : ''}`}
              aria-pressed={selectedTheme === theme} onClick={() => setSelectedTheme(theme)}>
              <span aria-hidden="true" className={`theme-dot theme-dot-${theme}`}/>
              {THEME_LABELS[theme]}
            </button>
          ))}
        </div>
      )}

      {/* Large preview canvas */}
      <div className={`drawer-stage ${ratio === '9:16' ? 'drawer-stage-portrait' : 'drawer-stage-landscape'}`}>
        {isComponent && compItem ? (
          <PlayerErrorBoundary label={compItem.id}>
            <Suspense
              fallback={
                <div className="player-loading-stage">
                  <span className="player-loading-pill">正在载入实时播放器…</span>
                </div>
              }
            >
              <LazyRemotionPlayer
                componentId={compItem.id}
                ratio={ratio}
                theme={multiTheme ? selectedTheme : undefined}
                initialFrame={compItem.posterFrame ?? 48}
                controls
                loop
              />
            </Suspense>
          </PlayerErrorBoundary>
        ) : showAuditImage && prodItem?.safezoneAuditUrl ? (
          <img
            src={prodItem.safezoneAuditUrl}
            alt={`${prodItem.title} 小红书安全区自检图`}
            className="drawer-media-img"
          />
        ) : activeProdVideo ? (
          <video
            key={activeProdVideo}
            src={activeProdVideo}
            poster={
              ratio === '9:16'
                ? prodItem?.coverVerticalUrl || undefined
                : prodItem?.coverHorizontalUrl || undefined
            }
            controls
            playsInline
            preload="metadata"
            className="drawer-media-video"
          />
        ) : (
          <div className="player-error-fallback">当前画幅暂无可播放视频文件</div>
        )}

        {!showAuditImage && <SafeZoneOverlay visible={showSafeZone} ratio={ratio} />}
      </div>

      {relations && <p className="card-desc"><strong>适用口播　</strong>{relations}</p>}

      {/* Rating & Status & Notes form */}
      <div className="drawer-form">
        <div className="form-group">
          <div className="form-label-row">
            <label className="form-label">主人评分（★1 ~ ★5）</label>
            {rating !== null && (
              <button type="button" className="link-btn" onClick={() => setRating(null)}>
                清除评分
              </button>
            )}
          </div>
          <div className="star-row" role="radiogroup" aria-label="评分星标">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                data-testid={`star-${star}`}
                className={`star-btn ${rating !== null && star <= rating ? 'filled' : ''}`}
                disabled={saving}
                onClick={() => setRating(star)}
              >
                ★{star}
              </button>
            ))}
          </div>
        </div>

        <div className="form-group">
          <label className="form-label">复用状态标签</label>
          <div className="status-pill-group">
            {DRAWER_STATUSES.map((opt) => (
              <button
                key={opt.value}
                type="button"
                data-testid={`status-opt-${opt.value}`}
                className={`filter-pill ${status === opt.value ? 'active' : ''}`}
                disabled={saving}
                onClick={() => setStatus(opt.value)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="drawer-notes">
            微调意见与复用备注
          </label>
          <textarea
            id="drawer-notes"
            data-testid="drawer-notes"
            className="warm-textarea"
            rows={3}
            value={notes}
            disabled={saving}
            placeholder="例如：适合科技热点数据对比段，节奏可再紧凑 10%..."
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>

        <button
          type="button"
          className="btn btn-primary btn-block"
          data-testid="drawer-save-btn"
          disabled={saving}
          onClick={handleSave}
        >
          {saving ? 'saving...' : '保存打分与备注'}
        </button>

        {/* Source path + V2 prompt copy */}
        <div className="source-box">
          <div className="source-box-label">
            源码路径（{STATUS_LABELS[status] || status}）
          </div>
          <code className="source-path-code">
            {hasVerifiedSource ? target.item.sourcePath : '尚未确认源码位置（仅记录产物目录）'}
          </code>
          <div className="source-actions">
            <button
              type="button"
              className="btn btn-outline btn-sm"
              disabled={!hasVerifiedSource}
              title={hasVerifiedSource ? '复制源码路径' : '该旧成片尚未确认对应源码文件'}
              onClick={() => hasVerifiedSource && onCopyText(target.item.sourcePath, copyPathKey)}
            >
              {copiedKey === copyPathKey ? '已复制 ✓' : '复制路径'}
            </button>
            <button
              type="button"
              className="btn btn-accent btn-sm"
              data-testid="copy-v2-prompt-btn"
              onClick={() => onCopyText(v2Prompt, copyPromptKey)}
            >
              {copiedKey === copyPromptKey ? '已复制 ✓' : '一键复制给视频制片复用提示词'}
            </button>
          </div>
        </div>

        {!isComponent && prodItem?.summary && (
          <div className="ledger-summary-box">
            <div className="source-box-label">台账复盘摘要</div>
            <p>{prodItem.summary}</p>
          </div>
        )}
      </div>
    </aside>
  );
};
