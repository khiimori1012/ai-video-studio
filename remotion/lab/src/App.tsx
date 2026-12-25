import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
  type AspectFilter,
  type CatalogResponse,
  CATEGORY_LABELS,
  type EditableSectionKey,
  type ItemStatus,
  type ProductionCatalogItem,
  type SectionKey,
  STATUS_LABELS,
} from './types';
import {PlayerCard} from './components/PlayerCard';
import {DetailDrawer, type DrawerTarget} from './components/DetailDrawer';
import {ReferencesSection} from './components/ReferencesSection';
import {SfxSection} from './components/SfxSection';

const STORAGE_KEY = 'motion_lab_view_v1';

const STATUS_FILTERS: Array<{value: string; label: string}> = [
  {value: 'all', label: '全部'},
  {value: 'recommended', label: '建议复用'},
  {value: 'top_pick', label: '高分优选'},
  {value: 'unrated', label: '尚待评分'},
];

const CATEGORY_FILTERS: Array<{value: string; label: string}> = [
  {value: 'all', label: '全部'},
  {value: 'annotation', label: '暖白手绘'},
  {value: 'typography', label: '文字弹入'},
  {value: 'ui-interaction', label: '交互模拟'},
  {value: 'ui-entrance', label: '界面登场'},
  {value: 'camera', label: '2.5D 运镜'},
  {value: 'data-viz', label: '数据图'},
  {value: 'three-3d', label: '3D'},
];

interface SavedViewState {
  section: SectionKey;
  searchQuery: string;
  statusFilter: string;
  aspectFilter: AspectFilter;
  categoryFilter: string;
}

function loadSavedView(): SavedViewState {
  const defaults: SavedViewState = {
    section: 'components',
    searchQuery: '',
    statusFilter: 'all',
    aspectFilter: 'all',
    categoryFilter: 'all',
  };
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return defaults;
    return {
      section:
        parsed.section === 'components' ||
        parsed.section === 'productions' ||
        parsed.section === 'references' ||
        parsed.section === 'sfx'
          ? parsed.section
          : defaults.section,
      searchQuery: typeof parsed.searchQuery === 'string' ? parsed.searchQuery : '',
      statusFilter: typeof parsed.statusFilter === 'string' ? parsed.statusFilter : 'all',
      aspectFilter:
        parsed.aspectFilter === '9:16' || parsed.aspectFilter === '16:9' ? parsed.aspectFilter : 'all',
      categoryFilter: typeof parsed.categoryFilter === 'string' ? parsed.categoryFilter : 'all',
    };
  } catch {
    return defaults;
  }
}

