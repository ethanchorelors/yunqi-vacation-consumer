import React, { useEffect, useRef, useState } from 'react';
import { Star } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { triggerHapticFeedback } from '../utils/haptics';
import { APPLE_EASE, APPLE_SPRING_SNAPPY } from '../utils/motionPrimitives';

interface BurstParticle {
  id: string;
  dx: number;
  dy: number;
  size: number;
  color: string;
  delay: number;
  duration: number;
}

const FIVE_STAR_PARTICLES: BurstParticle[] = [
  { id: 'p0', dx: 0, dy: -34, size: 5, color: '#F59E0B', delay: 0, duration: 0.56 },
  { id: 'p1', dx: 19, dy: -29, size: 4, color: '#FDE68A', delay: 0.02, duration: 0.54 },
  { id: 'p2', dx: 33, dy: -16, size: 5.5, color: '#FBBF24', delay: 0.01, duration: 0.6 },
  { id: 'p3', dx: 36, dy: 2, size: 3.5, color: '#FB923C', delay: 0.04, duration: 0.52 },
  { id: 'p4', dx: 28, dy: 21, size: 4.5, color: '#F59E0B', delay: 0.02, duration: 0.58 },
  { id: 'p5', dx: 12, dy: 32, size: 3.5, color: '#FEF3C7', delay: 0.05, duration: 0.5 },
  { id: 'p6', dx: -8, dy: 33, size: 4.5, color: '#FBBF24', delay: 0.03, duration: 0.55 },
  { id: 'p7', dx: -26, dy: 23, size: 4, color: '#FB923C', delay: 0.01, duration: 0.57 },
  { id: 'p8', dx: -35, dy: 5, size: 5, color: '#F59E0B', delay: 0.04, duration: 0.54 },
  { id: 'p9', dx: -31, dy: -17, size: 4, color: '#FDE68A', delay: 0.02, duration: 0.58 },
  { id: 'p10', dx: -17, dy: -29, size: 5, color: '#FBBF24', delay: 0, duration: 0.56 },
  { id: 'p11', dx: 8, dy: -22, size: 3, color: '#FFFFFF', delay: 0.06, duration: 0.48 },
];

const COMPANION_STAR_DOTS: Array<{ dx: number; dy: number; size: number; color: string }> = [
  { dx: -10, dy: -22, size: 3.5, color: '#FDE68A' },
  { dx: 11, dy: -20, size: 3, color: '#FBBF24' },
];

interface StarBurstRatingProps {
  value: number;
  onChange: (rating: number) => void;
  disabled?: boolean;
  celebrateActive?: boolean;
  powerSavingMode?: boolean;
  size?: 'md' | 'sm';
  isEn?: boolean;
}

