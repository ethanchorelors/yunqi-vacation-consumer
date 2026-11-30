import React, { useMemo, useRef, useState } from 'react';
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from 'motion/react';
import {
  resolveCurrentMonthSolarTerms,
  SolarTermSeason,
} from '../utils/solarTerms';
import { triggerHapticFeedback } from '../utils/haptics';
import { APPLE_EASE, APPLE_SPRING_SNAPPY } from '../utils/motionPrimitives';

interface SeasonalHeaderAmbientProps {
  powerSavingMode?: boolean;
  children: (controls: {
    activeSeason: SolarTermSeason;
    solarTermName: string;
    isPreviewingSeason: boolean;
    onCycleSeasonPreview: () => void;
    seasonButton: React.ReactNode;
    heroSeasonButton: React.ReactNode;
  }) => React.ReactNode;
}

interface SeasonalParticleSpec {
  id: number;
  leftPct: number;
  size: number;
  duration: number;
  delay: number;
  swayX: number;
  startRotate: number;
  endRotate: number;
  variant: 0 | 1 | 2;
  opacityPeak: number;
}

const SEASON_ORDER: SolarTermSeason[] = ['春', '夏', '秋', '冬'];

const SEASON_META: Record<
  SolarTermSeason,
  {
    effectLabel: string;
    ambientGradient: string;
    accentClass: string;
  }
> = {
  春: {
    effectLabel: '樱瓣飘落',
    ambientGradient:
      'radial-gradient(65% 95% at 18% 0%, rgba(244, 114, 182, 0.10) 0%, rgba(251, 113, 133, 0.04) 55%, transparent 100%)',
    accentClass: 'text-rose-600 dark:text-rose-300',
  },
  夏: {
    effectLabel: '夏萤轻风',
    ambientGradient:
      'radial-gradient(65% 95% at 18% 0%, rgba(16, 185, 129, 0.10) 0%, rgba(251, 191, 36, 0.04) 55%, transparent 100%)',
    accentClass: 'text-emerald-700 dark:text-emerald-300',
  },
  秋: {
    effectLabel: '秋叶随风',
    ambientGradient:
      'radial-gradient(65% 95% at 18% 0%, rgba(217, 119, 6, 0.11) 0%, rgba(234, 88, 12, 0.04) 55%, transparent 100%)',
    accentClass: 'text-amber-700 dark:text-amber-300',
  },
  冬: {
    effectLabel: '初雪轻落',
    ambientGradient:
      'radial-gradient(65% 95% at 18% 0%, rgba(56, 189, 248, 0.11) 0%, rgba(148, 163, 184, 0.05) 55%, transparent 100%)',
    accentClass: 'text-sky-700 dark:text-sky-300',
  },
};

function buildDeterministicParticles(
  season: SolarTermSeason
): SeasonalParticleSpec[] {
  const count = season === '冬' ? 16 : season === '秋' ? 12 : 14;
  return Array.from({ length: count }, (_, idx) => {
    const seed = (idx * 37 + 13) % 100;
    const leftPct = 3 + ((idx * 94) / count + (seed % 5)) % 94;
    const baseDuration =
      season === '冬'
        ? 7.2 + (idx % 5) * 1.15
        : season === '春'
          ? 5.6 + (idx % 4) * 1.05
          : season === '秋'
            ? 5.8 + (idx % 4) * 1.1
            : 4.8 + (idx % 4) * 0.95;

    return {
      id: idx,
      leftPct,
      size:
        season === '冬'
          ? 10 + (idx % 3) * 3
          : season === '夏'
            ? 7 + (idx % 3) * 3
            : 10 + (idx % 3) * 2.5,
      duration: baseDuration,
      delay: -((idx * 1.35) % baseDuration),
      swayX: ((idx % 2 === 0 ? 1 : -1) * (10 + (idx % 4) * 6)),
      startRotate: (idx * 42) % 360,
      endRotate: ((idx * 42) % 360) + (idx % 2 === 0 ? 180 : -160),
      variant: (idx % 3) as 0 | 1 | 2,
      opacityPeak: 0.48 + (idx % 3) * 0.16,
    };
  });
}

