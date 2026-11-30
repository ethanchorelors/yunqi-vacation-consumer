import React, { useEffect, useRef, useState } from 'react';
import {
  Bookmark,
  CalendarPlus,
  Check,
  Eye,
  Flame,
  Heart,
  Scale,
  Share2,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { THEME_LIBRARY } from '../data/resortData';
import { useLivePackageRating } from '../data/packageReviewsData';
import { BookingOrder, PackageItem, ThemeKey } from '../types/resort';
import { exportItineraryIcs } from '../utils/exportItineraryIcs';
import { playHeartBloomChime, triggerHapticFeedback } from '../utils/haptics';
import { HolidaySpec } from '../utils/holidayAtmosphere';
import { Highlight } from './Highlight';
import { ThemeArtwork } from './ThemeArtwork';
import { APPLE_EASE, APPLE_SPRING_SNAPPY } from '../utils/motionPrimitives';

export interface PackageCardProps {
  pkg: PackageItem;
  appliedTheme?: ThemeKey;
  onSelect: (pkg: PackageItem) => void;
  onOpenReviews?: (pkg: PackageItem) => void;
  onSharePoster?: (pkg: PackageItem) => void;
  onOpenPriceCompare?: (pkg: PackageItem) => void;
  isSaved?: boolean;
  onToggleSave?: (pkgId: string, originRect?: DOMRect) => void;
  favoriteCount?: number;
  trendBadge?: string;
  dynamicTrendTag?: string;
  dynamicTrendReason?: string;
  rankIndex?: number;
  showRating?: boolean;
  compact?: boolean;
  highlightQuery?: string;
  holidaySpec?: HolidaySpec | null;
}

function buildQuickCalendarOrder(pkg: PackageItem): BookingOrder {
  const target = new Date();
  target.setDate(target.getDate() + 7);
  const ymd = target.toISOString().slice(0, 10);
  const id = `PLAN-${pkg.id}-${ymd}`;
  return {
    id,
    packageId: pkg.id,
    packageTitle: pkg.title,
    destination: pkg.destination,
    theme: pkg.theme,
    checkInDate: ymd,
    guests: '2位成人（意向日程）',
    totalPrice: pkg.price,
    status: 'active',
    qrPassCode: `PREVIEW-${pkg.id.slice(-4).toUpperCase()}`,
    steps: pkg.services.map((srv, idx) => ({
      id: `${id}-st-${idx}`,
      day: srv.timeHint?.startsWith('D2') ? '第2天' : '第1天',
      time: srv.timeHint || '10:00',
      title: srv.title,
      merchant: srv.merchant,
      location: `${pkg.destination} · 合作点位`,
      verified: false,
      code: `PLAN-${100 + idx}`,
    })),
  };
}

export const PackageCard: React.FC<PackageCardProps> = ({
  pkg,
  appliedTheme,
  onSelect,
  onOpenReviews,
  onSharePoster,
  onOpenPriceCompare,
  isSaved = false,
  onToggleSave,
  favoriteCount,
  trendBadge,
  dynamicTrendTag,
  dynamicTrendReason,
  rankIndex,
  showRating = false,
  compact = false,
  highlightQuery,
  holidaySpec = null,
}) => {
  const effectiveTheme = appliedTheme ?? pkg.theme;
  const themeMeta = THEME_LIBRARY[pkg.theme];
  const liveSummary = useLivePackageRating(pkg);

  const [quickMenuOpen, setQuickMenuOpen] = useState(false);
  const [calendarSavedNote, setCalendarSavedNote] = useState(false);
  const [savePulseKey, setSavePulseKey] = useState(0);
  const [heartBurstKey, setHeartBurstKey] = useState(0);
  const [wishToastVisible, setWishToastVisible] = useState(false);
  const longPressTimerRef = useRef<number | null>(null);
  const saveLongPressTimerRef = useRef<number | null>(null);
  const wishToastTimerRef = useRef<number | null>(null);
  const cardContainerRef = useRef<HTMLDivElement | null>(null);
  const pointerStartRef = useRef<{ x: number; y: number } | null>(null);
  const savePointerStartRef = useRef<{ x: number; y: number } | null>(null);
  const suppressNextClickRef = useRef(false);
  const suppressSaveClickRef = useRef(false);

  const clearLongPress = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    pointerStartRef.current = null;
  };

  const clearSaveLongPress = () => {
    if (saveLongPressTimerRef.current !== null) {
      window.clearTimeout(saveLongPressTimerRef.current);
      saveLongPressTimerRef.current = null;
    }
    savePointerStartRef.current = null;
  };

  useEffect(
    () => () => {
      clearLongPress();
      clearSaveLongPress();
      if (wishToastTimerRef.current !== null) {
        window.clearTimeout(wishToastTimerRef.current);
      }
    },
    []
  );

  useEffect(() => {
    if (!quickMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setQuickMenuOpen(false);
      }
    };
    const onPointerDownOutside = (e: PointerEvent) => {
      if (
        cardContainerRef.current &&
        !cardContainerRef.current.contains(e.target as Node)
      ) {
        setQuickMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('pointerdown', onPointerDownOutside);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('pointerdown', onPointerDownOutside);
    };
  }, [quickMenuOpen]);

  const handlePointerDown = (e: React.PointerEvent<HTMLElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    pointerStartRef.current = { x: e.clientX, y: e.clientY };
    suppressNextClickRef.current = false;
    longPressTimerRef.current = window.setTimeout(() => {
      suppressNextClickRef.current = true;
      triggerHapticFeedback('save');
      setQuickMenuOpen(true);
      longPressTimerRef.current = null;
    }, 460);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (!pointerStartRef.current) return;
    const dx = Math.abs(e.clientX - pointerStartRef.current.x);
    const dy = Math.abs(e.clientY - pointerStartRef.current.y);
    if (dx > 10 || dy > 10) {
      clearLongPress();
    }
  };

  const handleAddToCalendar = (e: React.MouseEvent) => {
    e.stopPropagation();
    triggerHapticFeedback('verify');
    exportItineraryIcs(buildQuickCalendarOrder(pkg));
    setCalendarSavedNote(true);
    window.setTimeout(() => {
      setCalendarSavedNote(false);
      setQuickMenuOpen(false);
    }, 1100);
  };

  return (
    <div ref={cardContainerRef} className="relative h-full w-full">
      <motion.article
        data-theme={effectiveTheme}
        whileTap={{ scale: 0.985 }}
        transition={{ duration: 0.12 }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={clearLongPress}
        onPointerCancel={clearLongPress}
        onContextMenu={(e) => {
          e.preventDefault();
          triggerHapticFeedback('tap');
          setQuickMenuOpen(true);
        }}
        onClick={() => {
          if (suppressNextClickRef.current) {
            suppressNextClickRef.current = false;
            return;
          }
          if (quickMenuOpen) {
            setQuickMenuOpen(false);
            return;
          }
          onSelect(pkg);
        }}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onSelect(pkg);
          }
        }}
        className="group h-full bg-[var(--card)] rounded-2xl overflow-hidden surface-card-interactive cursor-pointer flex flex-col text-left select-none"
      >
        {/* 卡片媒体区（采用租户在配置产品时指定的主题插画与色彩） */}
        <div className={`relative w-full overflow-hidden ${compact ? 'h-32' : 'h-40'}`}>
          <ThemeArtwork
            theme={pkg.theme}
            gradient={pkg.gradient}
            compact={compact}
            className="w-full h-full transition-transform duration-500 ease-out group-hover:scale-[1.04]"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/10 to-transparent" />

          {/* 榜单序号（仅在榜单视图出现） */}
          {typeof rankIndex === 'number' && (
            <span
              className={`absolute top-2.5 left-2.5 w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-extrabold tabular-nums text-white shadow-sm ${
                rankIndex === 0
                  ? 'bg-amber-500'
                  : rankIndex === 1
                  ? 'bg-slate-500'
                  : rankIndex === 2
                  ? 'bg-amber-700'
                  : 'bg-black/45'
              }`}
            >
              {String(rankIndex + 1).padStart(2, '0')}
            </span>
          )}

          {/* 趋势增速角标（仅在趋势区出现） */}
          {trendBadge && (
            <span
              className={`absolute ${
                typeof rankIndex === 'number' ? 'top-2.5 left-10' : 'top-2.5 left-2.5'
              } max-w-[118px] inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/50 backdrop-blur-xs text-[10px] font-bold text-amber-200`}
            >
              <Flame className="w-3 h-3 text-amber-300 shrink-0" />
              <span className="truncate">{trendBadge}</span>
            </span>
          )}

          {/* 节日限定氛围角落装饰（随节日与产品主题色联动） */}
          {holidaySpec && (
            <div
              aria-hidden="true"
              className={`absolute ${
                typeof rankIndex === 'number' || trendBadge
                  ? 'top-2.5 right-12'
                  : 'top-2.5 left-2.5'
              } inline-flex items-center gap-1 px-2 py-1 rounded-xl bg-black/42 backdrop-blur-xs border border-white/25 text-[10px] font-bold text-white`}
            >
              {holidaySpec.particleKind === 'lantern' ? (
                <svg width="11" height="14" viewBox="0 0 12 16" className="shrink-0">
                  <rect x="4" y="1" width="4" height="1.5" fill="#fde047" />
                  <ellipse cx="6" cy="7.5" rx="4.5" ry="5" fill={holidaySpec.primaryColor} stroke="#fde047" strokeWidth="0.9" />
                  <line x1="6" y1="12.5" x2="6" y2="15.5" stroke="#fde047" strokeWidth="1" />
                </svg>
              ) : holidaySpec.particleKind === 'moon' ? (
                <svg width="12" height="12" viewBox="0 0 14 14" className="shrink-0">
                  <path
                    d="M9.8 1.8a5.4 5.4 0 1 0 2.4 9.2 4.6 4.6 0 0 1-2.4-9.2z"
                    fill="#fef08a"
                  />
                </svg>
              ) : (
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: holidaySpec.secondaryColor }}
                />
              )}
              <span>{holidaySpec.name}限定</span>
            </div>
          )}

          {/* 右上角快捷收藏按钮（抛物线飞入动画 + 长按连续心形粒子彩蛋） */}
          {onToggleSave && (
            <div className="absolute top-1.5 right-1.5">
              <AnimatePresence>
                {savePulseKey > 0 && (
                  <motion.span
                    key={`pulse-ring-${savePulseKey}`}
                    aria-hidden="true"
                    initial={{ scale: 0.65, opacity: 0.92 }}
                    animate={{ scale: 2.15, opacity: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.48, ease: APPLE_EASE }}
                    className="pointer-events-none absolute inset-0 rounded-full border-2 border-amber-300 shadow-[0_0_16px_rgba(251,191,36,0.75)]"
                  />
                )}
              </AnimatePresence>

              {/* 长按连续心形粒子彩蛋 */}
              <AnimatePresence>
                {heartBurstKey > 0 &&
                  [
                    { dx: -16, dy: -26, delay: 0, rot: -16, color: 'text-rose-400' },
                    { dx: 12, dy: -32, delay: 0.06, rot: 14, color: 'text-amber-300' },
                    { dx: -4, dy: -40, delay: 0.12, rot: -6, color: 'text-rose-500' },
                    { dx: -22, dy: -16, delay: 0.16, rot: -22, color: 'text-pink-300' },
                    { dx: 18, dy: -18, delay: 0.2, rot: 20, color: 'text-rose-400' },
                  ].map((particle, pIdx) => (
                    <motion.span
                      key={`heart-burst-${heartBurstKey}-${pIdx}`}
                      aria-hidden="true"
                      initial={{ opacity: 0, scale: 0.4, x: 0, y: 0, rotate: 0 }}
                      animate={{
                        opacity: [0, 1, 1, 0],
                        scale: [0.4, 1.15, 0.95, 0.7],
                        x: particle.dx,
                        y: particle.dy,
                        rotate: particle.rot,
                      }}
                      exit={{ opacity: 0 }}
                      transition={{
                        duration: 0.72,
                        delay: particle.delay,
                        ease: APPLE_EASE,
                      }}
                      className={`pointer-events-none absolute top-2 left-2.5 z-30 ${particle.color}`}
                    >
                      <Heart className="w-3 h-3 fill-current drop-shadow-xs" />
                    </motion.span>
                  ))}
              </AnimatePresence>

              <AnimatePresence>
                {wishToastVisible && (
                  <motion.span
                    key="wish-toast"
                    initial={{ opacity: 0, y: 4, scale: 0.92 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -2, scale: 0.94 }}
                    transition={{ duration: 0.18, ease: APPLE_EASE }}
                    className="pointer-events-none absolute top-10 right-0 z-30 px-2 py-0.5 rounded-lg bg-black/75 text-white text-[10px] font-bold whitespace-nowrap shadow-md"
                  >
                    已心愿加星
                  </motion.span>
                )}
              </AnimatePresence>

              <motion.button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  if (e.button !== 0 && e.pointerType === 'mouse') return;
                  const targetRect = e.currentTarget.getBoundingClientRect();
                  savePointerStartRef.current = { x: e.clientX, y: e.clientY };
                  suppressSaveClickRef.current = false;
                  saveLongPressTimerRef.current = window.setTimeout(() => {
                    saveLongPressTimerRef.current = null;
                    suppressSaveClickRef.current = true;
                    triggerHapticFeedback('verify', true, { silentAudio: true });
                    playHeartBloomChime();
                    setHeartBurstKey((k) => k + 1);
                    setSavePulseKey((k) => k + 1);
                    setWishToastVisible(true);
                    if (wishToastTimerRef.current !== null) {
                      window.clearTimeout(wishToastTimerRef.current);
                    }
                    wishToastTimerRef.current = window.setTimeout(() => {
                      setWishToastVisible(false);
                      wishToastTimerRef.current = null;
                    }, 1500);
                    if (!isSaved) {
                      onToggleSave(pkg.id, targetRect);
                    }
                  }, 380);
                }}
                onPointerMove={(e) => {
                  e.stopPropagation();
                  if (!savePointerStartRef.current) return;
                  const dx = Math.abs(e.clientX - savePointerStartRef.current.x);
                  const dy = Math.abs(e.clientY - savePointerStartRef.current.y);
                  if (dx > 8 || dy > 8) {
                    clearSaveLongPress();
                  }
                }}
                onPointerUp={(e) => {
                  e.stopPropagation();
                  clearSaveLongPress();
                }}
                onPointerCancel={(e) => {
                  e.stopPropagation();
                  clearSaveLongPress();
                }}
                onPointerLeave={(e) => {
                  e.stopPropagation();
                  clearSaveLongPress();
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  if (suppressSaveClickRef.current) {
                    suppressSaveClickRef.current = false;
                    return;
                  }
                  if (!isSaved) {
                    setSavePulseKey((k) => k + 1);
                  }
                  onToggleSave(pkg.id, e.currentTarget.getBoundingClientRect());
                }}
                onKeyDown={(e) => e.stopPropagation()}
                whileTap={{ scale: 0.86 }}
                animate={
                  savePulseKey > 0 && isSaved
                    ? {
                        scale: [1, 1.24, 0.94, 1.08, 1],
                        boxShadow: [
                          '0 0 0 0 rgba(251, 191, 36, 0)',
                          '0 0 18px 4px rgba(251, 191, 36, 0.68)',
                          '0 2px 6px 0 rgba(0, 0, 0, 0.14)',
                        ],
                      }
                    : { scale: 1 }
                }
                transition={{ duration: 0.42, ease: APPLE_EASE }}
                aria-label={
                  isSaved
                    ? `取消收藏 ${pkg.title}（长按可送出心愿绽放）`
                    : `收藏 ${pkg.title}（长按可送出心愿绽放）`
                }
                title="点击收藏 · 长按心愿绽放"
                aria-pressed={isSaved}
                className={`relative w-10 h-10 rounded-full flex items-center justify-center backdrop-blur-xs cursor-pointer transition-colors ${
                  isSaved
                    ? 'bg-white text-[var(--acc)] shadow-xs'
                    : 'bg-black/38 text-white hover:bg-black/55'
                }`}
              >
                <AnimatePresence>
                  {savePulseKey > 0 && (
                    <motion.span
                      key={`glow-flash-${savePulseKey}`}
                      aria-hidden="true"
                      initial={{ scale: 0.4, opacity: 0.85 }}
                      animate={{ scale: 1.35, opacity: 0 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.36 }}
                      className="pointer-events-none absolute inset-0 rounded-full bg-amber-300/60"
                    />
                  )}
                </AnimatePresence>
                <motion.span
                  key={`icon-${isSaved ? 'saved' : 'unsaved'}-${savePulseKey}`}
                  initial={savePulseKey > 0 ? { scale: 0.65, rotate: -14 } : false}
                  animate={{ scale: 1, rotate: 0 }}
                  transition={{ type: 'spring', stiffness: 520, damping: 20 }}
                  className="relative w-6 h-6 flex items-center justify-center"
                >
                  <Bookmark
                    className={`w-[18px] h-[18px] ${isSaved ? 'fill-current' : ''}`}
                    strokeWidth={1.5}
                  />
                </motion.span>
              </motion.button>
            </div>
          )}

          {/* 底部轻量目的地与销量信息 */}
          <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-white text-[12px] font-medium">
            <span className="inline-flex items-center gap-2 drop-shadow-xs truncate">
              <span
                className="w-2 h-2 rounded-full border border-white/75 shrink-0"
                style={{ backgroundColor: themeMeta.swatch }}
              />
              <span className="truncate">
                <Highlight
                  text={pkg.destination}
                  query={highlightQuery}
                  markClassName="bg-amber-300 text-slate-950 font-bold px-0.5 rounded-xs"
                />
              </span>
            </span>
            {showRating ? (
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  triggerHapticFeedback('tap');
                  (onOpenReviews ?? onSelect)(pkg);
                }}
                aria-label={`查看 ${liveSummary.averageRating.toFixed(1)} 分 ${liveSummary.totalReviews} 条评价`}
                className="inline-flex items-center gap-1 tabular-nums drop-shadow-xs shrink-0 rounded-md px-1.5 py-0.5 bg-black/35 hover:bg-black/55 backdrop-blur-xs transition-colors cursor-pointer"
              >
                <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" strokeWidth={1.5} />
                <span>{liveSummary.averageRating.toFixed(1)}</span>
                <span className="text-[10.5px] opacity-85">
                  ({liveSummary.totalReviews})
                </span>
              </button>
            ) : (
              <span className="tabular-nums opacity-90 drop-shadow-xs shrink-0">
                已售 {pkg.soldCount}
              </span>
            )}
          </div>
        </div>

        {/* 卡片信息区：极简排版层级 + 4px 栅格 */}
        <div className={`${compact ? 'p-4' : 'p-5'} flex-1 flex flex-col justify-between gap-4`}>
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2 text-[12px]">
              <div className="flex items-center gap-1 text-[var(--tx2)] font-normal truncate">
                <span>
                  <Highlight text={`${themeMeta.name}主题`} query={highlightQuery} />
                </span>
                <span aria-hidden="true">·</span>
                <span>{pkg.duration}</span>
                {!compact && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>
                      <Highlight text={pkg.sceneTag} query={highlightQuery} />
                    </span>
                  </>
                )}
              </div>
              {dynamicTrendTag ? (
                <span
                  title={dynamicTrendReason}
                  className="font-semibold text-[var(--acc)] whitespace-nowrap shrink-0"
                >
                  {dynamicTrendTag}
                </span>
              ) : !showRating ? (
                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    triggerHapticFeedback('tap');
                    (onOpenReviews ?? onSelect)(pkg);
                  }}
                  aria-label={`查看 ${liveSummary.averageRating.toFixed(1)} 分 ${liveSummary.totalReviews} 条评价`}
                  className="inline-flex items-center gap-0.5 font-semibold text-[var(--tx2)] hover:text-[var(--pri-d)] dark:hover:text-[var(--pri)] whitespace-nowrap shrink-0 tabular-nums cursor-pointer"
                >
                  <Star className="w-3 h-3 fill-amber-400 text-amber-400 shrink-0" strokeWidth={1.5} />
                  <span>{liveSummary.averageRating.toFixed(1)}</span>
                </button>
              ) : null}
            </div>

            <h3 className={`font-semibold text-[var(--tx)] leading-snug line-clamp-2 ${compact ? 'text-[14px]' : 'text-[16px]'}`}>
              <Highlight text={pkg.title} query={highlightQuery} />
            </h3>

            <p className={`text-[12px] text-[var(--tx2)] font-normal leading-relaxed ${compact ? 'line-clamp-1' : 'line-clamp-2'}`}>
              <Highlight text={pkg.summary} query={highlightQuery} />
            </p>
          </div>

          <div className="space-y-3">
            <div className="flex items-baseline justify-between gap-2">
              <div className="flex items-baseline gap-1 min-w-0">
                <span className="text-[16px] font-bold tabular-nums text-[var(--acc)]">
                  ¥{pkg.price.toLocaleString()}
                </span>
                <span className="text-[12px] text-[var(--tx2)] font-normal">
                  {pkg.unit}
                </span>
                {pkg.originalPrice && pkg.originalPrice > pkg.price && (
                  <span className="text-[12px] text-[var(--tx3)] line-through tabular-nums truncate">
                    ¥{pkg.originalPrice.toLocaleString()}
                  </span>
                )}
              </div>
              {typeof favoriteCount === 'number' && !compact ? (
                <span className="text-[12px] font-normal text-[var(--tx2)] tabular-nums shrink-0">
                  {favoriteCount} 收藏
                </span>
              ) : (
                <span className="text-[12px] font-normal text-[var(--tx3)] tabular-nums shrink-0">
                  {pkg.serviceCount}项含
                </span>
              )}
            </div>

            {(onSharePoster || onOpenPriceCompare) && (
              <div className="flex items-center justify-between gap-2 transition-all duration-200 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:translate-y-0.5 [@media(hover:hover)]:pointer-events-none group-hover:opacity-100 group-hover:translate-y-0 group-hover:pointer-events-auto group-focus-within:opacity-100 group-focus-within:translate-y-0 group-focus-within:pointer-events-auto">
                {onSharePoster && (
                  <button
                    type="button"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      triggerHapticFeedback('tap');
                      onSharePoster(pkg);
                    }}
                    onKeyDown={(e) => e.stopPropagation()}
                    className="flex-1 min-w-0 inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg bg-[var(--bg)] hover:bg-[var(--line2)] text-[12px] font-medium text-[var(--tx)] active:scale-[0.97] transition-all cursor-pointer whitespace-nowrap min-h-[40px]"
                  >
                    <span className="w-6 h-6 inline-flex items-center justify-center shrink-0">
                      <Sparkles className="w-[18px] h-[18px] text-[var(--acc)]" strokeWidth={1.5} />
                    </span>
                    <span className="truncate">分享海报</span>
                  </button>
                )}

                {onOpenPriceCompare && (
                  <button
                    type="button"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      triggerHapticFeedback('tap');
                      onOpenPriceCompare(pkg);
                    }}
                    onKeyDown={(e) => e.stopPropagation()}
                    aria-label={`打开 ${pkg.title} AI 比价助手`}
                    title="AI 比价助手"
                    className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg bg-[var(--bg)] hover:bg-[var(--line2)] text-[12px] font-medium text-[var(--acc)] active:scale-[0.97] transition-all cursor-pointer whitespace-nowrap shrink-0 min-h-[40px]"
                  >
                    <span className="w-6 h-6 inline-flex items-center justify-center shrink-0">
                      <Scale className="w-[18px] h-[18px]" strokeWidth={1.5} />
                    </span>
                    <span>比价</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </motion.article>

      {/* 长按快捷悬浮菜单 */}
      <AnimatePresence>
        {quickMenuOpen && (
          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 4 }}
            transition={APPLE_SPRING_SNAPPY}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            role="menu"
            aria-label={`${pkg.title} 快捷操作`}
            className="absolute inset-x-2 top-1/2 -translate-y-1/2 z-30 rounded-2xl bg-[var(--card)]/95 backdrop-blur-md border border-[var(--pri)]/35 shadow-2xl p-2 space-y-1"
          >
            <div className="flex items-center justify-between px-2 py-1 border-b border-[var(--line2)]">
              <span className="text-[11px] font-semibold text-[var(--tx2)] truncate">
                {pkg.destination} · 快捷操作
              </span>
              <button
                type="button"
                onClick={() => setQuickMenuOpen(false)}
                aria-label="关闭快捷菜单"
                className="w-7 h-7 rounded-full flex items-center justify-center text-[var(--tx3)] hover:bg-[var(--bg)] cursor-pointer"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setQuickMenuOpen(false);
                onSelect(pkg);
              }}
              className="w-full min-h-[40px] px-2.5 py-2 rounded-xl hover:bg-[var(--pri-xl)] flex items-center gap-2 text-xs font-semibold text-[var(--tx)] cursor-pointer text-left transition-colors"
            >
              <Eye className="w-[18px] h-[18px] text-[var(--pri-d)] dark:text-[var(--pri)] shrink-0" strokeWidth={1.5} />
              <span>查看详情</span>
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={handleAddToCalendar}
              className="w-full min-h-[40px] px-2.5 py-2 rounded-xl hover:bg-[var(--pri-xl)] flex items-center gap-2 text-xs font-semibold text-[var(--tx)] cursor-pointer text-left transition-colors"
            >
              {calendarSavedNote ? (
                <Check className="w-[18px] h-[18px] text-emerald-600 shrink-0" strokeWidth={1.5} />
              ) : (
                <CalendarPlus className="w-[18px] h-[18px] text-[var(--pri-d)] dark:text-[var(--pri)] shrink-0" strokeWidth={1.5} />
              )}
              <span>{calendarSavedNote ? '已导出行程日历 (.ics)' : '添加到日历'}</span>
            </button>

            {onOpenPriceCompare && (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setQuickMenuOpen(false);
                  onOpenPriceCompare(pkg);
                }}
                className="w-full min-h-[40px] px-2.5 py-2 rounded-xl hover:bg-[var(--acc-l)] flex items-center gap-2 text-xs font-semibold text-[var(--tx)] cursor-pointer text-left transition-colors"
              >
                <Scale className="w-[18px] h-[18px] text-[var(--acc)] shrink-0" strokeWidth={1.5} />
                <span>AI 比价助手</span>
              </button>
            )}

            {onSharePoster && (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setQuickMenuOpen(false);
                  onSharePoster(pkg);
                }}
                className="w-full min-h-[40px] px-2.5 py-2 rounded-xl hover:bg-[var(--pri-xl)] flex items-center gap-2 text-xs font-semibold text-[var(--tx)] cursor-pointer text-left transition-colors"
              >
                <Share2 className="w-[18px] h-[18px] text-[var(--acc)] shrink-0" strokeWidth={1.5} />
                <span>分享海报</span>
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
