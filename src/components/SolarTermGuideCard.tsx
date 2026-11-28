import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, ChevronDown, ChevronUp, Compass, SlidersHorizontal, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { PACKAGES, SCENES, THEME_LIBRARY } from '../data/resortData';
import { PackageItem, ThemeKey } from '../types/resort';
import { triggerHapticFeedback } from '../utils/haptics';
import { APPLE_EASE } from '../utils/motionPrimitives';
import {
  getSolarTermTravelTip,
  resolveCurrentMonthSolarTerms,
  SolarTermMotif,
} from '../utils/solarTerms';

interface SolarTermGuideCardProps {
  selectedThemeFilter: ThemeKey | null;
  powerSavingMode?: boolean;
  onSelectThemeFilter: (theme: ThemeKey | null) => void;
  onSelectPackage: (pkg: PackageItem) => void;
}

const SeasonalBackdropSvg: React.FC<{ motif: SolarTermMotif }> = ({ motif }) => {
  switch (motif) {
    case 'snow':
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 140 100"
          className="w-36 h-24 text-[var(--pri)] opacity-[0.14] dark:opacity-[0.22]"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinecap="round"
        >
          <path d="M98 16v24M87.6 22l20.8 12M108.4 22L87.6 34" />
          <path d="M122 50v16M115 54l14 8M129 54l-14 8" />
          <circle cx="72" cy="24" r="2.2" fill="currentColor" stroke="none" />
          <circle cx="116" cy="78" r="1.8" fill="currentColor" stroke="none" />
          <circle cx="84" cy="64" r="1.6" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'bamboo':
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 140 100"
          className="w-36 h-24 text-[var(--pri)] opacity-[0.14] dark:opacity-[0.22]"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        >
          <path d="M104 94c2-24 4-48 8-80" />
          <path d="M106 42c-10-4-16-2-20 4 8 2 14 0 20-4Z" fill="currentColor" />
          <path d="M109 28c9-6 16-5 21 0-7 4-14 4-21 0Z" fill="currentColor" />
          <path d="M122 94c1-18 3-34 6-54" />
          <path d="M124 62c-9-4-14-2-18 3 7 2 12 0 18-3Z" fill="currentColor" />
        </svg>
      );
    case 'blossom':
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 140 100"
          className="w-36 h-24 text-[var(--pri)] opacity-[0.15] dark:opacity-[0.22]"
          fill="currentColor"
        >
          <circle cx="104" cy="26" r="4.5" />
          <circle cx="113" cy="31" r="4.5" />
          <circle cx="109" cy="40" r="4.5" />
          <circle cx="99" cy="39" r="4.5" />
          <circle cx="96" cy="30" r="4.5" />
          <circle cx="122" cy="64" r="3" opacity="0.7" />
          <circle cx="82" cy="54" r="2.5" opacity="0.6" />
        </svg>
      );
    case 'wave':
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 140 100"
          className="w-36 h-24 text-[var(--pri)] opacity-[0.14] dark:opacity-[0.22]"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
        >
          <path d="M46 58c12-10 24-10 36 0s24 10 36 0 18-10 26 0" />
          <path d="M60 74c12-9 24-9 36 0s22 9 34 0" />
          <circle cx="114" cy="26" r="9" />
        </svg>
      );
    case 'leaf':
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 140 100"
          className="w-36 h-24 text-[var(--pri)] opacity-[0.14] dark:opacity-[0.22]"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        >
          <path
            d="M114 18c-16 6-24 20-20 36 16-4 26-18 20-36Z"
            fill="currentColor"
            fillOpacity="0.35"
          />
          <path d="M94 54l16-24" />
          <path d="M122 62c-10 3-14 11-12 20 10-2 15-10 12-20Z" />
        </svg>
      );
    case 'rain':
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 140 100"
          className="w-36 h-24 text-[var(--pri)] opacity-[0.15] dark:opacity-[0.22]"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        >
          <path d="M92 18l-8 20M108 14l-10 26M124 24l-8 20M98 50l-6 14M118 56l-6 16" />
        </svg>
      );
    case 'moon':
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 140 100"
          className="w-36 h-24 text-[var(--pri)] opacity-[0.14] dark:opacity-[0.22]"
          fill="currentColor"
        >
          <path d="M114 16a18 18 0 1 0 18 22 14 14 0 1 1-18-22Z" />
          <circle cx="84" cy="28" r="1.8" />
          <circle cx="96" cy="54" r="1.5" />
        </svg>
      );
    case 'tea':
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 140 100"
          className="w-36 h-24 text-[var(--pri)] opacity-[0.14] dark:opacity-[0.22]"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        >
          <path d="M96 42c-4-7 4-13 0-20M108 40c-4-7 4-13 0-20" />
          <path d="M84 48h36v10c0 10-8 16-18 16s-18-6-18-16V48Z" />
          <path d="M120 52h5a5 5 0 0 1 0 10h-5" />
        </svg>
      );
    default:
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 140 100"
          className="w-36 h-24 text-[var(--pri)] opacity-[0.14] dark:opacity-[0.22]"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        >
          <circle cx="110" cy="34" r="12" />
          <path d="M110 14v4M110 50v4M90 34h4M126 34h4M96 20l3 3M121 45l3 3M124 20l-3 3M99 45l-3 3" />
        </svg>
      );
  }
};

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
  const [unlockedTipTermId, setUnlockedTipTermId] = useState<string | null>(null);
  const [isDetailsExpanded, setIsDetailsExpanded] = useState(false);
  const [sealPulseKey, setSealPulseKey] = useState(0);
  const sealLongPressTimerRef = useRef<number | null>(null);
  const sealPointerStartRef = useRef<{ x: number; y: number } | null>(null);
  const suppressSealClickRef = useRef(false);

  const clearSealLongPress = () => {
    if (sealLongPressTimerRef.current !== null) {
      window.clearTimeout(sealLongPressTimerRef.current);
      sealLongPressTimerRef.current = null;
    }
    sealPointerStartRef.current = null;
  };

  useEffect(() => () => clearSealLongPress(), []);

  const activeTerm = monthSolarState.terms[selectedIdx];
  const recommendedPkg = useMemo(
    () =>
      PACKAGES.find((p) => p.id === activeTerm.recommendedPackageId) ??
      PACKAGES.find((p) => p.theme === activeTerm.theme) ??
      PACKAGES[0],
    [activeTerm.recommendedPackageId, activeTerm.theme]
  );

  const themeMeta = THEME_LIBRARY[activeTerm.theme];
  const sceneMeta = SCENES.find((s) => s.id === activeTerm.sceneId);
  const isThemeFilterActive = selectedThemeFilter === activeTerm.theme;
  const isTipExpanded = unlockedTipTermId === activeTerm.id;
  const travelTip = getSolarTermTravelTip(activeTerm);

  return (
    <section
      aria-label="节气度假指南"
      data-theme={activeTerm.theme}
      className="relative overflow-hidden rounded-3xl bg-[var(--card)] surface-card p-4 sm:p-5 transition-colors"
    >
      {/* 极简时令氛围底纹（右上角轻量点缀，不遮挡阅读） */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-2 -right-2 select-none"
      >
        <SeasonalBackdropSvg motif={activeTerm.motif} />
      </div>

      <div className="relative z-10 space-y-4">
        {/* 头部行：标题 + 当月双节气切换 + 展开/收起 */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 inline-flex items-center justify-center text-[var(--pri)] shrink-0">
                <Compass className="w-[18px] h-[18px]" strokeWidth={1.5} />
              </span>
              <h2 className="text-[18px] font-semibold tracking-tight text-[var(--tx)] whitespace-nowrap">
                节气度假指南
              </h2>
            </div>
            <p className="mt-1 text-[12px] font-normal text-[var(--tx2)] truncate tabular-nums">
              {monthSolarState.monthLabel} · {activeTerm.dateLabel} ·{' '}
              {activeTerm.season}季时令
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div
              role="tablist"
              aria-label={`${monthSolarState.monthLabel}关联节气`}
              className="inline-flex items-center p-1 rounded-xl bg-[var(--bg)] shrink-0"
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
                    className={`min-h-[32px] px-3 py-1 rounded-lg text-[12px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-[var(--card)] text-[var(--tx)]'
                        : 'text-[var(--tx2)] hover:text-[var(--tx)]'
                    }`}
                  >
                    {term.name}
                    {typedIdx === monthSolarState.activeTermIndex ? '·当令' : ''}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              aria-expanded={isDetailsExpanded}
              aria-label={isDetailsExpanded ? '收起节气详情' : '展开节气详情'}
              onClick={() => {
                triggerHapticFeedback('tap', !powerSavingMode);
                setIsDetailsExpanded((prev) => !prev);
              }}
              className="w-9 h-9 rounded-xl bg-[var(--bg)] text-[var(--tx2)] hover:text-[var(--tx)] flex items-center justify-center cursor-pointer transition-colors"
            >
              <span className="w-6 h-6 inline-flex items-center justify-center">
                {isDetailsExpanded ? (
                  <ChevronUp className="w-[18px] h-[18px]" strokeWidth={1.5} />
                ) : (
                  <ChevronDown className="w-[18px] h-[18px]" strokeWidth={1.5} />
                )}
              </span>
            </button>
          </div>
        </div>

        {/* 中部文化核心区：方圆印章 + 节气诗意与时令度假场景 */}
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={activeTerm.id}
            initial={powerSavingMode ? { opacity: 0 } : { opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={powerSavingMode ? { opacity: 0 } : { opacity: 0, y: -4 }}
            transition={{ duration: powerSavingMode ? 0.1 : 0.2, ease: APPLE_EASE }}
            className="flex items-center gap-3"
          >
            {/* 传统节气印章徽记（点击切换锦囊 · 长按解锁锦囊并联动筛主题） */}
            <motion.button
              type="button"
              whileTap={powerSavingMode ? undefined : { scale: 0.93 }}
              onPointerDown={(e) => {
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
                    onSelectThemeFilter(activeTerm.theme);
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
              aria-label={`长按印章解锁${activeTerm.name}出行锦囊并筛选${themeMeta.name}主题`}
              title="点击或长按解锁节气出行锦囊"
              className={`relative w-12 h-12 rounded-2xl border flex flex-col items-center justify-center shrink-0 select-none cursor-pointer transition-colors ${
                isTipExpanded
                  ? 'border-[var(--pri)] bg-[var(--pri-l)]'
                  : 'border-[var(--pri)]/25 bg-[var(--pri-xl)] hover:border-[var(--pri)]/50'
              }`}
            >
              {!powerSavingMode && sealPulseKey > 0 && (
                <motion.span
                  key={`seal-ripple-${sealPulseKey}`}
                  aria-hidden="true"
                  initial={{ scale: 0.85, opacity: 0.7 }}
                  animate={{ scale: 1.4, opacity: 0 }}
                  transition={{ duration: 0.42, ease: APPLE_EASE }}
                  className="pointer-events-none absolute inset-0 rounded-2xl border border-[var(--pri)]"
                />
              )}
              <span className="font-editorial text-[16px] font-bold leading-none text-[var(--pri-d)] dark:text-[var(--pri)] tracking-widest">
                {activeTerm.name}
              </span>
              <span className="mt-1 text-[9px] font-medium text-[var(--tx3)] leading-none">
                {activeTerm.season}令
              </span>
            </motion.button>

            <div className="min-w-0 flex-1">
              <h3 className="text-[15px] font-semibold text-[var(--tx)] leading-snug text-balance truncate">
                {activeTerm.poeticLine}
              </h3>
              <p className="mt-1 text-[12px] text-[var(--tx2)] leading-relaxed truncate">
                <span className="font-medium text-[var(--tx)]">
                  {activeTerm.sceneLabel}
                </span>
                <span aria-hidden="true"> · </span>
                <span>
                  {activeTerm.destination} · {themeMeta.name}主题
                </span>
              </p>
              {isDetailsExpanded && (
                <div className="mt-2 space-y-1">
                  <p className="text-[12px] text-[var(--tx2)] leading-relaxed">
                    {activeTerm.customAdvice}
                  </p>
                  {sceneMeta && (
                    <div className="text-[12px] text-[var(--tx3)]">
                      宜{sceneMeta.label}
                    </div>
                  )}
                </div>
              )}
            </div>

            {!isDetailsExpanded && (
              <button
                type="button"
                onClick={() => {
                  triggerHapticFeedback('tap', !powerSavingMode);
                  onSelectPackage(recommendedPkg);
                }}
                className="min-h-[36px] px-3 py-1.5 rounded-xl text-[12px] font-semibold text-white inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer hover:brightness-105 active:scale-[0.98] transition-all"
                style={{ backgroundColor: 'var(--acc)' }}
              >
                <span>赴{activeTerm.destination}</span>
                <span className="w-6 h-6 inline-flex items-center justify-center shrink-0">
                  <ArrowRight className="w-[18px] h-[18px]" strokeWidth={1.5} />
                </span>
              </button>
            )}
          </motion.div>
        </AnimatePresence>

        <AnimatePresence initial={false}>
          {isTipExpanded && (
            <motion.div
              key={`tip-${activeTerm.id}`}
              initial={powerSavingMode ? { opacity: 0 } : { opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={powerSavingMode ? { opacity: 0 } : { opacity: 0, y: -4 }}
              transition={{ duration: powerSavingMode ? 0.1 : 0.2, ease: APPLE_EASE }}
              className="pt-2 flex items-start justify-between gap-3"
            >
              <p className="text-[12px] text-[var(--tx2)] leading-relaxed">
                <span className="font-semibold text-[var(--tx)]">
                  {activeTerm.name}锦囊：
                </span>
                {travelTip}
              </p>
              <button
                type="button"
                onClick={() => setUnlockedTipTermId(null)}
                aria-label="收起节气锦囊"
                className="w-7 h-7 rounded-full flex items-center justify-center text-[var(--tx3)] hover:text-[var(--tx)] shrink-0 cursor-pointer"
              >
                <X className="w-[18px] h-[18px]" strokeWidth={1.5} />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* 底部操作条：展开节气详情时展示完整套餐推荐与筛选操作 */}
        <AnimatePresence initial={false}>
          {isDetailsExpanded && (
            <motion.div
              key="solar-term-footer"
              initial={powerSavingMode ? { opacity: 0 } : { opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={powerSavingMode ? { opacity: 0 } : { opacity: 0, y: -4 }}
              transition={{ duration: powerSavingMode ? 0.1 : 0.18, ease: APPLE_EASE }}
              className="pt-2 flex flex-wrap items-center justify-between gap-3"
            >
              <div className="min-w-0 flex-1">
                <div className="text-[12px] font-medium text-[var(--tx2)] truncate">
                  {recommendedPkg.title}
                </div>
                <div className="text-[12px] text-[var(--tx3)] tabular-nums mt-1">
                  <span className="font-bold text-[var(--acc)] text-[14px]">
                    ¥{recommendedPkg.price.toLocaleString()}
                  </span>
                  <span>{recommendedPkg.unit}</span>
                  <span aria-hidden="true"> · </span>
                  <span>{recommendedPkg.duration}</span>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  aria-pressed={isThemeFilterActive}
                  onClick={() => {
                    triggerHapticFeedback('tap', !powerSavingMode);
                    onSelectThemeFilter(
                      isThemeFilterActive ? null : activeTerm.theme
                    );
                  }}
                  className={`min-h-[36px] px-3 py-1.5 rounded-xl text-[12px] font-medium inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    isThemeFilterActive
                      ? 'bg-[var(--tx)] text-[var(--card)]'
                      : 'bg-[var(--bg)] text-[var(--tx2)] hover:text-[var(--tx)]'
                  }`}
                >
                  <span className="w-6 h-6 inline-flex items-center justify-center shrink-0">
                    <SlidersHorizontal className="w-[18px] h-[18px]" strokeWidth={1.5} />
                  </span>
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
                  className="min-h-[36px] px-4 py-1.5 rounded-xl text-[12px] font-semibold text-white inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer hover:brightness-105 active:scale-[0.98] transition-all"
                  style={{ backgroundColor: 'var(--acc)' }}
                >
                  <span>赴{activeTerm.destination}</span>
                  <span className="w-6 h-6 inline-flex items-center justify-center shrink-0">
                    <ArrowRight className="w-[18px] h-[18px]" strokeWidth={1.5} />
                  </span>
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
};
