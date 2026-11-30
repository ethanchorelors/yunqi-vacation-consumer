import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  animate,
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
} from 'motion/react';
import { ResortGalleryPhoto } from '../data/resortImagery';
import { GradientSlot, ThemeKey } from '../types/resort';
import { triggerHapticFeedback } from '../utils/haptics';
import { APPLE_EASE, APPLE_SPRING_SNAPPY } from '../utils/motionPrimitives';
import { ThemeArtwork } from './ThemeArtwork';

const SLIDE_DURATION_MS = 3800;
const MIN_ZOOM = 1;
const MAX_ZOOM = 3;

const KEN_BURNS_PRESETS = [
  { fromScale: 1.0, toScale: 1.11, fromX: -12, toX: 12, fromY: 6, toY: -8 },
  { fromScale: 1.1, toScale: 1.01, fromX: 14, toX: -10, fromY: -6, toY: 8 },
  { fromScale: 1.02, toScale: 1.12, fromX: -8, toX: 10, fromY: -10, toY: 6 },
  { fromScale: 1.09, toScale: 1.0, fromX: 10, toX: -14, fromY: 8, toY: -6 },
  { fromScale: 1.01, toScale: 1.1, fromX: 0, toX: -12, fromY: 10, toY: -10 },
];

function formatTimecode(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const mins = String(Math.floor(totalSec / 60)).padStart(2, '0');
  const secs = String(totalSec % 60).padStart(2, '0');
  return `${mins}:${secs}`;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export interface ProductMediaViewerModalProps {
  title: string;
  destination: string;
  theme: ThemeKey;
  gradient?: GradientSlot;
  photos: ResortGalleryPhoto[];
  initialIndex: number;
  initialMode: 'photo' | 'reel';
  initialZoom?: number;
  powerSavingMode?: boolean;
  onSyncIndex?: (idx: number) => void;
  onClose: () => void;
}

export const ProductMediaViewerModal: React.FC<ProductMediaViewerModalProps> = ({
  title,
  destination,
  theme,
  gradient = 'g1',
  photos,
  initialIndex,
  initialMode,
  initialZoom = 1,
  powerSavingMode = false,
  onSyncIndex,
  onClose,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const shouldReduceMotion = Boolean(prefersReducedMotion || powerSavingMode);
  const total = photos.length;
  const safeInitial =
    total > 0 ? ((initialIndex % total) + total) % total : 0;
  const clampedInitialZoom =
    initialMode === 'photo' ? clamp(initialZoom, MIN_ZOOM, MAX_ZOOM) : 1;

  const [currentIdx, setCurrentIdx] = useState(safeInitial);
  const [mode, setMode] = useState<'photo' | 'reel'>(initialMode);
  const [isPlaying, setIsPlaying] = useState(initialMode === 'reel');
  const [slideProgress, setSlideProgress] = useState(0);
  const [zoomScale, setZoomScale] = useState<number>(clampedInitialZoom);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [isDraggingPan, setIsDraggingPan] = useState(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const thumbRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const zoomScaleRef = useRef<number>(clampedInitialZoom);

  // Motion values for silky 60fps zoom, pan & swipe feedback
  const zoomMv = useMotionValue(clampedInitialZoom);
  const panX = useMotionValue(0);
  const panY = useMotionValue(0);
  const swipeX = useMotionValue(0);

  // Gesture state refs
  const activePointerRef = useRef<{
    id: number;
    startX: number;
    startY: number;
    startPanX: number;
    startPanY: number;
    moved: boolean;
  } | null>(null);
  const pinchStateRef = useRef<{
    startDist: number;
    startScale: number;
    startPanX: number;
    startPanY: number;
    midX: number;
    midY: number;
  } | null>(null);
  const isPinchingRef = useRef(false);
  const suppressClickRef = useRef(false);

  const safeIdx = total > 0 ? ((currentIdx % total) + total) % total : 0;
  const activePhoto = photos[safeIdx];
  const isZoomed = zoomScale > 1.03;

  const getPanBounds = useCallback((scale: number) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect || scale <= 1) return { maxX: 0, maxY: 0 };
    return {
      maxX: (rect.width * (scale - 1)) / 2,
      maxY: (rect.height * (scale - 1)) / 2,
    };
  }, []);

  const applyZoomAndPan = useCallback(
    (nextScale: number, targetPanX: number, targetPanY: number, immediate = false) => {
      const clampedScale = clamp(Number(nextScale.toFixed(2)), MIN_ZOOM, MAX_ZOOM);
      const { maxX, maxY } = getPanBounds(clampedScale);
      const nextX = clampedScale <= 1.02 ? 0 : clamp(targetPanX, -maxX, maxX);
      const nextY = clampedScale <= 1.02 ? 0 : clamp(targetPanY, -maxY, maxY);

      zoomScaleRef.current = clampedScale;
      setZoomScale(clampedScale);

      if (immediate || shouldReduceMotion) {
        zoomMv.set(clampedScale);
        panX.set(nextX);
        panY.set(nextY);
      } else {
        animate(zoomMv, clampedScale, APPLE_SPRING_SNAPPY);
        animate(panX, nextX, APPLE_SPRING_SNAPPY);
        animate(panY, nextY, APPLE_SPRING_SNAPPY);
      }
    },
    [getPanBounds, panX, panY, shouldReduceMotion, zoomMv]
  );

  const resetZoom = useCallback(
    (immediate = false) => {
      applyZoomAndPan(1, 0, 0, immediate);
      swipeX.set(0);
    },
    [applyZoomAndPan, swipeX]
  );

  useEffect(() => {
    onSyncIndex?.(safeIdx);
  }, [safeIdx, onSyncIndex]);

  useEffect(() => {
    thumbRefs.current[safeIdx]?.scrollIntoView({
      behavior: shouldReduceMotion ? 'auto' : 'smooth',
      inline: 'center',
      block: 'nearest',
    });
  }, [safeIdx, shouldReduceMotion]);

  // Subtle preload for the next photo in sequence
  useEffect(() => {
    if (total <= 1) return;
    const nextPhoto = photos[(safeIdx + 1) % total];
    if (!nextPhoto?.src) return;
    const preloadImg = new window.Image();
    preloadImg.referrerPolicy = 'no-referrer';
    preloadImg.src = nextPhoto.src;
  }, [photos, safeIdx, total]);

  // Real-time reel playback progress loop
  useEffect(() => {
    if (mode !== 'reel' || !isPlaying || total === 0) return;
    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      if (document.visibilityState === 'hidden') {
        lastTs = now;
        rafId = window.requestAnimationFrame(tick);
        return;
      }
      const dt = Math.min(64, Math.max(0, now - lastTs));
      lastTs = now;
      setSlideProgress((prev) => {
        const next = prev + dt / SLIDE_DURATION_MS;
        if (next >= 1) {
          setDirection(1);
          setCurrentIdx((idx) => (total > 0 ? (idx + 1) % total : 0));
          return 0;
        }
        return next;
      });
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [mode, isPlaying, total]);

  const jumpToIndex = useCallback(
    (nextIdx: number, dirHint?: 1 | -1) => {
      if (total === 0) return;
      const normalized = ((nextIdx % total) + total) % total;
      setDirection(dirHint ?? (normalized >= safeIdx ? 1 : -1));
      setCurrentIdx(normalized);
      setSlideProgress(0);
      resetZoom(true);
    },
    [total, safeIdx, resetZoom]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        if (total === 0) return;
        setDirection(-1);
        setCurrentIdx((idx) => (idx - 1 + total) % total);
        setSlideProgress(0);
        resetZoom(true);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        if (total === 0) return;
        setDirection(1);
        setCurrentIdx((idx) => (idx + 1) % total);
        setSlideProgress(0);
        resetZoom(true);
      } else if (e.key === ' ') {
        if (mode === 'reel') {
          e.preventDefault();
          setIsPlaying((p) => !p);
        }
      } else if (e.key === '+' || e.key === '=') {
        if (mode === 'photo') {
          e.preventDefault();
          applyZoomAndPan(zoomScaleRef.current + 0.5, panX.get(), panY.get());
        }
      } else if (e.key === '-' || e.key === '_') {
        if (mode === 'photo') {
          e.preventDefault();
          applyZoomAndPan(zoomScaleRef.current - 0.5, panX.get(), panY.get());
        }
      } else if (e.key === '0') {
        if (mode === 'photo') {
          e.preventDefault();
          resetZoom();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mode, total, applyZoomAndPan, panX, panY, resetZoom]);

  const handleSwitchMode = (nextMode: 'photo' | 'reel') => {
    triggerHapticFeedback('tap', !shouldReduceMotion);
    setMode(nextMode);
    if (nextMode === 'reel') {
      resetZoom(true);
      setSlideProgress(0);
      setIsPlaying(true);
    } else {
      setIsPlaying(false);
    }
  };

  // Click-to-magnify centered near click coordinates
  const handleStageClickMagnify = (clientX: number, clientY: number) => {
    if (mode !== 'photo') return;
    triggerHapticFeedback('tap', !shouldReduceMotion);
    if (zoomScaleRef.current > 1.05) {
      resetZoom();
      return;
    }
    const rect = stageRef.current?.getBoundingClientRect();
    const targetScale = 2;
    if (!rect) {
      applyZoomAndPan(targetScale, 0, 0);
      return;
    }
    const cx = clientX - (rect.left + rect.width / 2);
    const cy = clientY - (rect.top + rect.height / 2);
    // Shift image opposite to click offset so clicked detail stays focal
    applyZoomAndPan(
      targetScale,
      -cx * (targetScale - 1),
      -cy * (targetScale - 1)
    );
  };

  const totalDurationMs = Math.max(1, total) * SLIDE_DURATION_MS;
  const elapsedMs =
    safeIdx * SLIDE_DURATION_MS + slideProgress * SLIDE_DURATION_MS;
  const kenBurns = KEN_BURNS_PRESETS[safeIdx % KEN_BURNS_PRESETS.length];

  if (!activePhoto) return null;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: shouldReduceMotion ? 0.1 : 0.2, ease: APPLE_EASE }}
      onClick={onClose}
      className="fixed inset-0 z-[75] bg-black/95 backdrop-blur-md flex flex-col justify-between text-white select-none"
      role="dialog"
      aria-modal="true"
      aria-label={`${title} ${mode === 'reel' ? '实景影集播放' : '查看大图'}`}
    >
      {/* 顶部栏：影集进度条 + 模式切换、缩放控制与关闭 */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative z-20 px-3.5 sm:px-6 pt-3 pb-2 space-y-2.5 bg-gradient-to-b from-black/75 via-black/40 to-transparent"
      >
        {mode === 'reel' && total > 0 && (
          <div
            className="grid gap-1.5"
            style={{ gridTemplateColumns: `repeat(${total}, minmax(0, 1fr))` }}
            aria-label="实景影集播放进度"
          >
            {photos.map((ph, idx) => {
              const fillPct =
                idx < safeIdx ? 100 : idx === safeIdx ? slideProgress * 100 : 0;
              return (
                <button
                  key={`${ph.src}-seg-${idx}`}
                  type="button"
                  onClick={() => jumpToIndex(idx)}
                  aria-label={`跳至第 ${idx + 1} 段：${ph.caption}`}
                  className="py-1 cursor-pointer group"
                >
                  <div className="h-1 rounded-full bg-white/25 overflow-hidden">
                    <div
                      className="h-full bg-white rounded-full transition-[width] duration-75"
                      style={{ width: `${Math.min(100, Math.max(0, fillPct))}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        )}

        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[11px] font-medium text-white/70 truncate">
              {destination} · {title}
            </div>
            <div className="text-sm font-bold text-white truncate">
              {activePhoto.caption}
              <span className="ml-2 text-xs font-semibold text-white/65 tabular-nums">
                {safeIdx + 1}/{total}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <div
              role="tablist"
              aria-label="切换查看大图或实景影集播放模式"
              className="inline-flex items-center p-0.5 rounded-full bg-white/12 border border-white/15"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'photo'}
                onClick={() => handleSwitchMode('photo')}
                className={`min-h-[34px] px-2.5 rounded-full text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap ${
                  mode === 'photo'
                    ? 'bg-white text-[#181818]'
                    : 'text-white/80 hover:text-white'
                }`}
              >
                <Maximize2 className="w-3.5 h-3.5" strokeWidth={1.6} />
                <span>大图</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'reel'}
                onClick={() => handleSwitchMode('reel')}
                className={`min-h-[34px] px-2.5 rounded-full text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap ${
                  mode === 'reel'
                    ? 'bg-white text-[#181818]'
                    : 'text-white/80 hover:text-white'
                }`}
              >
                <Play className="w-3.5 h-3.5 fill-current" strokeWidth={1.6} />
                <span>影集</span>
              </button>
            </div>

            {mode === 'photo' && (
              <div className="hidden sm:inline-flex items-center gap-0.5 px-1 rounded-full bg-white/12 border border-white/15">
                <button
                  type="button"
                  disabled={zoomScale <= MIN_ZOOM + 0.02}
                  onClick={() => {
                    triggerHapticFeedback('tap', !shouldReduceMotion);
                    applyZoomAndPan(zoomScaleRef.current - 0.5, panX.get(), panY.get());
                  }}
                  aria-label="缩小图片"
                  className="w-8 h-8 flex items-center justify-center rounded-full text-white/85 hover:text-white disabled:opacity-35 cursor-pointer disabled:cursor-default"
                >
                  <ZoomOut className="w-4 h-4" strokeWidth={1.6} />
                </button>
                <span className="min-w-[36px] text-center text-[11px] font-semibold tabular-nums text-white">
                  {zoomScale.toFixed(1)}×
                </span>
                <button
                  type="button"
                  disabled={zoomScale >= MAX_ZOOM - 0.02}
                  onClick={() => {
                    triggerHapticFeedback('tap', !shouldReduceMotion);
                    applyZoomAndPan(zoomScaleRef.current + 0.5, panX.get(), panY.get());
                  }}
                  aria-label="放大图片"
                  className="w-8 h-8 flex items-center justify-center rounded-full text-white/85 hover:text-white disabled:opacity-35 cursor-pointer disabled:cursor-default"
                >
                  <ZoomIn className="w-4 h-4" strokeWidth={1.6} />
                </button>
              </div>
            )}

            {mode === 'photo' && (
              <button
                type="button"
                onClick={() => {
                  triggerHapticFeedback('tap', !shouldReduceMotion);
                  if (isZoomed) {
                    resetZoom();
                  } else {
                    applyZoomAndPan(2, 0, 0);
                  }
                }}
                aria-label={isZoomed ? '还原图片尺寸' : '放大查看细节'}
                className="sm:hidden w-11 h-11 flex items-center justify-center cursor-pointer"
              >
                <span className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-colors">
                  {isZoomed ? (
                    <ZoomOut className="w-[18px] h-[18px]" strokeWidth={1.6} />
                  ) : (
                    <ZoomIn className="w-[18px] h-[18px]" strokeWidth={1.6} />
                  )}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="关闭全屏媒体查看"
              className="w-11 h-11 flex items-center justify-center cursor-pointer"
            >
              <span className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-colors">
                <X className="w-[18px] h-[18px]" strokeWidth={1.6} />
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* 中央全屏媒体舞台：支持双指捏合缩放、点击放大细节、放大拖拽平移 & 左右滑动切图 */}
      <div
        onClick={(e) => {
          e.stopPropagation();
        }}
        className="relative flex-1 min-h-0 flex items-center justify-center overflow-hidden px-2 sm:px-10"
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={`${mode}-${activePhoto.src}-${safeIdx}`}
            ref={stageRef}
            initial={
              shouldReduceMotion
                ? { opacity: 0 }
                : mode === 'reel'
                ? { opacity: 0.25, scale: kenBurns.fromScale }
                : { opacity: 0.35, x: direction * 28, scale: 0.98 }
            }
            animate={
              mode === 'reel' && isPlaying && !shouldReduceMotion
                ? {
                    opacity: 1,
                    scale: [kenBurns.fromScale, kenBurns.toScale],
                    x: [kenBurns.fromX, kenBurns.toX],
                    y: [kenBurns.fromY, kenBurns.toY],
                  }
                : { opacity: 1, x: 0, y: 0, scale: 1 }
            }
            exit={
              shouldReduceMotion
                ? { opacity: 0 }
                : mode === 'reel'
                ? { opacity: 0.2 }
                : { opacity: 0.25, x: direction * -24, scale: 0.98 }
            }
            transition={
              mode === 'reel' && isPlaying && !shouldReduceMotion
                ? {
                    opacity: { duration: 0.45, ease: APPLE_EASE },
                    scale: { duration: SLIDE_DURATION_MS / 1000, ease: 'linear' },
                    x: { duration: SLIDE_DURATION_MS / 1000, ease: 'linear' },
                    y: { duration: SLIDE_DURATION_MS / 1000, ease: 'linear' },
                  }
                : { duration: shouldReduceMotion ? 0.1 : 0.24, ease: APPLE_EASE }
            }
            onWheel={(e) => {
              if (mode !== 'photo') return;
              if (!e.ctrlKey && !isZoomed && Math.abs(e.deltaY) < 4) return;
              if (e.ctrlKey || isZoomed) {
                e.preventDefault();
                const delta = -e.deltaY * (e.ctrlKey ? 0.01 : 0.0035);
                const nextScale = clamp(zoomScaleRef.current + delta, MIN_ZOOM, MAX_ZOOM);
                const rect = stageRef.current?.getBoundingClientRect();
                if (rect && nextScale > 1.02) {
                  const cx = e.clientX - (rect.left + rect.width / 2);
                  const cy = e.clientY - (rect.top + rect.height / 2);
                  const ratio = nextScale / zoomScaleRef.current;
                  applyZoomAndPan(
                    nextScale,
                    panX.get() * ratio - cx * (ratio - 1),
                    panY.get() * ratio - cy * (ratio - 1),
                    true
                  );
                } else {
                  applyZoomAndPan(nextScale, panX.get(), panY.get(), true);
                }
              }
            }}
            onTouchStart={(e) => {
              if (mode !== 'photo') return;
              if (e.touches.length === 2) {
                const t0 = e.touches[0];
                const t1 = e.touches[1];
                const dist = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
                const rect = stageRef.current?.getBoundingClientRect();
                const midX = rect
                  ? (t0.clientX + t1.clientX) / 2 - (rect.left + rect.width / 2)
                  : 0;
                const midY = rect
                  ? (t0.clientY + t1.clientY) / 2 - (rect.top + rect.height / 2)
                  : 0;
                isPinchingRef.current = true;
                suppressClickRef.current = true;
                activePointerRef.current = null;
                pinchStateRef.current = {
                  startDist: Math.max(1, dist),
                  startScale: zoomScaleRef.current,
                  startPanX: panX.get(),
                  startPanY: panY.get(),
                  midX,
                  midY,
                };
              }
            }}
            onTouchMove={(e) => {
              if (mode !== 'photo' || !isPinchingRef.current || e.touches.length < 2) {
                return;
              }
              const pinch = pinchStateRef.current;
              if (!pinch) return;
              const t0 = e.touches[0];
              const t1 = e.touches[1];
              const dist = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
              const nextScale = clamp(
                pinch.startScale * (dist / pinch.startDist),
                MIN_ZOOM,
                MAX_ZOOM
              );
              const ratio = nextScale / pinch.startScale;
              const nextPanX = pinch.startPanX * ratio - pinch.midX * (ratio - 1);
              const nextPanY = pinch.startPanY * ratio - pinch.midY * (ratio - 1);
              applyZoomAndPan(nextScale, nextPanX, nextPanY, true);
            }}
            onTouchEnd={(e) => {
              if (!isPinchingRef.current) return;
              if (e.touches.length < 2) {
                isPinchingRef.current = false;
                pinchStateRef.current = null;
                if (zoomScaleRef.current < 1.12) {
                  resetZoom();
                } else {
                  applyZoomAndPan(zoomScaleRef.current, panX.get(), panY.get());
                }
                window.setTimeout(() => {
                  suppressClickRef.current = false;
                }, 120);
              }
            }}
            onTouchCancel={() => {
              isPinchingRef.current = false;
              pinchStateRef.current = null;
              suppressClickRef.current = false;
            }}
            onPointerDown={(e) => {
              if (mode !== 'photo' || isPinchingRef.current) return;
              if (e.button !== 0 && e.pointerType === 'mouse') return;
              activePointerRef.current = {
                id: e.pointerId,
                startX: e.clientX,
                startY: e.clientY,
                startPanX: panX.get(),
                startPanY: panY.get(),
                moved: false,
              };
              if (isZoomed) {
                setIsDraggingPan(true);
              }
            }}
            onPointerMove={(e) => {
              if (mode !== 'photo' || isPinchingRef.current) return;
              const p = activePointerRef.current;
              if (!p || p.id !== e.pointerId) return;
              const dx = e.clientX - p.startX;
              const dy = e.clientY - p.startY;
              if (!p.moved && Math.hypot(dx, dy) > 6) {
                p.moved = true;
              }
              if (!p.moved) return;

              if (zoomScaleRef.current > 1.03) {
                const { maxX, maxY } = getPanBounds(zoomScaleRef.current);
                panX.set(clamp(p.startPanX + dx, -maxX, maxX));
                panY.set(clamp(p.startPanY + dy, -maxY, maxY));
              } else if (total > 1) {
                swipeX.set(clamp(dx * 0.55, -140, 140));
              }
            }}
            onPointerUp={(e) => {
              if (mode !== 'photo' || isPinchingRef.current) return;
              const p = activePointerRef.current;
              activePointerRef.current = null;
              setIsDraggingPan(false);
              if (!p || p.id !== e.pointerId) return;

              if (!p.moved && !suppressClickRef.current) {
                handleStageClickMagnify(e.clientX, e.clientY);
                return;
              }

              if (zoomScaleRef.current <= 1.03) {
                const dx = e.clientX - p.startX;
                if (total > 1 && Math.abs(dx) > 48) {
                  swipeX.set(0);
                  jumpToIndex(dx < 0 ? safeIdx + 1 : safeIdx - 1, dx < 0 ? 1 : -1);
                } else {
                  animate(swipeX, 0, APPLE_SPRING_SNAPPY);
                }
              }
            }}
            onPointerCancel={() => {
              activePointerRef.current = null;
              setIsDraggingPan(false);
              animate(swipeX, 0, APPLE_SPRING_SNAPPY);
            }}
            className={`relative w-full max-w-[780px] aspect-[4/3] sm:aspect-[16/10] rounded-2xl overflow-hidden shadow-2xl will-change-transform ${
              mode === 'photo'
                ? `touch-none ${
                    isZoomed
                      ? isDraggingPan
                        ? 'cursor-grabbing'
                        : 'cursor-grab'
                      : 'cursor-zoom-in'
                  }`
                : ''
            }`}
          >
            <motion.div
              style={
                mode === 'photo'
                  ? { x: isZoomed ? panX : swipeX, y: panY, scale: zoomMv }
                  : undefined
              }
              className="w-full h-full will-change-transform"
            >
              <ThemeArtwork
                theme={theme}
                gradient={gradient}
                photoSrc={activePhoto.src}
                alt={activePhoto.alt}
                eager
                showLoadingIndicator
                reduceMotion={shouldReduceMotion}
                className="w-full h-full pointer-events-none"
              />
            </motion.div>

            {/* 放大查看时的实时倍率提示胶囊 */}
            {mode === 'photo' && isZoomed && (
              <div className="pointer-events-none absolute top-3 left-3 z-20 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/65 backdrop-blur-md border border-white/15 text-[11px] font-semibold text-white tabular-nums">
                <span>已放大 {zoomScale.toFixed(1)}×</span>
              </div>
            )}

            {/* 实景影集播放时的电影感底部微暗角字幕 */}
            {mode === 'reel' && (
              <div className="pointer-events-none absolute inset-x-0 bottom-0 p-4 bg-gradient-to-t from-black/80 via-black/35 to-transparent flex items-end justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[11px] font-medium text-white/75">
                    {destination} · 实景视角
                  </div>
                  <div className="text-sm sm:text-base font-bold text-white truncate">
                    {activePhoto.alt || activePhoto.caption}
                  </div>
                </div>
                <span className="shrink-0 text-[11px] font-semibold text-white/80 tabular-nums">
                  {formatTimecode(elapsedMs)} / {formatTimecode(totalDurationMs)}
                </span>
              </div>
            )}
          </motion.div>
        </AnimatePresence>

        {/* 左右切换按钮（未放大时展示） */}
        {total > 1 && !isZoomed && (
          <>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                jumpToIndex(safeIdx - 1, -1);
              }}
              aria-label="上一张"
              className="absolute left-2 sm:left-4 top-1/2 -translate-y-1/2 z-20 w-11 h-11 flex items-center justify-center cursor-pointer"
            >
              <span className="w-9 h-9 rounded-full bg-black/55 hover:bg-black/75 border border-white/15 text-white flex items-center justify-center transition-colors">
                <ChevronLeft className="w-5 h-5" strokeWidth={1.6} />
              </span>
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                jumpToIndex(safeIdx + 1, 1);
              }}
              aria-label="下一张"
              className="absolute right-2 sm:right-4 top-1/2 -translate-y-1/2 z-20 w-11 h-11 flex items-center justify-center cursor-pointer"
            >
              <span className="w-9 h-9 rounded-full bg-black/55 hover:bg-black/75 border border-white/15 text-white flex items-center justify-center transition-colors">
                <ChevronRight className="w-5 h-5" strokeWidth={1.6} />
              </span>
            </button>
          </>
        )}
      </div>

      {/* 底部控制区：大图模式显示缩放与缩略图条；影集模式显示播放控制条 */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative z-20 px-4 sm:px-6 pt-2 pb-4 bg-gradient-to-t from-black/80 via-black/45 to-transparent space-y-2.5"
      >
        {mode === 'reel' ? (
          <div className="max-w-[520px] mx-auto flex items-center justify-between gap-3">
            <div className="text-[11px] text-white/75 truncate min-w-0">
              {isPlaying ? '正在自动播放节气实景影集' : '已暂停播放'}
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => jumpToIndex(safeIdx - 1, -1)}
                aria-label="上一景"
                className="w-11 h-11 flex items-center justify-center cursor-pointer"
              >
                <span className="w-9 h-9 rounded-full bg-white/12 hover:bg-white/22 flex items-center justify-center">
                  <SkipBack className="w-4 h-4" strokeWidth={1.6} />
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  triggerHapticFeedback('tap', !shouldReduceMotion);
                  setIsPlaying((p) => !p);
                }}
                aria-label={isPlaying ? '暂停影集播放' : '继续影集播放'}
                className="w-12 h-12 flex items-center justify-center cursor-pointer"
              >
                <span className="w-10 h-10 rounded-full bg-white text-[#181818] flex items-center justify-center shadow-lg">
                  {isPlaying ? (
                    <Pause className="w-[18px] h-[18px] fill-current" strokeWidth={1.6} />
                  ) : (
                    <Play className="w-[18px] h-[18px] fill-current ml-0.5" strokeWidth={1.6} />
                  )}
                </span>
              </button>
              <button
                type="button"
                onClick={() => jumpToIndex(safeIdx + 1, 1)}
                aria-label="下一景"
                className="w-11 h-11 flex items-center justify-center cursor-pointer"
              >
                <span className="w-9 h-9 rounded-full bg-white/12 hover:bg-white/22 flex items-center justify-center">
                  <SkipForward className="w-4 h-4" strokeWidth={1.6} />
                </span>
              </button>
            </div>
          </div>
        ) : (
          <div className="max-w-[680px] mx-auto space-y-2">
            <div className="flex items-center justify-between gap-2 text-[11px] text-white/75">
              <span className="truncate">{activePhoto.alt || activePhoto.caption}</span>
              <div className="flex items-center gap-2 shrink-0">
                {isZoomed ? (
                  <button
                    type="button"
                    onClick={() => {
                      triggerHapticFeedback('tap', !shouldReduceMotion);
                      resetZoom();
                    }}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/15 hover:bg-white/25 text-white font-semibold cursor-pointer tabular-nums"
                  >
                    <RotateCcw className="w-3 h-3" strokeWidth={1.6} />
                    <span>还原 1×</span>
                  </button>
                ) : (
                  <span className="text-white/65">
                    点击/双指捏合放大 · 左右滑动切图
                  </span>
                )}
              </div>
            </div>

            {total > 1 && (
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
                {photos.map((ph, idx) => {
                  const selected = idx === safeIdx;
                  return (
                    <button
                      key={`${ph.src}-lb-${idx}`}
                      ref={(el) => {
                        thumbRefs.current[idx] = el;
                      }}
                      type="button"
                      onClick={() => jumpToIndex(idx)}
                      aria-label={`查看 ${ph.caption}`}
                      className={`relative shrink-0 w-16 h-11 rounded-lg overflow-hidden cursor-pointer transition-all ${
                        selected
                          ? 'ring-2 ring-white opacity-100 scale-102'
                          : 'opacity-55 hover:opacity-90'
                      }`}
                    >
                      <ThemeArtwork
                        theme={theme}
                        gradient={gradient}
                        photoSrc={ph.src}
                        alt={ph.alt}
                        compact
                        eager
                        className="w-full h-full pointer-events-none"
                      />
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </motion.div>
  );
};
