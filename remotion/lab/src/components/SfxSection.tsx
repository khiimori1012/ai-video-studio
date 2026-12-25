import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {SFX_CATEGORY_LABELS, type SfxCatalogItem} from '../types';

const SFX_CATEGORIES: Array<{value: string; label: string}> = [
  {value: 'all', label: '全部'},
  {value: 'transition', label: '转场切换'},
  {value: 'pop', label: '元素弹出'},
  {value: 'ui', label: '界面交互'},
  {value: 'emphasis', label: '强调提示'},
  {value: 'rhythm', label: '节奏起伏'},
];

interface SfxSectionProps {
  items: SfxCatalogItem[];
  licenseSummary: string;
  searchQuery: string;
  onResetSearch: () => void;
  onCopyText: (text: string, key: string) => void;
  copiedKey: string | null;
}

export const SfxSection: React.FC<SfxSectionProps> = ({
  items,
  licenseSummary,
  searchQuery,
  onResetSearch,
  onCopyText,
  copiedKey,
}) => {
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [failedIds, setFailedIds] = useState<Record<string, boolean>>({});
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const activeIdRef = useRef<string | null>(null);

  const stopAudio = useCallback(() => {
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      try {
        audio.currentTime = 0;
      } catch {
        // Ignore seek error when media has not loaded metadata yet
      }
    }
    activeIdRef.current = null;
    setPlayingId(null);
  }, []);

  useEffect(() => {
    const audio = new Audio();
    audio.preload = 'none';
    const onEnded = () => {
      activeIdRef.current = null;
      setPlayingId(null);
    };
    const onError = () => {
      const failed = activeIdRef.current;
      activeIdRef.current = null;
      setPlayingId(null);
      if (failed) {
        setFailedIds((prev) => ({...prev, [failed]: true}));
      }
    };
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('error', onError);
    audioRef.current = audio;
    return () => {
      audio.pause();
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('error', onError);
      audio.src = '';
      audioRef.current = null;
      activeIdRef.current = null;
    };
  }, []);

  // Reset per-item playback errors when catalog refreshes with fresh files
  useEffect(() => {
    setFailedIds({});
  }, [items]);

  const handleTogglePlay = useCallback(
    (item: SfxCatalogItem) => {
      if (!item.fileExists || failedIds[item.id]) return;
      const audio = audioRef.current;
      if (!audio) return;

      if (playingId === item.id) {
        stopAudio();
        return;
      }

      audio.pause();
      try {
        audio.currentTime = 0;
      } catch {
        // Ignore seek error before source change
      }
      activeIdRef.current = item.id;
      setPlayingId(item.id);
      audio.src = item.audioUrl;
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch((err: unknown) => {
          const errName =
            err && typeof err === 'object' && 'name' in err ? String((err as {name?: unknown}).name) : '';
          if (errName === 'AbortError') return;
          if (activeIdRef.current === item.id) {
            activeIdRef.current = null;
            setPlayingId(null);
            if (errName !== 'NotAllowedError') {
              setFailedIds((prev) => ({...prev, [item.id]: true}));
            }
          }
        });
      }
    },
    [failedIds, playingId, stopAudio],
  );

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      if (q) {
        const hay = [
          item.name,
          item.id,
          item.file,
          item.tone,
          item.category,
          item.categoryLabel,
          SFX_CATEGORY_LABELS[item.category] || '',
          item.useCases.join(' '),
          item.sourceProvider,
          item.license,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [items, categoryFilter, searchQuery]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {all: items.length};
    for (const item of items) {
      counts[item.category] = (counts[item.category] || 0) + 1;
    }
    return counts;
  }, [items]);

  const resetAllFilters = () => {
    setCategoryFilter('all');
    onResetSearch();
  };

  const buildV2Snippet = (item: SfxCatalogItem) => {
    const primaryScene = item.useCases.join('、') || item.tone;
    return `使用本地音效 ${item.relativePath}（ID: ${item.id}，建议音量 ${item.recommendedDb}dB，适用：${primaryScene}）`;
  };

  return (
    <section data-testid="section-sfx">
      <div className="filter-panel">
        <div className="filter-row">
          <span className="filter-label">分类：</span>
          <div className="pill-row">
            {SFX_CATEGORIES.map((cat) => (
              <button
                key={cat.value}
                type="button"
                data-testid={`sfx-cat-${cat.value}`}
                className={`filter-pill ${categoryFilter === cat.value ? 'active' : ''}`}
                onClick={() => setCategoryFilter(cat.value)}
              >
                {cat.label}
                {cat.value === 'all'
                  ? ` (${categoryCounts.all ?? 0})`
                  : categoryCounts[cat.value]
                    ? ` (${categoryCounts[cat.value]})`
                    : ''}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="sfx-license-banner" data-testid="sfx-license-banner">
        <span className="sfx-license-badge">可商用版权说明</span>
        <span>
          {licenseSummary ||
            '全部为免费可商用实录素材（CC0 1.0 / Mixkit Sound Effects Free License），仅本机视频使用'}
        </span>
      </div>

      {items.length === 0 ? (
        <div className="empty-state-card" data-testid="sfx-empty-uninitialized">
          <div className="empty-state-title">尚未初始化本地精选音效库</div>
          <p className="empty-state-desc">
            请在项目目录运行初始化脚本下载并标准化 18 条中文标注商用音效，然后点击右上角「刷新」：
          </p>
          <code className="sfx-empty-cmd">.venv312/bin/python scripts/setup_sfx_library.py</code>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="empty-state-card" data-testid="sfx-empty-filter">
          <div className="empty-state-title">当前筛选条件下暂无音效</div>
          <p className="empty-state-desc">可以重置分类或清空顶部搜索词查看全部 {items.length} 条精选音效。</p>
          <button
            type="button"
            data-testid="sfx-reset-filters-btn"
            className="btn btn-primary"
            onClick={resetAllFilters}
          >
            重置筛选
          </button>
        </div>
      ) : (
        <div className="cards-grid sfx-grid">
          {filteredItems.map((item) => {
            const isPlaying = playingId === item.id;
            const isUnavailable = !item.fileExists || Boolean(failedIds[item.id]);
            const copyIdKey = `sfx-id-${item.id}`;
            const copyV2Key = `sfx-v2-${item.id}`;
            const catShort = SFX_CATEGORY_LABELS[item.category] || item.categoryLabel || item.category;
            const licenseShort =
              item.license === 'CC0 1.0' ? 'CC0 1.0' : 'Mixkit Free';

            return (
              <article
                key={item.id}
                data-testid={`sfx-card-${item.id}`}
                className={`motion-card sfx-card ${isPlaying ? 'is-playing' : ''}`}
              >
                <div className="card-body">
                  <div className="card-header-row">
                    <span className={`sfx-cat-pill sfx-cat-${item.category}`}>{catShort}</span>
                    <span className="sfx-meta-chip">
                      {item.durationSec.toFixed(2)}s · {item.recommendedDb}dB
                    </span>
                  </div>

                  <h3 className="card-title">{item.name}</h3>
                  <div className="sfx-filename">
                    <code>{item.file}</code>
                  </div>

                  <p className="sfx-tone">
                    <span className="sfx-field-label">质感：</span>
                    {item.tone}
                  </p>

                  <div className="sfx-usecases">
                    <span className="sfx-field-label">适用：</span>
                    <div className="sfx-usecase-list">
                      {item.useCases.map((scene) => (
                        <span key={scene} className="sfx-usecase-tag">
                          {scene}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="sfx-source-row">
                    <span className="sfx-field-label">来源：</span>
                    {item.source ? (
                      <a
                        href={item.source}
                        target="_blank"
                        rel="noreferrer"
                        className="sfx-source-link"
                        title={`${item.sourceProvider} (${item.sourceAssetId}) · ${item.license}`}
                      >
                        {item.sourceProvider} · {licenseShort} ↗
                      </a>
                    ) : (
                      <span>
                        {item.sourceProvider} · {licenseShort}
                      </span>
                    )}
                  </div>

                  {isUnavailable && (
                    <div className="sfx-error-inline" data-testid={`sfx-error-${item.id}`} role="alert">
                      音频文件缺失或无法播放
                    </div>
                  )}

                  <div className="card-actions sfx-card-actions">
                    <button
                      type="button"
                      data-testid={`sfx-play-${item.id}`}
                      className={`btn btn-sm ${isPlaying ? 'btn-accent' : 'btn-primary'}`}
                      disabled={isUnavailable}
                      onClick={() => handleTogglePlay(item)}
                    >
                      {isPlaying ? '■ 停止' : '▶ 试听'}
                    </button>
                    <button
                      type="button"
                      data-testid={`sfx-copy-id-${item.id}`}
                      className="btn btn-sm btn-outline"
                      onClick={() => onCopyText(item.id, copyIdKey)}
                    >
                      {copiedKey === copyIdKey ? '已复制 ✓' : '复制 ID'}
                    </button>
                    <button
                      type="button"
                      data-testid={`sfx-copy-v2-${item.id}`}
                      className="btn btn-sm btn-outline"
                      onClick={() => onCopyText(buildV2Snippet(item), copyV2Key)}
                    >
                      {copiedKey === copyV2Key ? '已复制 ✓' : '复制 V2'}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};
