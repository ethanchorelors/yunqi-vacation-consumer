import React, { useEffect, useRef } from 'react';
import { Award, Sparkles } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { APPLE_SPRING_SNAPPY } from '../utils/motionPrimitives';

interface FireworkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  alpha: number;
  decay: number;
  gravity: number;
  drag: number;
  trail: Array<{ x: number; y: number }>;
  twinkle: boolean;
}

interface OrderCompletionFireworksProps {
  burstKey: number | null;
  powerSavingMode?: boolean;
  isEn?: boolean;
  onFinish?: () => void;
}

const FIREWORK_PALETTE = [
  '#fbbf24', // gold
  '#34d399', // emerald
  '#38bdf8', // sky cyan
  '#fb7185', // coral rose
  '#fde047', // bright star
  '#a78bfa', // soft violet
];

export const OrderCompletionFireworks: React.FC<OrderCompletionFireworksProps> = ({
  burstKey,
  powerSavingMode = false,
  isEn = false,
  onFinish,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;

  useEffect(() => {
    if (!burstKey) return;

    const finishTimer = window.setTimeout(() => {
      onFinishRef.current?.();
    }, powerSavingMode ? 2400 : 3200);

    if (powerSavingMode) {
      return () => window.clearTimeout(finishTimer);
    }

    const canvas = canvasRef.current;
    if (!canvas) {
      return () => window.clearTimeout(finishTimer);
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return () => window.clearTimeout(finishTimer);
    }

    const rect = canvas.getBoundingClientRect();
    const width = Math.max(rect.width, 280);
    const height = Math.max(rect.height, 180);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.scale(dpr, dpr);

    const particles: FireworkParticle[] = [];

    const spawnBurst = (cx: number, cy: number, count: number, power = 1) => {
      const baseColor =
        FIREWORK_PALETTE[Math.floor(Math.random() * FIREWORK_PALETTE.length)];
      const secondaryColor =
        FIREWORK_PALETTE[Math.floor(Math.random() * FIREWORK_PALETTE.length)];

      for (let i = 0; i < count; i += 1) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.25;
        const speed = (1.8 + Math.random() * 3.4) * power;
        const useGoldCore = i % 5 === 0;
        particles.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 0.6,
          radius: useGoldCore ? 2.4 : 1.4 + Math.random() * 1.4,
          color: useGoldCore
            ? '#ffffff'
            : i % 2 === 0
            ? baseColor
            : secondaryColor,
          alpha: 1,
          decay: 0.014 + Math.random() * 0.011,
          gravity: 0.065,
          drag: 0.965,
          trail: [],
          twinkle: Math.random() > 0.45,
        });
      }
    };

    // 4 波错落迷你烟花绽放（聚焦卡片上半区与头图边缘）
    spawnBurst(width * 0.24, Math.min(height * 0.26, 92), 26, 0.95);
    const burstTimers: number[] = [];

    burstTimers.push(
      window.setTimeout(() => {
        spawnBurst(width * 0.72, Math.min(height * 0.22, 82), 30, 1.08);
      }, 210)
    );
    burstTimers.push(
      window.setTimeout(() => {
        spawnBurst(width * 0.48, Math.min(height * 0.18, 68), 34, 1.18);
      }, 460)
    );
    burstTimers.push(
      window.setTimeout(() => {
        spawnBurst(width * 0.82, Math.min(height * 0.34, 120), 22, 0.88);
      }, 760)
    );

    let rafId = 0;
    const startedAt = performance.now();

    const renderFrame = (nowMs: number) => {
      ctx.clearRect(0, 0, width, height);

      for (let i = particles.length - 1; i >= 0; i -= 1) {
        const p = particles[i];
        p.trail.push({ x: p.x, y: p.y });
        if (p.trail.length > 5) p.trail.shift();

        p.vx *= p.drag;
        p.vy = p.vy * p.drag + p.gravity;
        p.x += p.vx;
        p.y += p.vy;
        p.alpha -= p.decay;

        if (p.alpha <= 0.02) {
          particles.splice(i, 1);
          continue;
        }

        const flicker = p.twinkle
          ? 0.65 + 0.35 * Math.sin(nowMs * 0.03 + i)
          : 1;
        const drawAlpha = Math.max(0, Math.min(1, p.alpha * flicker));

        // 绘制微光尾迹
        if (p.trail.length >= 2) {
          ctx.beginPath();
          ctx.moveTo(p.trail[0].x, p.trail[0].y);
          for (let t = 1; t < p.trail.length; t += 1) {
            ctx.lineTo(p.trail[t].x, p.trail[t].y);
          }
          ctx.strokeStyle = p.color;
          ctx.globalAlpha = drawAlpha * 0.38;
          ctx.lineWidth = Math.max(0.8, p.radius * 0.85);
          ctx.lineCap = 'round';
          ctx.stroke();
        }

        // 绘制烟花星火粒子
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.globalAlpha = drawAlpha;
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 8;
        ctx.fill();
        ctx.shadowBlur = 0;
      }

      ctx.globalAlpha = 1;

      if (particles.length > 0 || nowMs - startedAt < 1100) {
        rafId = window.requestAnimationFrame(renderFrame);
      } else {
        ctx.clearRect(0, 0, width, height);
      }
    };

    rafId = window.requestAnimationFrame(renderFrame);

    return () => {
      window.clearTimeout(finishTimer);
      burstTimers.forEach((id) => window.clearTimeout(id));
      if (rafId) window.cancelAnimationFrame(rafId);
      ctx.clearRect(0, 0, width, height);
    };
  }, [burstKey, powerSavingMode]);

  return (
    <AnimatePresence>
      {burstKey !== null && (
        <div
          aria-live="polite"
          className="pointer-events-none absolute inset-0 z-30 overflow-hidden rounded-[22.5px]"
        >
          {/* Canvas 烟花粒子层 */}
          {!powerSavingMode && (
            <canvas
              ref={canvasRef}
              aria-hidden="true"
              className="w-full h-full block"
            />
          )}

          {/* 订单达成成就飘带浮层 */}
          <motion.div
            key={`completion-banner-${burstKey}`}
            initial={
              powerSavingMode
                ? { opacity: 0 }
                : { opacity: 0, y: -14, scale: 0.9 }
            }
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={
              powerSavingMode
                ? { opacity: 0 }
                : { opacity: 0, y: -8, scale: 0.95 }
            }
            transition={
              powerSavingMode ? { duration: 0.12 } : APPLE_SPRING_SNAPPY
            }
            className="absolute top-3 inset-x-3 flex justify-center"
          >
            <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-slate-950/88 text-white border border-amber-300/60 shadow-[0_6px_24px_rgba(251,191,36,0.35)] backdrop-blur-md text-[11.5px] font-extrabold">
              <Award className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span>
                {isEn
                  ? 'All Vouchers Verified · Trip Completed!'
                  : '全部子券核销完成 · 订单已圆满达成！'}
              </span>
              <Sparkles className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