export const StarBurstRating: React.FC<StarBurstRatingProps> = ({
  value,
  onChange,
  disabled = false,
  celebrateActive = false,
  powerSavingMode = false,
  size = 'md',
  isEn = false,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const shouldReduceMotion = Boolean(prefersReducedMotion || powerSavingMode);
  const [hoveredStar, setHoveredStar] = useState<number | null>(null);
  const [burstKey, setBurstKey] = useState(0);
  const [cascadeKey, setCascadeKey] = useState(0);
  const [lastClickedStar, setLastClickedStar] = useState<number | null>(null);
  const burstTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (burstTimerRef.current !== null) {
        window.clearTimeout(burstTimerRef.current);
      }
    };
  }, []);

  const triggerFiveStarBurst = () => {
    if (shouldReduceMotion) return;
    setBurstKey((prev) => prev + 1);
    if (burstTimerRef.current !== null) {
      window.clearTimeout(burstTimerRef.current);
    }
    burstTimerRef.current = window.setTimeout(() => {
      burstTimerRef.current = null;
      setBurstKey(0);
    }, 760);
  };

  const handleSelectStar = (star: number) => {
    if (disabled) return;
    onChange(star);
    setLastClickedStar(star);
    setCascadeKey((prev) => prev + 1);
    triggerHapticFeedback(star === 5 ? 'verify' : 'tap', !shouldReduceMotion);
    if (star === 5) {
      triggerFiveStarBurst();
    } else if (burstKey !== 0) {
      if (burstTimerRef.current !== null) {
        window.clearTimeout(burstTimerRef.current);
        burstTimerRef.current = null;
      }
      setBurstKey(0);
    }
  };

  const previewTarget = hoveredStar ?? value;
  const buttonClass =
    size === 'sm'
      ? 'relative w-10 h-10 rounded-full flex items-center justify-center cursor-pointer disabled:cursor-default'
      : 'relative w-11 h-11 rounded-full flex items-center justify-center cursor-pointer disabled:cursor-default';
  const iconClass = size === 'sm' ? 'w-5.5 h-5.5' : 'w-7 h-7';

  return (
    <div
      className={`relative inline-flex items-center justify-center ${
        size === 'sm' ? 'gap-0.5' : 'gap-1.5'
      }`}
      onMouseLeave={() => setHoveredStar(null)}
    >
      {[1, 2, 3, 4, 5].map((star, idx) => {
        const active = star <= value;
        const previewActive = star <= previewTarget;
        const isFiveStar = star === 5;
        const isClickedTarget = lastClickedStar === star;

        return (
          <motion.button
            key={star}
            type="button"
            disabled={disabled}
            onMouseEnter={() => {
              if (!disabled) setHoveredStar(star);
            }}
            onClick={() => handleSelectStar(star)}
            whileTap={
              disabled || shouldReduceMotion ? undefined : { scale: 0.86 }
            }
            aria-label={
              isEn ? `${star} star rating` : `${star} 星评价`
            }
            aria-pressed={active}
            className={buttonClass}
          >
            {/* 点选五星时的光环脉冲与多点粒子爆发 */}
            {isFiveStar && burstKey > 0 && !shouldReduceMotion && (
              <div
                key={`five-burst-${burstKey}`}
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-visible"
              >
                <motion.span
                  initial={{ scale: 0.45, opacity: 0.85 }}
                  animate={{ scale: 1.72, opacity: 0 }}
                  transition={{ duration: 0.46, ease: APPLE_EASE }}
                  className="absolute w-8 h-8 rounded-full border-2 border-amber-400/80"
                />
                <motion.span
                  initial={{ scale: 0.35, opacity: 0.65 }}
                  animate={{ scale: 1.35, opacity: 0 }}
                  transition={{ duration: 0.38, delay: 0.04, ease: APPLE_EASE }}
                  className="absolute w-7 h-7 rounded-full bg-amber-300/35"
                />
                {FIVE_STAR_PARTICLES.map((p) => (
                  <motion.span
                    key={p.id}
                    initial={{ x: 0, y: 0, scale: 0.2, opacity: 0 }}
                    animate={{
                      x: [0, p.dx * 0.78, p.dx],
                      y: [0, p.dy * 0.78, p.dy],
                      scale: [0.2, 1.2, 0.3],
                      opacity: [0, 1, 0.9, 0],
                    }}
                    transition={{
                      duration: p.duration,
                      delay: p.delay,
                      ease: APPLE_EASE,
                    }}
                    style={{
                      width: `${p.size}px`,
                      height: `${p.size}px`,
                      backgroundColor: p.color,
                    }}
                    className="absolute rounded-full shadow-[0_0_6px_rgba(251,191,36,0.55)] will-change-transform"
                  />
                ))}
              </div>
            )}

            {/* 五星触发时 1~4 星同步浮现微弱星尘点缀，增强整排星级联动感 */}
            {!isFiveStar && active && burstKey > 0 && !shouldReduceMotion && (
              <div
                key={`companion-burst-${star}-${burstKey}`}
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-visible"
              >
                {COMPANION_STAR_DOTS.map((dot, dotIdx) => (
                  <motion.span
                    key={dotIdx}
                    initial={{ x: 0, y: 0, scale: 0.2, opacity: 0 }}
                    animate={{
                      x: dot.dx,
                      y: dot.dy,
                      scale: [0.3, 1.1, 0.25],
                      opacity: [0, 0.95, 0],
                    }}
                    transition={{
                      duration: 0.44,
                      delay: idx * 0.025 + dotIdx * 0.03,
                      ease: APPLE_EASE,
                    }}
                    style={{
                      width: `${dot.size}px`,
                      height: `${dot.size}px`,
                      backgroundColor: dot.color,
                    }}
                    className="absolute rounded-full will-change-transform"
                  />
                ))}
              </div>
            )}

            {/* 1~4 星点击时的单星轻盈波纹 */}
            <AnimatePresence>
              {!isFiveStar &&
                isClickedTarget &&
                cascadeKey > 0 &&
                !shouldReduceMotion && (
                  <motion.span
                    key={`tap-ring-${cascadeKey}`}
                    aria-hidden="true"
                    initial={{ scale: 0.5, opacity: 0.65 }}
                    animate={{ scale: 1.45, opacity: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.32, ease: APPLE_EASE }}
                    className="pointer-events-none absolute w-7 h-7 rounded-full border border-amber-400/70"
                  />
                )}
            </AnimatePresence>

            <motion.span
              key={
                active && cascadeKey > 0 && !shouldReduceMotion
                  ? `star-pop-${star}-${cascadeKey}`
                  : `star-idle-${star}`
              }
              initial={
                active && cascadeKey > 0 && !shouldReduceMotion
                  ? {
                      scale: isFiveStar && value === 5 ? 0.72 : 0.84,
                      rotate: isFiveStar && value === 5 ? -16 : -6,
                    }
                  : false
              }
              animate={
                celebrateActive && active && !shouldReduceMotion
                  ? {
                      rotate: [0, -10, 14, 0],
                      scale: [1, 1.18, 1],
                    }
                  : hoveredStar !== null && previewActive && !shouldReduceMotion
                  ? { scale: 1.1, rotate: 0 }
                  : { scale: 1, rotate: 0 }
              }
              transition={
                celebrateActive
                  ? {
                      duration: 0.28,
                      delay: idx * 0.025,
                      ease: APPLE_EASE,
                    }
                  : {
                      ...APPLE_SPRING_SNAPPY,
                      delay:
                        active && cascadeKey > 0 && !shouldReduceMotion
                          ? idx * 0.024
                          : 0,
                    }
              }
              className="relative z-10 inline-flex items-center justify-center will-change-transform"
            >
              <Star
                className={`${iconClass} transition-colors duration-150 ${
                  previewActive
                    ? active
                      ? 'fill-amber-400 text-amber-500 drop-shadow-[0_1px_4px_rgba(245,158,11,0.32)]'
                      : 'fill-amber-300/60 text-amber-400/80'
                    : 'text-slate-300 dark:text-slate-600'
                }`}
                strokeWidth={1.6}
              />
            </motion.span>
          </motion.button>
        );
      })}
    </div>
  );
};
