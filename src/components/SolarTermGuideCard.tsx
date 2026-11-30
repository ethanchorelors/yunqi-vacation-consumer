import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Maximize2,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { PACKAGES, SCENES, THEME_LIBRARY } from '../data/resortData';
import { PackageItem, ThemeKey } from '../types/resort';
import { triggerHapticFeedback } from '../utils/haptics';
import { APPLE_EASE } from '../utils/motionPrimitives';
import { ExpandableCollapse, SegmentedSlidePill } from './MotionPrimitives';
import { ProductMediaViewerModal } from './ProductMediaViewerModal';
import { ThemeArtwork } from './ThemeArtwork';
import {
  getSolarTermScenicGallery,
  getSolarTermTravelTip,
  resolveCurrentMonthSolarTerms,
} from '../utils/solarTerms';

interface SolarTermGuideCardProps {
  selectedThemeFilter: ThemeKey | null;
  powerSavingMode?: boolean;
  onSelectThemeFilter: (theme: ThemeKey | null) => void;
  onSelectPackage: (pkg: PackageItem) => void;
}

export const SolarTermGuideCard: React.FC<SolarTermGuideCardProps> = ({
  selectedThemeFilter,
  powerSavingMode = false,
  onSelectThemeFilter,
  onSelectPackage,
}) => {
  const monthSolarState = useMemo(() => resolveCurrentMonthSolarTerms(), []);
  const [selectedIdx, setSelectedIdx] = useState<0 | 1>(
    monthSolarState.activeTermIndex
  );
  const [activeSpotIdx, setActiveSpotIdx] = useState(0);
  const [mediaViewerMode, setMediaViewerMode] = useState<'photo' | 'reel' | null>(null);
  const [unlockedTipTermId, setUnlockedTipTermId] = useState<string | null>(null);
  const [sealPulseKey, setSealPulseKey] = useState(0);
  const sealLongPressTimerRef = useRef<number | null>(null);
  const sealPointerStartRef = useRef<{ x: number; y: number } | null>(null);
  const suppressSealClickRef = useRef(false);
  const swipeStartXRef = useRef<number | null>(null);
  const didSwipeGalleryRef = useRef(false);

  const clearSealLongPress = () => {
    if (sealLongPressTimerRef.current !== null) {
      window.clearTimeout(sealLongPressTimerRef.current);
      sealLongPressTimerRef.current = null;
    }
    sealPointerStartRef.current = null;
  };

  useEffect(() => () => clearSealLongPress(), []);

  const activeTerm = monthSolarState.terms[selectedIdx];
  const scenicGallery = useMemo(
    () => getSolarTermScenicGallery(activeTerm),
    [activeTerm]
  );

  const scenicViewerPhotos = useMemo(
    () =>
      scenicGallery.map((spot) => ({
        src: spot.image,
        caption: `${spot.destination} · ${spot.sceneLabel}`,
        alt: `${activeTerm.name} · ${spot.destination}（${spot.region}）：${spot.highlight}`,
      })),
    [scenicGallery, activeTerm.name]
  );

  useEffect(() => {
    setActiveSpotIdx(0);
    setMediaViewerMode(null);
  }, [activeTerm.id]);

  useEffect(() => {
    if (!mediaViewerMode) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMediaViewerMode(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mediaViewerMode]);

  const activeSpot = scenicGallery[activeSpotIdx] ?? scenicGallery[0];

  const recommendedPkg = useMemo(
    () =>
      PACKAGES.find((p) => p.id === activeSpot.packageId) ??
      PACKAGES.find((p) => p.id === activeTerm.recommendedPackageId) ??
      PACKAGES.find((p) => p.theme === activeSpot.theme) ??
      PACKAGES[0],
    [activeSpot.packageId, activeSpot.theme, activeTerm.recommendedPackageId]
  );

  const themeMeta = THEME_LIBRARY[activeSpot.theme];
  const sceneMeta = SCENES.find((s) => s.id === activeTerm.sceneId);
  const isThemeFilterActive = selectedThemeFilter === activeSpot.theme;
  const isTipExpanded = unlockedTipTermId === activeTerm.id;
  const travelTip = getSolarTermTravelTip(activeTerm);

  const goToSpot = (nextIdx: number) => {
    const total = scenicGallery.length;
    if (total <= 1) return;
    const normalized = ((nextIdx % total) + total) % total;
    if (normalized !== activeSpotIdx) {
      triggerHapticFeedback('tap', !powerSavingMode);
      setActiveSpotIdx(normalized);
    }
  };

  return (
    <section
      aria-label="节气度假指南"
      data-theme={activeSpot.theme}
      className="flex flex-col gap-3"
    >
      {/* 统一规范标题行 + 节气分段切换器 */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-baseline justify-between sm:justify-start gap-2.5 min-w-0">
          <h2 className="font-editorial text-[18px] sm:text-[20px] font-bold tracking-tight text-[var(--tx)] leading-tight whitespace-nowrap">
            节气度假指南
          </h2>
          <span className="text-[12px] text-[var(--tx2)] truncate tabular-nums">
            {monthSolarState.monthLabel} · {activeTerm.dateLabel} ·{' '}
            {activeTerm.season}令
          </span>
        </div>

        <div
          role="tablist"
          aria-label={`${monthSolarState.monthLabel}关联节气`}
          className="grid grid-cols-2 w-full sm:w-auto sm:inline-grid sm:min-w-[230px] gap-1 p-1 rounded-xl bg-[var(--card)] border border-[var(--line)] shrink-0"
        >
          {monthSolarState.terms.map((term, idx) => {
            const typedIdx = idx as 0 | 1;
            const isSelected = selectedIdx === typedIdx;
            return (
              <button
                key={term.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => {
                  if (!isSelected) {
                    triggerHapticFeedback('tap', !powerSavingMode);
                    setSelectedIdx(typedIdx);
                  }
                }}
                className={`relative min-h-[36px] px-3 py-1.5 rounded-lg text-[12px] whitespace-nowrap cursor-pointer transition-colors ${
                  isSelected
                    ? 'text-[var(--pri-d)] dark:text-[var(--tx)] font-semibold'
                    : 'text-[var(--tx2)] hover:text-[var(--tx)] font-medium'
                }`}
              >
                {isSelected && (
                  <SegmentedSlidePill
                    layoutId={`solar-term-pill-${monthSolarState.monthLabel}`}
                    className="bg-[var(--pri-xl)] dark:bg-[var(--bg)] shadow-2xs"
                  />
                )}
                <span className="relative z-10">
                  {term.name}
                  {typedIdx === monthSolarState.activeTermIndex ? ' · 当令' : ''}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 应景多地实景图文卡片 */}
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={activeTerm.id}
          initial={powerSavingMode ? { opacity: 0 } : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={powerSavingMode ? { opacity: 0 } : { opacity: 0, y: -4 }}
          transition={{ duration: powerSavingMode ? 0.1 : 0.22, ease: APPLE_EASE }}
          className="rounded-[20px] bg-[var(--card)] surface-card overflow-hidden"
        >
          <div className="grid grid-cols-1 md:grid-cols-[1.02fr_1.35fr]">
            {/* 左侧 / 手机端顶部：多地实景风光画廊 + 3地缩略图切换 */}
            <div className="flex flex-col">
              <div
                onPointerDown={(e) => {
                  if ((e.target as HTMLElement).closest('button')) return;
                  e.stopPropagation();
                  didSwipeGalleryRef.current = false;
                  swipeStartXRef.current = e.clientX;
                }}
                onPointerUp={(e) => {
                  const startX = swipeStartXRef.current;
                  swipeStartXRef.current = null;
                  if (startX === null) return;
                  const dx = e.clientX - startX;
                  if (Math.abs(dx) > 36) {
                    didSwipeGalleryRef.current = true;
                    goToSpot(dx < 0 ? activeSpotIdx + 1 : activeSpotIdx - 1);
                  }
                }}
                onPointerCancel={() => {
                  swipeStartXRef.current = null;
                }}
                onClick={(e) => {
                  if ((e.target as HTMLElement).closest('button')) return;
                  if (didSwipeGalleryRef.current) {
                    didSwipeGalleryRef.current = false;
                    return;
                  }
                  setMediaViewerMode('photo');
                }}
                className="group relative h-52 sm:h-56 md:h-auto md:min-h-[244px] md:flex-1 overflow-hidden bg-[#1e3530] touch-pan-y select-none cursor-pointer"
              >
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={activeSpot.id}
                    initial={powerSavingMode ? { opacity: 0 } : { opacity: 0.35, scale: 1.02 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={powerSavingMode ? { opacity: 0 } : { opacity: 0.35 }}
                    transition={{ duration: powerSavingMode ? 0.1 : 0.28, ease: APPLE_EASE }}
                    className="absolute inset-0"
                  >
                    <ThemeArtwork
                      theme={activeSpot.theme}
                      photoSrc={activeSpot.image}
                      alt={`${activeTerm.name} · ${activeSpot.destination}时令风光`}
                      className="w-full h-full"
                    />
                  </motion.div>
                </AnimatePresence>

                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-black/20"
                />

                {/* 左上角可点击节气印章（点击看锦囊 · 长按联动主题筛选） */}
                <motion.button
                  type="button"
                  whileTap={powerSavingMode ? undefined : { scale: 0.94 }}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    if (e.button !== 0 && e.pointerType === 'mouse') return;
                    sealPointerStartRef.current = { x: e.clientX, y: e.clientY };
                    suppressSealClickRef.current = false;
                    sealLongPressTimerRef.current = window.setTimeout(() => {
                      sealLongPressTimerRef.current = null;
                      suppressSealClickRef.current = true;
                      triggerHapticFeedback('verify', !powerSavingMode);
                      setSealPulseKey((k) => k + 1);
                      setUnlockedTipTermId(activeTerm.id);
                      if (!isThemeFilterActive) {
                        onSelectThemeFilter(activeSpot.theme);
                      }
                    }, 380);
                  }}
                  onPointerMove={(e) => {
                    if (!sealPointerStartRef.current) return;
                    const dx = Math.abs(e.clientX - sealPointerStartRef.current.x);
                    const dy = Math.abs(e.clientY - sealPointerStartRef.current.y);
                    if (dx > 10 || dy > 10) {
                      clearSealLongPress();
                    }
                  }}
                  onPointerUp={clearSealLongPress}
                  onPointerCancel={clearSealLongPress}
                  onPointerLeave={clearSealLongPress}
                  onClick={() => {
                    if (suppressSealClickRef.current) {
                      suppressSealClickRef.current = false;
                      return;
                    }
                    triggerHapticFeedback('tap', !powerSavingMode);
                    setSealPulseKey((k) => k + 1);
                    setUnlockedTipTermId((prev) =>
                      prev === activeTerm.id ? null : activeTerm.id
                    );
                  }}
                  aria-expanded={isTipExpanded}
                  aria-label={`点击查看${activeTerm.name}出行锦囊，长按筛选${themeMeta.name}主题`}
                  className="absolute top-3 left-3 w-12 h-12 rounded-xl border border-white/35 bg-black/45 backdrop-blur-md flex flex-col items-center justify-center text-white cursor-pointer select-none hover:bg-black/60 transition-colors z-10"
                >
                  {!powerSavingMode && sealPulseKey > 0 && (
                    <motion.span
                      key={`seal-ripple-${sealPulseKey}`}
                      aria-hidden="true"
                      initial={{ scale: 0.85, opacity: 0.7 }}
                      animate={{ scale: 1.4, opacity: 0 }}
                      transition={{ duration: 0.42, ease: APPLE_EASE }}
                      className="pointer-events-none absolute inset-0 rounded-xl border border-white"
                    />
                  )}
                  <span className="font-editorial text-[15px] font-bold leading-none tracking-widest">
                    {activeTerm.name}
                  </span>
                  <span className="mt-1 text-[10px] text-white/85 leading-none">
                    {activeTerm.season}令
                  </span>
                </motion.button>

                {/* 右上角多地风景切换计数、翻页与全屏查看大图按钮 */}
                <div className="absolute top-3 right-3 z-10 flex items-center gap-1.5">
                  {scenicGallery.length > 1 && (
                    <div className="flex items-center gap-0.5 rounded-full bg-black/45 backdrop-blur-md border border-white/20 p-0.5 text-white">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          goToSpot(activeSpotIdx - 1);
                        }}
                        aria-label="查看上一处节气风光"
                        className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-white/20 cursor-pointer transition-colors"
                      >
                        <ChevronLeft className="w-4 h-4" strokeWidth={1.6} />
                      </button>
                      <span className="px-1 text-[11px] font-medium tabular-nums">
                        {activeSpotIdx + 1}/{scenicGallery.length}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          goToSpot(activeSpotIdx + 1);
                        }}
                        aria-label="查看下一处节气风光"
                        className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-white/20 cursor-pointer transition-colors"
                      >
                        <ChevronRight className="w-4 h-4" strokeWidth={1.6} />
                      </button>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setMediaViewerMode('photo');
                    }}
                    aria-label="全屏查看节气风景大图"
                    className="w-9 h-9 rounded-full bg-black/45 hover:bg-black/65 backdrop-blur-md border border-white/20 text-white flex items-center justify-center cursor-pointer transition-colors"
                  >
                    <Maximize2 className="w-4 h-4" strokeWidth={1.6} />
                  </button>
                </div>

                {/* 左下角：当前预览地风物说明 */}
                <div className="absolute bottom-3 left-3 right-3 flex items-end justify-between gap-2 text-white z-10 pointer-events-none">
                  <div className="min-w-0">
                    <div className="inline-flex items-center gap-1 text-[11px] text-white/85 font-medium truncate">
                      <MapPin className="w-3.5 h-3.5 shrink-0" strokeWidth={1.5} />
                      <span>
                        {activeSpot.region} · {activeTerm.dateLabel}
                      </span>
                    </div>
                    <div className="mt-0.5 font-editorial text-[16px] font-bold tracking-wide truncate">
                      {activeSpot.destination} · {activeSpot.sceneLabel}
                    </div>
                    <p className="mt-0.5 text-[11px] text-white/85 line-clamp-1">
                      {activeSpot.highlight}
                    </p>
                  </div>
                  <span className="text-[11px] text-white/90 shrink-0 font-medium">
                    {themeMeta.name}
                  </span>
                </div>
              </div>

              {/* 同节气多地风光缩略切换带：移动端横向流畅滑动避免名称截断 */}
              <div
                role="tablist"
                aria-label={`${activeTerm.name}不同目的地风景切换`}
                className="p-2.5 bg-[var(--bg)]/60 flex sm:grid sm:grid-cols-3 gap-2 overflow-x-auto no-scrollbar scroll-px-2.5"
              >
                {scenicGallery.map((spot, idx) => {
                  const selected = idx === activeSpotIdx;
                  return (
                    <button
                      key={spot.id}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => goToSpot(idx)}
                      className={`group/thumb relative flex items-center gap-2 p-1.5 rounded-xl text-left cursor-pointer transition-all min-h-[46px] min-w-[138px] sm:min-w-0 shrink-0 ${
                        selected
                          ? 'bg-[var(--card)] ring-1.5 ring-[var(--pri)] shadow-2xs'
                          : 'bg-[var(--card)]/65 hover:bg-[var(--card)] opacity-85 hover:opacity-100'
                      }`}
                    >
                      <div className="relative w-10 h-10 rounded-lg overflow-hidden shrink-0 bg-[#1e3530]">
                        <ThemeArtwork
                          theme={spot.theme}
                          photoSrc={spot.image}
                          alt={spot.destination}
                          compact
                          className="w-full h-full"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div
                          className={`text-[12px] leading-tight truncate ${
                            selected
                              ? 'font-bold text-[var(--tx)]'
                              : 'font-semibold text-[var(--tx2)]'
                          }`}
                        >
                          {spot.destination}
                        </div>
                        <div className="mt-0.5 text-[11px] text-[var(--tx3)] truncate">
                          {spot.sceneLabel}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 右侧 / 手机端底部：时令文案 + 锦囊 + 随所选目的地联动的推荐套餐与行动按钮 */}
            <div className="p-4 sm:p-5 flex flex-col justify-between gap-4">
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="font-editorial text-[18px] font-bold text-[var(--tx)] leading-snug">
                    {activeTerm.poeticLine}
                  </h3>
                  {sceneMeta && (
                    <span className="text-[12px] font-medium text-[var(--pri-d)] dark:text-[var(--pri)] shrink-0 pt-0.5">
                      宜{sceneMeta.label}
                    </span>
                  )}
                </div>

                <p className="text-[14px] text-[var(--tx2)] leading-relaxed">
                  {activeTerm.editorialCopy}
                </p>

                <div className="pt-0.5 flex items-center gap-1.5 text-[12px] font-medium text-[var(--pri-d)] dark:text-[var(--pri)]">
                  <span className="w-6 h-6 inline-flex items-center justify-center shrink-0">
                    <Sparkles className="w-[18px] h-[18px] text-[var(--acc)]" strokeWidth={1.5} />
                  </span>
                  <span className="min-w-0">
                    {activeSpotIdx === 0
                      ? activeTerm.customAdvice
                      : `${activeSpot.destination} · ${activeSpot.highlight}`}
                  </span>
                </div>

                <ExpandableCollapse open={isTipExpanded} powerSavingMode={powerSavingMode}>
                  <div className="mt-1 rounded-xl bg-[var(--bg)] p-3 flex items-start justify-between gap-2">
                    <p className="text-[12px] text-[var(--tx2)] leading-relaxed">
                      <span className="font-semibold text-[var(--tx)]">
                        {activeTerm.name}出行锦囊：
                      </span>
                      {travelTip}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        triggerHapticFeedback('tap', !powerSavingMode);
                        setUnlockedTipTermId(null);
                      }}
                      aria-label="收起节气锦囊"
                      className="w-7 h-7 rounded-lg flex items-center justify-center text-[var(--tx3)] hover:text-[var(--tx)] shrink-0 cursor-pointer"
                    >
                      <X className="w-[18px] h-[18px]" strokeWidth={1.5} />
                    </button>
                  </div>
                </ExpandableCollapse>
              </div>

              {/* 底部推荐套餐与手机端优化行动按钮组 */}
              <div className="pt-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0 flex items-baseline justify-between sm:block gap-2">
                  <div className="text-[14px] font-semibold text-[var(--tx)] truncate">
                    {recommendedPkg.title}
                  </div>
                  <div className="text-[12px] text-[var(--tx2)] tabular-nums shrink-0 sm:mt-0.5">
                    <span className="font-bold text-[var(--acc)] text-[16px]">
                      ¥{recommendedPkg.price.toLocaleString()}
                    </span>
                    <span>{recommendedPkg.unit}</span>
                    <span aria-hidden="true"> · </span>
                    <span>{recommendedPkg.duration}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto">
                  <button
                    type="button"
                    aria-expanded={isTipExpanded}
                    onClick={() => {
                      triggerHapticFeedback('tap', !powerSavingMode);
                      setUnlockedTipTermId((prev) =>
                        prev === activeTerm.id ? null : activeTerm.id
                      );
                    }}
                    className={`min-h-[40px] px-3 rounded-xl text-[12px] font-medium inline-flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer transition-colors ${
                      isTipExpanded
                        ? 'bg-[var(--pri-xl)] text-[var(--pri-d)] dark:text-[var(--pri)]'
                        : 'bg-[var(--bg)] text-[var(--tx2)] hover:text-[var(--tx)]'
                    }`}
                  >
                    <BookOpen className="w-4 h-4 shrink-0" strokeWidth={1.5} />
                    <span>锦囊</span>
                  </button>

                  <button
                    type="button"
                    aria-pressed={isThemeFilterActive}
                    onClick={() => {
                      triggerHapticFeedback('tap', !powerSavingMode);
                      onSelectThemeFilter(
                        isThemeFilterActive ? null : activeSpot.theme
                      );
                    }}
                    className={`min-h-[40px] px-3 rounded-xl text-[12px] font-medium inline-flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer transition-colors ${
                      isThemeFilterActive
                        ? 'bg-[var(--pri-d)] text-white dark:bg-[var(--pri)] dark:text-[#0b0c0e] font-semibold'
                        : 'bg-[var(--bg)] text-[var(--tx2)] hover:text-[var(--tx)]'
                    }`}
                  >
                    <SlidersHorizontal className="w-4 h-4 shrink-0" strokeWidth={1.5} />
                    <span>
                      {isThemeFilterActive
                        ? `已筛${themeMeta.name}`
                        : `筛${themeMeta.name}`}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      triggerHapticFeedback('tap', !powerSavingMode);
                      onSelectPackage(recommendedPkg);
                    }}
                    className="flex-1 sm:flex-initial min-h-[40px] px-4 rounded-xl text-[12px] font-semibold text-white inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer hover:brightness-105 active:scale-[0.98] transition-all"
                    style={{ backgroundColor: 'var(--acc)' }}
                  >
                    <span>赴{activeSpot.destination}</span>
                    <ArrowRight className="w-4 h-4 shrink-0" strokeWidth={1.6} />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      </AnimatePresence>

      <AnimatePresence>
        {mediaViewerMode && (
          <ProductMediaViewerModal
            title={`${activeTerm.name} · 节气风光`}
            destination={activeSpot.destination}
            theme={activeSpot.theme}
            photos={scenicViewerPhotos}
            initialIndex={activeSpotIdx}
            initialMode={mediaViewerMode}
            powerSavingMode={powerSavingMode}
            onSyncIndex={setActiveSpotIdx}
            onClose={() => setMediaViewerMode(null)}
          />
        )}
      </AnimatePresence>
    </section>
  );
};