const SeasonGlyph: React.FC<{
  season: SolarTermSeason;
  size: number;
  variant: 0 | 1 | 2;
}> = ({ season, size, variant }) => {
  if (season === '春') {
    const fill =
      variant === 0 ? '#f472b6' : variant === 1 ? '#f9a8d4' : '#fb7185';
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 16 16"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M8 1.5C10.8 2.2 13.4 4.8 13.2 8.2C13 11.4 10.2 14.2 7.5 14.5C5.2 12.2 3.3 9.5 3.6 6.4C3.9 3.6 5.9 2.2 7.3 1.7L8 3.6L8.7 1.7Z"
          fill={fill}
        />
      </svg>
    );
  }

  if (season === '冬') {
    const strokeClass =
      variant === 0
        ? 'text-sky-500 dark:text-sky-200'
        : variant === 1
          ? 'text-sky-400 dark:text-sky-300'
          : 'text-slate-400 dark:text-sky-100';
    return variant === 2 ? (
      <svg
        width={size * 0.72}
        height={size * 0.72}
        viewBox="0 0 12 12"
        className={strokeClass}
        fill="currentColor"
        aria-hidden="true"
      >
        <circle cx="6" cy="6" r="3" />
      </svg>
    ) : (
      <svg
        width={size}
        height={size}
        viewBox="0 0 16 16"
        fill="none"
        className={strokeClass}
        aria-hidden="true"
      >
        <path
          d="M8 1.5V14.5M2.37 4.75L13.63 11.25M13.63 4.75L2.37 11.25"
          stroke="currentColor"
          strokeWidth="1.25"
          strokeLinecap="round"
        />
        <path
          d="M6.4 3.1L8 4.4L9.6 3.1M6.4 12.9L8 11.6L9.6 12.9"
          stroke="currentColor"
          strokeWidth="1.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (season === '秋') {
    const fill =
      variant === 0 ? '#ea580c' : variant === 1 ? '#d97706' : '#f59e0b';
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 16 16"
        fill="none"
        aria-hidden="true"
      >
        {variant === 1 ? (
          <path
            d="M8 13.5V9.5M8 9.5C4.2 9.4 2.2 6.8 3 3.8C4.8 4.6 6.4 4.8 8 3.2C9.6 4.8 11.2 4.6 13 3.8C13.8 6.8 11.8 9.4 8 9.5Z"
            fill={fill}
            stroke={fill}
            strokeWidth="0.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ) : (
          <path
            d="M8 1.5L9.8 5.2L13.8 4.6L11.3 8L13.4 11.2L9.4 10.6L8 14.5L6.6 10.6L2.6 11.2L4.7 8L2.2 4.6L6.2 5.2L8 1.5Z"
            fill={fill}
          />
        )}
      </svg>
    );
  }

  // 夏：萤火微光与清风嫩叶
  return variant === 1 ? (
    <svg
      width={size * 1.1}
      height={size * 1.1}
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M12.8 3.2C8.2 3.3 4.5 6.4 3.4 11.8C7.8 11.2 11.6 8.3 12.8 3.2Z"
        fill="#10b981"
      />
    </svg>
  ) : (
    <svg
      width={size}
      height={size}
      viewBox="0 0 12 12"
      fill="none"
      aria-hidden="true"
    >
      <circle
        cx="6"
        cy="6"
        r="3.2"
        fill={variant === 0 ? '#fbbf24' : '#34d399'}
      />
      <circle
        cx="6"
        cy="6"
        r="5.2"
        fill={variant === 0 ? '#fde68a' : '#6ee7b7'}
        opacity="0.35"
      />
    </svg>
  );
};