export const App: React.FC = () => {
  const initialView = useMemo(() => loadSavedView(), []);
  const [section, setSection] = useState<SectionKey>(initialView.section);
  const [catalog, setCatalog] = useState<CatalogResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [serverError, setServerError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState(initialView.searchQuery);
  const [statusFilter, setStatusFilter] = useState(initialView.statusFilter);
  const [aspectFilter, setAspectFilter] = useState<AspectFilter>(initialView.aspectFilter);
  const [categoryFilter, setCategoryFilter] = useState(initialView.categoryFilter);

  const [activePlayerId, setActivePlayerId] = useState<string | null>(null);
  const [drawerTarget, setDrawerTarget] = useState<DrawerTarget | null>(null);
  const [prodRatios, setProdRatios] = useState<Record<string, '9:16' | '16:9'>>({});
  const [auditModalProd, setAuditModalProd] = useState<ProductionCatalogItem | null>(null);

  const [toast, setToast] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [manualCopyText, setManualCopyText] = useState<string | null>(null);

  // Persist section & filter state in sessionStorage so refresh retains search/filter selections
  useEffect(() => {
    try {
      const payload: SavedViewState = {
        section,
        searchQuery,
        statusFilter,
        aspectFilter,
        categoryFilter,
      };
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota / private mode failures
    }
  }, [section, searchQuery, statusFilter, aspectFilter, categoryFilter]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (manualCopyText !== null) setManualCopyText(null);
        else if (auditModalProd) setAuditModalProd(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [manualCopyText, auditModalProd]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2200);
  }, []);

  const fetchCatalog = useCallback(async () => {
    setLoading(true);
    try {
      const resp = await fetch('/api/catalog', {cache: 'no-store'});
      if (!resp.ok) {
        throw new Error(`HTTP ${resp.status}`);
      }
      const data: CatalogResponse = await resp.json();
      setCatalog(data);
      setServerError(null);
      setDrawerTarget((prev) => {
        if (!prev) return null;
        if (prev.section === 'components') {
          const updated = data.components.find((c) => c.id === prev.item.id);
          return updated ? {section: 'components', item: updated} : null;
        }
        const updated = data.productions.find((p) => p.id === prev.item.id);
        return updated ? {section: 'productions', item: updated} : null;
      });
    } catch {
      setServerError('保存失败：本地服务未连接，请检查脚本是否运行');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchCatalog();
  }, [fetchCatalog]);

  const handleCopyText = useCallback(async (text: string, key: string) => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        setCopiedKey(key);
        window.setTimeout(() => {
          setCopiedKey((prev) => (prev === key ? null : prev));
        }, 1800);
        return;
      }
      throw new Error('Clipboard API unavailable');
    } catch {
      setManualCopyText(text);
    }
  }, []);

  const handleSaveItem = useCallback(
    async (
      targetSection: EditableSectionKey,
      id: string,
      payload: {
        rating?: number | null;
        status?: ItemStatus;
        notes?: string;
        reproductionComponentId?: string | null;
      },
    ): Promise<boolean> => {
      try {
        const resp = await fetch(
          `/api/items/${encodeURIComponent(targetSection)}/${encodeURIComponent(id)}`,
          {
            method: 'PATCH',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify(payload),
          },
        );
        if (!resp.ok) {
          const err = await resp.json().catch(() => ({}));
          setServerError(err.message || '保存失败：本地服务返回错误');
          return false;
        }
        setServerError(null);
        await fetchCatalog();
        showToast('已保存');
        return true;
      } catch {
        setServerError('保存失败：本地服务未连接，请检查脚本是否运行');
        return false;
      }
    },
    [fetchCatalog, showToast],
  );

  const resetFilters = () => {
    setSearchQuery('');
    setStatusFilter('all');
    setAspectFilter('all');
    setCategoryFilter('all');
  };

  const filteredComponents = useMemo(() => {
    const list = catalog?.components || [];
    const q = searchQuery.trim().toLowerCase();
    return list.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (aspectFilter !== 'all' && !item.aspectRatios.includes(aspectFilter)) return false;
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      if (q) {
        const hay = `${item.name} ${item.id} ${item.description} ${item.engine.join(' ')} ${item.narrativeRelations?.join(' ') ?? ''} ${item.notes}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [catalog?.components, statusFilter, aspectFilter, categoryFilter, searchQuery]);

  const filteredProductions = useMemo(() => {
    const list = catalog?.productions || [];
    const q = searchQuery.trim().toLowerCase();
    return list.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (aspectFilter === '9:16' && !item.hasVertical) return false;
      if (aspectFilter === '16:9' && !item.hasHorizontal) return false;
      if (q) {
        const hay = `${item.title} ${item.id} ${item.summary} ${item.sourcePath} ${item.notes}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [catalog?.productions, statusFilter, aspectFilter, searchQuery]);

  const cardPreviewRatio: '9:16' | '16:9' = aspectFilter === '16:9' ? '16:9' : '9:16';
  const hostDisplay = window.location.host || '127.0.0.1:18962';

  return (
    <div className="app-shell">
      <header className="top-bar">
        <div className="top-bar-brand">
          <span className="brand-dot" />
          <h1 className="brand-title">视频工坊 · 本地动效库</h1>
          <span className="host-chip">{hostDisplay}</span>
        </div>

        <div className="top-bar-controls">
          <input
            type="search"
            data-testid="global-search"
            className="warm-input search-input"
            value={searchQuery}
            placeholder={
              section === 'sfx'
                ? '搜索音效名 / 场景 / 质感...'
                : section === 'components'
                  ? '搜索零件、引擎或口播关系…'
                  : '搜索零件名、引擎、成片主题或源码路径...'
            }
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          <button
            type="button"
            className="btn btn-outline"
            data-testid="refresh-btn"
            onClick={() => void fetchCatalog()}
          >
            {loading ? '刷新中…' : '刷新'}
          </button>
        </div>
      </header>

      {serverError && (
        <div className="server-error-banner" data-testid="server-error-banner" role="alert">
          <span>{serverError}</span>
          <button type="button" className="link-btn" onClick={() => setServerError(null)}>
            关闭
          </button>
        </div>
      )}

      {toast && (
        <div className="toast-banner" data-testid="toast-banner" role="status">
          ✓ {toast}
        </div>
      )}

      <div className={`workspace-body ${drawerTarget ? 'has-drawer' : ''}`}>
        <aside className="left-sidebar">
          <nav className="nav-list" aria-label="四板块导航">
            <button
              type="button"
              data-testid="nav-components"
              className={`nav-item ${section === 'components' ? 'active' : ''}`}
              onClick={() => {
                setSection('components');
                setDrawerTarget(null);
              }}
            >
              <span className="nav-dot" />
              <span>1. 常用动效零件库</span>
            </button>
            <button
              type="button"
              data-testid="nav-productions"
              className={`nav-item ${section === 'productions' ? 'active' : ''}`}
              onClick={() => {
                setSection('productions');
                setActivePlayerId(null);
                setDrawerTarget(null);
              }}
            >
              <span className="nav-dot" />
              <span>2. 自己已做成片库</span>
            </button>
            <button
              type="button"
              data-testid="nav-references"
              className={`nav-item ${section === 'references' ? 'active' : ''}`}
              onClick={() => {
                setSection('references');
                setActivePlayerId(null);
                setDrawerTarget(null);
              }}
            >
              <span className="nav-dot" />
              <span>3. 外部爆款复刻库</span>
            </button>
            <button
              type="button"
              data-testid="nav-sfx"
              className={`nav-item ${section === 'sfx' ? 'active' : ''}`}
              onClick={() => {
                setSection('sfx');
                setActivePlayerId(null);
                setDrawerTarget(null);
              }}
            >
              <span className="nav-dot" />
              <span>4. 精选音效库 ({catalog?.counts.sfxTotal ?? catalog?.sfx?.length ?? 0})</span>
            </button>
          </nav>

          <div className="sidebar-divider" />

          <div className="sidebar-stats" data-testid="sidebar-stats">
            <div className="stats-heading">快捷统计</div>
            <div className="stat-row">
              <span>高分零件</span>
              <strong data-testid="stat-high-rated">{catalog?.counts.highRatedComponents ?? 0}</strong>
            </div>
            <div className="stat-row">
              <span>已做成片</span>
              <strong data-testid="stat-productions">{catalog?.counts.productionsTotal ?? 0}</strong>
            </div>
            <div className="stat-row">
              <span>复刻参考</span>
              <strong data-testid="stat-references">{catalog?.counts.referencesTotal ?? 0}</strong>
            </div>
            <div className="stat-row">
              <span>精选音效</span>
              <strong data-testid="stat-sfx">{catalog?.counts.sfxTotal ?? catalog?.sfx?.length ?? 0}</strong>
            </div>
          </div>

          <div className="sidebar-note">
            仅本机回环运行 · 零开机自启 · 评分自动刷新 <code>library/index.json</code> 供 V2 制片复用
          </div>
        </aside>

        <main className="main-workspace">
          {section === 'components' && (
            <section data-testid="section-components">
              <div className="filter-panel">
                <div className="filter-row">
                  <span className="filter-label">筛选：</span>
                  <div className="pill-row">
                    {STATUS_FILTERS.map((f) => (
                      <button
                        key={f.value}
                        type="button"
                        data-testid={`filter-status-${f.value}`}
                        className={`filter-pill ${statusFilter === f.value ? 'active' : ''}`}
                        onClick={() => setStatusFilter(f.value)}
                      >
                        {f.label}
                        {f.value === 'all' ? ` (${catalog?.components.length ?? 0})` : ''}
                      </button>
                    ))}
                  </div>

                  <div className="aspect-group">
                    <span className="filter-label">画幅：</span>
                    {(['all', '9:16', '16:9'] as AspectFilter[]).map((ratioOpt) => (
                      <button
                        key={ratioOpt}
                        type="button"
                        data-testid={`filter-aspect-${ratioOpt}`}
                        className={`filter-pill ${aspectFilter === ratioOpt ? 'active' : ''}`}
                        onClick={() => setAspectFilter(ratioOpt)}
                      >
                        {ratioOpt === 'all' ? '全' : ratioOpt === '9:16' ? '竖 9:16' : '横 16:9'}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="filter-row">
                  <span className="filter-label">分类：</span>
                  <div className="pill-row">
                    {CATEGORY_FILTERS.map((c) => (
                      <button
                        key={c.value}
                        type="button"
                        data-testid={`filter-cat-${c.value}`}
                        className={`filter-pill ${categoryFilter === c.value ? 'active' : ''}`}
                        onClick={() => setCategoryFilter(c.value)}
                      >
                        {CATEGORY_LABELS[c.value] || c.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {filteredComponents.length === 0 ? (
                <div className="empty-state-card" data-testid="empty-filter-state">
                  <div className="empty-state-title">当前筛选条件下暂无条目</div>
                  <p className="empty-state-desc">可以重置筛选或清空搜索词查看全部 {catalog?.components.length ?? 0} 个动效零件。</p>
                  <button
                    type="button"
                    data-testid="reset-filters-btn"
                    className="btn btn-primary"
                    onClick={resetFilters}
                  >
                    重置筛选
                  </button>
                </div>
              ) : (
                <div className="cards-grid">
                  {filteredComponents.map((comp) => (
                    <PlayerCard
                      key={comp.id}
                      item={comp}
                      previewRatio={cardPreviewRatio}
                      isActivePlayer={activePlayerId === comp.id}
                      onActivatePlayer={setActivePlayerId}
                      onOpenDetail={(item) => {
                        setActivePlayerId(null);
                        setDrawerTarget({section: 'components', item});
                      }}
                      onCopyPrompt={handleCopyText}
                      copiedKey={copiedKey}
                    />
                  ))}
                </div>
              )}
            </section>
          )}

          {section === 'productions' && (
            <section data-testid="section-productions">
              <div className="filter-panel">
                <div className="filter-row">
                  <span className="filter-label">筛选：</span>
                  <div className="pill-row">
                    {STATUS_FILTERS.map((f) => (
                      <button
                        key={f.value}
                        type="button"
                        className={`filter-pill ${statusFilter === f.value ? 'active' : ''}`}
                        onClick={() => setStatusFilter(f.value)}
                      >
                        {f.label}
                        {f.value === 'all' ? ` (${catalog?.productions.length ?? 0})` : ''}
                      </button>
                    ))}
                  </div>
                  <div className="aspect-group">
                    <span className="filter-label">画幅：</span>
                    {(['all', '9:16', '16:9'] as AspectFilter[]).map((ratioOpt) => (
                      <button
                        key={ratioOpt}
                        type="button"
                        className={`filter-pill ${aspectFilter === ratioOpt ? 'active' : ''}`}
                        onClick={() => setAspectFilter(ratioOpt)}
                      >
                        {ratioOpt === 'all' ? '全' : ratioOpt === '9:16' ? '竖' : '横'}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {(catalog?.productions.length ?? 0) === 0 ? (
                <div className="empty-state-card">
                  <div className="empty-state-title">暂无成片，运行视频流水线后点击右上角刷新</div>
                  <p className="empty-state-desc">服务会自动只读扫描 outputs/ 目录并聚合 docs/CONTENT_LEDGER.md 台账。</p>
                </div>
              ) : filteredProductions.length === 0 ? (
                <div className="empty-state-card" data-testid="empty-filter-state">
                  <div className="empty-state-title">当前筛选条件下暂无条目</div>
                  <p className="empty-state-desc">没有匹配当前状态、画幅或关键词的历史成片。</p>
                  <button type="button" className="btn btn-primary" onClick={resetFilters}>
                    重置筛选
                  </button>
                </div>
              ) : (
                <div className="cards-grid productions-grid">
                  {filteredProductions.map((prod) => {
                    const activeRatio = prodRatios[prod.id] || (prod.hasVertical ? '9:16' : '16:9');
                    const videoUrl =
                      activeRatio === '16:9'
                        ? prod.horizontalVideoUrl || prod.horizontalFullVideoUrl
                        : prod.verticalVideoUrl || prod.verticalFullVideoUrl;
                    const posterUrl =
                      activeRatio === '16:9' ? prod.coverHorizontalUrl : prod.coverVerticalUrl;
                    const copyPathKey = `prod-path-${prod.id}`;
                    const hasSource = Boolean(prod.sourcePath);

                    return (
                      <article
                        key={prod.id}
                        className="motion-card production-card"
                        data-testid={`production-card-${prod.id}`}
                      >
                        <div className={`prod-media-box ${activeRatio === '9:16' ? 'box-portrait' : 'box-landscape'}`}>
                          {videoUrl ? (
                            <video
                              key={videoUrl}
                              src={videoUrl}
                              poster={posterUrl || undefined}
                              controls
                              playsInline
                              preload="metadata"
                              className="prod-video"
                            />
                          ) : posterUrl ? (
                            <img src={posterUrl} alt={prod.title} className="prod-poster" />
                          ) : (
                            <div className="player-error-fallback">暂无可预览成片</div>
                          )}
                        </div>

                        <div className="card-body">
                          <div className="card-header-row">
                            <span className="engine-pill">
                              {prod.date || prod.mode}
                              {prod.dateSource === 'state' ? ' · 任务记录' : ''}
                            </span>
                            <span className={`status-pill status-${prod.status}`}>
                              {STATUS_LABELS[prod.status] || prod.status}
                            </span>
                          </div>

                          <h3 className="card-title">{prod.title}</h3>
                          <div className="prod-ledger-meta">
                            <span>{prod.id}</span>
                            {prod.duration && <span>· {prod.duration}</span>}
                            {prod.xhsStatus && <span>· {prod.xhsStatus}</span>}
                          </div>

                          <div className="prod-ratio-row">
                            <button
                              type="button"
                              className={`seg-btn ${activeRatio === '9:16' ? 'active' : ''}`}
                              disabled={!prod.hasVertical}
                              onClick={() => setProdRatios((prev) => ({...prev, [prod.id]: '9:16'}))}
                            >
                              9:16 竖屏
                            </button>
                            <button
                              type="button"
                              className={`seg-btn ${activeRatio === '16:9' ? 'active' : ''}`}
                              disabled={!prod.hasHorizontal}
                              title={!prod.hasHorizontal ? '无横屏版本' : '切换 16:9 横屏'}
                              onClick={() => setProdRatios((prev) => ({...prev, [prod.id]: '16:9'}))}
                            >
                              {prod.hasHorizontal ? '16:9 横屏' : '无横屏版本'}
                            </button>
                            {prod.safezoneAuditUrl && (
                              <button
                                type="button"
                                className="seg-btn"
                                onClick={() => setAuditModalProd(prod)}
                              >
                                安全区图
                              </button>
                            )}
                          </div>

                          <div className="prod-source-line">
                            <code>{hasSource ? prod.sourcePath : '尚未确认源码位置'}</code>
                          </div>

                          <div className="card-actions">
                            <button
                              type="button"
                              className="btn btn-primary"
                              onClick={() => setDrawerTarget({section: 'productions', item: prod})}
                            >
                              预览 / 打分
                            </button>
                            <button
                              type="button"
                              className="btn btn-outline"
                              onClick={() =>
                                void handleCopyText(hasSource ? prod.sourcePath : prod.outputDir, copyPathKey)
                              }
                            >
                              {copiedKey === copyPathKey
                                ? '已复制 ✓'
                                : hasSource
                                  ? '复制源码路径'
                                  : '复制目录路径'}
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {section === 'references' && (
            <ReferencesSection
              copyrightNotice={catalog?.copyrightNotice || ''}
              references={catalog?.references || []}
              reproductionOptions={catalog?.reproductions || []}
              searchQuery={searchQuery}
              onRefresh={fetchCatalog}
              onSaveReference={(id, payload) => handleSaveItem('references', id, payload)}
              onShowToast={showToast}
              onCopyText={handleCopyText}
              copiedKey={copiedKey}
              onResetSearch={() => setSearchQuery('')}
            />
          )}

          {section === 'sfx' && (
            <SfxSection
              items={catalog?.sfx || []}
              licenseSummary={catalog?.sfxLicenseSummary || ''}
              searchQuery={searchQuery}
              onResetSearch={() => setSearchQuery('')}
              onCopyText={handleCopyText}
              copiedKey={copiedKey}
            />
          )}
        </main>

        <DetailDrawer
          target={drawerTarget}
          onClose={() => setDrawerTarget(null)}
          onSaveState={(sec, id, payload) => handleSaveItem(sec, id, payload)}
          onCopyText={handleCopyText}
          copiedKey={copiedKey}
        />
      </div>

      {auditModalProd?.safezoneAuditUrl && (
        <div className="modal-backdrop" onClick={() => setAuditModalProd(null)}>
          <div className="modal-card modal-wide" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <h3>小红书安全区自检图 · {auditModalProd.title}</h3>
              <button type="button" className="icon-btn" onClick={() => setAuditModalProd(null)}>
                ✕
              </button>
            </div>
            <img
              src={auditModalProd.safezoneAuditUrl}
              alt={`${auditModalProd.title} 安全区自检图`}
              className="audit-modal-img"
            />
          </div>
        </div>
      )}

      {manualCopyText !== null && (
        <div className="modal-backdrop" onClick={() => setManualCopyText(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <h3>手动复制内容（请按 Cmd+C）</h3>
              <button type="button" className="icon-btn" onClick={() => setManualCopyText(null)}>
                ✕
              </button>
            </div>
            <textarea
              className="warm-textarea mono"
              rows={5}
              readOnly
              value={manualCopyText}
              onFocus={(e) => e.currentTarget.select()}
            />
            <div className="modal-actions">
              <button type="button" className="btn btn-primary" onClick={() => setManualCopyText(null)}>
                完成
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