export const SeasonalHeaderAmbient: React.FC<SeasonalHeaderAmbientProps> = ({
  powerSavingMode = false,
  children,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const prefersReducedMotion = useReducedMotion();
  const shouldReduceMotion = Boolean(powerSavingMode || prefersReducedMotion);

  const solarState = useMemo(() => resolveCurrentMonthSolarTerms(new Date()), []);
  const liveSeason = solarState.activeTerm.season;

  const [previewSeason, setPreviewSeason] = useState<SolarTermSeason | null>(
    null
  );
  const [gustSeed, setGustSeed] = useState(0);

  const activeSeason = previewSeason ?? liveSeason;
  const meta = SEASON_META[activeSeason];
  const particles = useMemo(
    () => buildDeterministicParticles(activeSeason),
    [activeSeason]
  );

  // 指针微风视差：鼠标/手势拂过顶部栏时，季节粒子随之轻摆
  const pointerNormalizedX = useMotionValue(0);
  const smoothWind = useSpring(pointerNormalizedX, {
    stiffness: 110,
    damping: 22,
  });
  const windLayerX = useTransform(smoothWind, [-1, 1], [-18, 18]);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (shouldReduceMotion || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointerNormalizedX.set(Math.max(-1, Math.min(1, ratio)));
  };

  const handlePointerLeave = () => {
    pointerNormalizedX.set(0);
  };

  const handleCycleSeasonPreview = () => {
    triggerHapticFeedback('tap', !powerSavingMode);
    setGustSeed((s) => s + 1);
    setPreviewSeason((prev) => {
      if (prev === null) {
        const liveIdx = SEASON_ORDER.indexOf(liveSeason);
        return SEASON_ORDER[(liveIdx + 1) % SEASON_ORDER.length];
      }
      const nextIdx = SEASON_ORDER.indexOf(prev) + 1;
      if (nextIdx >= SEASON_ORDER.length) return null;
      const candidate = SEASON_ORDER[nextIdx];
      return candidate === liveSeason ? null : candidate;
    });
  };

  const seasonButton = (
    <motion.button
      type="button"
      onClick={handleCycleSeasonPreview}
      whileTap={shouldReduceMotion ? undefined : { scale: 0.96 }}
      title={
        previewSeason
          ? `当前预览「${previewSeason}季」微动效，点击切换季节或恢复实令`
          : `当前节气${solarState.activeTerm.name}（${meta.effectLabel}），点击试看四季动效`
      }
      aria-label={
        previewSeason
          ? `季节预览：${previewSeason}季 · ${meta.effectLabel}，点击切换`
          : `当前节气：${activeSeason} · ${solarState.activeTerm.name}，点击试看其他季节动画`
      }
      className="inline-flex items-center gap-1.5 min-h-9 px-2.5 rounded-xl text-[11px] font-semibold text-[var(--tx2)] hover:text-[var(--tx)] hover:bg-[var(--card)]/80 transition-colors cursor-pointer whitespace-nowrap shrink-0"
    >
      <motion.span
        key={`${activeSeason}-${gustSeed}`}
        initial={shouldReduceMotion ? false : { rotate: -22, scale: 0.8 }}
        animate={{ rotate: 0, scale: 1 }}
        transition={APPLE_SPRING_SNAPPY}
        className="inline-flex items-center justify-center shrink-0"
      >
        <SeasonGlyph season={activeSeason} size={14} variant={0} />
      </motion.span>
      <span className={meta.accentClass}>
        {previewSeason
          ? `${previewSeason} · ${meta.effectLabel}`
          : `${activeSeason} · ${solarState.activeTerm.name}`}
      </span>
    </motion.button>
  );

  const heroSeasonButton = (
    <motion.button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        handleCycleSeasonPreview();
      }}
      whileTap={shouldReduceMotion ? undefined : { scale: 0.96 }}
      title={
        previewSeason
          ? `当前预览「${previewSeason}季」微动效，点击切换季节或恢复实令`
          : `当前节气${solarState.activeTerm.name}（${meta.effectLabel}），点击试看四季动效`
      }
      aria-label={
        previewSeason
          ? `季节预览：${previewSeason}季 · ${meta.effectLabel}，点击切换`
          : `当前节气：${activeSeason} · ${solarState.activeTerm.name}，点击试看其他季节动画`
      }
      className="inline-flex items-center gap-1.5 h-8 sm:h-9 px-2.5 sm:px-3 rounded-full border border-white/25 bg-black/35 backdrop-blur-md text-[11px] font-semibold text-white/95 hover:bg-black/50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
    >
      <motion.span
        key={`hero-${activeSeason}-${gustSeed}`}
        initial={shouldReduceMotion ? false : { rotate: -22, scale: 0.8 }}
        animate={{ rotate: 0, scale: 1 }}
        transition={APPLE_SPRING_SNAPPY}
        className="inline-flex items-center justify-center shrink-0"
      >
        <SeasonGlyph season={activeSeason} size={13} variant={0} />
      </motion.span>
      <span>
        {previewSeason
          ? `${previewSeason} · ${meta.effectLabel}`
          : `${activeSeason} · ${solarState.activeTerm.name}`}
      </span>
    </motion.button>
  );

  return (
    <div
      ref={containerRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className="relative -mx-2 px-2 sm:-mx-4 sm:px-4 pt-1 pb-2 overflow-hidden"
    >
      {/* 季节氛围微光底层（随季节平滑切换） */}
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={`wash-${activeSeason}`}
          aria-hidden="true"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: shouldReduceMotion ? 0.12 : 0.45, ease: APPLE_EASE }}
          style={{ background: meta.ambientGradient }}
          className="pointer-events-none absolute inset-0 rounded-2xl [mask-image:linear-gradient(to_bottom,black_70%,transparent_100%)]"
        />
      </AnimatePresence>

      {/* Framer Motion 季节飘落/流萤微粒层 */}
      <motion.div
        aria-hidden="true"
        style={shouldReduceMotion ? undefined : { x: windLayerX }}
        className="pointer-events-none absolute inset-0 overflow-hidden [mask-image:linear-gradient(to_bottom,black_68%,transparent_100%)]"
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={`particles-${activeSeason}-${gustSeed}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: shouldReduceMotion ? 0.1 : 0.35 }}
            className="absolute inset-0"
          >
            {particles.map((p, index) => {
              if (shouldReduceMotion) {
                if (index >= 7) return null;
                return (
                  <div
                    key={p.id}
                    style={{
                      left: `${p.leftPct}%`,
                      top: `${14 + ((index * 17) % 62)}%`,
                      opacity: p.opacityPeak * 0.72,
                      transform: `rotate(${p.startRotate}deg)`,
                    }}
                    className="absolute"
                  >
                    <SeasonGlyph
                      season={activeSeason}
                      size={p.size}
                      variant={p.variant}
                    />
                  </div>
                );
              }

              if (activeSeason === '夏') {
                return (
                  <motion.div
                    key={p.id}
                    style={{ left: `${p.leftPct}%` }}
                    initial={{
                      y: 96,
                      x: 0,
                      opacity: 0,
                      scale: 0.75,
                    }}
                    animate={{
                      y: [96, 52, 18, -14],
                      x: [0, p.swayX * 0.6, -p.swayX * 0.5, p.swayX * 0.3],
                      opacity: [0, p.opacityPeak, p.opacityPeak * 0.45, 0],
                      scale: [0.75, 1.15, 0.9, 0.7],
                    }}
                    transition={{
                      duration: p.duration,
                      delay: p.delay,
                      repeat: Infinity,
                      ease: 'easeInOut',
                    }}
                    className="absolute will-change-transform"
                  >
                    <SeasonGlyph
                      season={activeSeason}
                      size={p.size}
                      variant={p.variant}
                    />
                  </motion.div>
                );
              }

              return (
                <motion.div
                  key={p.id}
                  style={{ left: `${p.leftPct}%` }}
                  initial={{
                    y: -20,
                    x: 0,
                    rotate: p.startRotate,
                    opacity: 0,
                  }}
                  animate={{
                    y: [-20, 34, 78, 122],
                    x: [0, p.swayX, -p.swayX * 0.65, p.swayX * 0.45],
                    rotate: [
                      p.startRotate,
                      (p.startRotate + p.endRotate) / 2,
                      p.endRotate,
                    ],
                    scaleY:
                      activeSeason === '春' || activeSeason === '秋'
                        ? [1, 0.72, 1, 0.78]
                        : 1,
                    opacity: [0, p.opacityPeak, p.opacityPeak * 0.85, 0],
                  }}
                  transition={{
                    duration: p.duration,
                    delay: p.delay,
                    repeat: Infinity,
                    ease: activeSeason === '冬' ? 'linear' : 'easeInOut',
                  }}
                  className="absolute will-change-transform"
                >
                  <SeasonGlyph
                    season={activeSeason}
                    size={p.size}
                    variant={p.variant}
                  />
                </motion.div>
              );
            })}
          </motion.div>
        </AnimatePresence>
      </motion.div>

      <div className="relative z-10">
        {children({
          activeSeason,
          solarTermName: solarState.activeTerm.name,
          isPreviewingSeason: previewSeason !== null,
          onCycleSeasonPreview: handleCycleSeasonPreview,
          seasonButton,
          heroSeasonButton,
        })}
      </div>
    </div>
  );
};
