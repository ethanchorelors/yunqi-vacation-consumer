import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { CalendarHeart, Moon } from 'lucide-react';
import { THEME_LIBRARY } from '../data/resortData';
import { ThemeKey } from '../types/resort';
import { HolidaySpec } from '../utils/holidayAtmosphere';

interface HolidayAtmosphereRendererProps {
  activeHoliday: HolidaySpec | null;
  autoStatutoryHoliday: HolidaySpec | null;
  accentTheme: ThemeKey;
  powerSavingMode?: boolean;
  showBanner?: boolean;
}

interface Particle {
  x: number;
  y: number;
  size: number;
  vx: number;
  vy: number;
  phase: number;
  alpha: number;
  useThemeTint: boolean;
}

export const HolidayAtmosphereRenderer: React.FC<
  HolidayAtmosphereRendererProps
> = ({
  activeHoliday,
  autoStatutoryHoliday,
  accentTheme,
  powerSavingMode = false,
  showBanner = true,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const themeSwatch = THEME_LIBRARY[accentTheme]?.swatch ?? '#10786c';

  // Canvas 节日粒子动效渲染（与产品主题色融合，支持省电模式降帧静态化）
  useEffect(() => {
    if (!activeHoliday) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = (canvas.width = 390);
    const height = (canvas.height = 680);

    const count = activeHoliday.particleKind === 'lantern' ? 9 : 16;
    const particles: Particle[] = Array.from({ length: count }, (_, idx) => ({
      x: ((idx * 53 + 24) % (width - 40)) + 20,
      y: ((idx * 79 + 30) % (height - 80)) + 40,
      size:
        activeHoliday.particleKind === 'lantern'
          ? 7 + (idx % 3) * 2
          : 4 + (idx % 4) * 1.4,
      vx: ((idx % 3) - 1) * 0.22,
      vy:
        activeHoliday.particleKind === 'lantern'
          ? -(0.28 + (idx % 3) * 0.12)
          : 0.32 + (idx % 4) * 0.14,
      phase: idx * 0.85,
      alpha: 0.22 + (idx % 3) * 0.1,
      useThemeTint: idx % 2 === 1,
    }));

    const drawParticle = (p: Particle, tSec: number) => {
      const color = p.useThemeTint ? themeSwatch : activeHoliday.primaryColor;
      const swayX = p.x + Math.sin(tSec * 1.3 + p.phase) * 7;

      ctx.save();
      ctx.globalAlpha = p.alpha;

      if (activeHoliday.particleKind === 'lantern') {
        // 极简红灯笼/主题色灯笼剪影
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.ellipse(swayX, p.y, p.size * 0.72, p.size * 0.92, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = activeHoliday.secondaryColor;
        ctx.fillRect(swayX - p.size * 0.32, p.y - p.size * 0.98, p.size * 0.64, 2);
        ctx.fillRect(swayX - p.size * 0.32, p.y + p.size * 0.88, p.size * 0.64, 2);
        ctx.strokeStyle = activeHoliday.secondaryColor;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(swayX, p.y + p.size * 0.92);
        ctx.lineTo(swayX, p.y + p.size * 1.42);
        ctx.stroke();
      } else if (activeHoliday.particleKind === 'moon') {
        // 中秋月影微光与飘落桂瓣
        ctx.fillStyle = p.useThemeTint ? themeSwatch : activeHoliday.secondaryColor;
        ctx.beginPath();
        ctx.ellipse(
          swayX,
          p.y,
          p.size * 0.55,
          p.size * 0.3,
          tSec * 0.6 + p.phase,
          0,
          Math.PI * 2
        );
        ctx.fill();
      } else if (activeHoliday.particleKind === 'leaf') {
        // 端午青叶几何形态
        ctx.fillStyle = color;
        ctx.translate(swayX, p.y);
        ctx.rotate(Math.sin(tSec + p.phase) * 0.45);
        ctx.beginPath();
        ctx.moveTo(0, -p.size);
        ctx.quadraticCurveTo(p.size * 0.6, 0, 0, p.size);
        ctx.quadraticCurveTo(-p.size * 0.6, 0, 0, -p.size);
        ctx.fill();
      } else if (activeHoliday.particleKind === 'willow') {
        // 清明微雨斜线
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(swayX, p.y);
        ctx.lineTo(swayX - 4, p.y + p.size * 2.1);
        ctx.stroke();
      } else {
        // 国庆/五一星辉 & 元旦雪影
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(swayX, p.y, p.size * 0.48, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    };

    const drawStaticBackdropHalo = () => {
      if (activeHoliday.particleKind === 'moon') {
        const moonGrad = ctx.createRadialGradient(
          width - 52,
          56,
          6,
          width - 52,
          56,
          54
        );
        moonGrad.addColorStop(0, 'rgba(254, 240, 138, 0.34)');
        moonGrad.addColorStop(0.55, `${themeSwatch}26`);
        moonGrad.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = moonGrad;
        ctx.fillRect(width - 120, 0, 120, 120);

        // 右上角中秋弯月月影
        ctx.save();
        ctx.globalAlpha = 0.28;
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(width - 44, 48, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else {
        const halo = ctx.createRadialGradient(
          width - 42,
          44,
          4,
          width - 42,
          44,
          64
        );
        halo.addColorStop(0, `${activeHoliday.primaryColor}24`);
        halo.addColorStop(0.6, `${themeSwatch}14`);
        halo.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = halo;
        ctx.fillRect(width - 120, 0, 120, 120);
      }
    };

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (powerSavingMode || prefersReducedMotion) {
      ctx.clearRect(0, 0, width, height);
      drawStaticBackdropHalo();
      particles.slice(0, 6).forEach((p) => drawParticle(p, 0));
      return;
    }

    let rafId = 0;
    const render = (nowMs: number) => {
      const tSec = nowMs / 1000;
      ctx.clearRect(0, 0, width, height);
      drawStaticBackdropHalo();

      particles.forEach((p) => {
        p.x += p.vx;
        p.y += p.vy;
        if (p.vy < 0 && p.y < -20) {
          p.y = height + 18;
        } else if (p.vy > 0 && p.y > height + 20) {
          p.y = -18;
        }
        if (p.x < 12) p.x = width - 16;
        if (p.x > width - 12) p.x = 16;
        drawParticle(p, tSec);
      });

      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(rafId);
  }, [activeHoliday, themeSwatch, powerSavingMode]);

  if (!activeHoliday) {
    return null;
  }

  return (
    <>
      {/* 发现页全屏粒子动效氛围叠加层（不阻挡点击交互） */}
      {typeof document !== 'undefined' &&
        createPortal(
          <div
            aria-hidden="true"
            className="pointer-events-none fixed inset-y-0 left-1/2 -translate-x-1/2 w-full max-w-[390px] sm:max-w-[480px] lg:max-w-[640px] z-20 overflow-hidden"
          >
            <canvas ref={canvasRef} className="w-full h-full block" />
          </div>,
          document.body
        )}

      {/* 节日氛围轻量提示条（可按场景隐藏） */}
      {showBanner && (
        <section
          aria-label="节日氛围"
          className="rounded-2xl bg-[var(--card)] border border-[var(--line)] px-3.5 py-2.5 flex items-center justify-between gap-2"
        >
          <div className="min-w-0 space-y-0.5">
            <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[var(--tx)]">
              {activeHoliday.particleKind === 'moon' ? (
                <Moon className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              ) : (
                <CalendarHeart
                  className="w-3.5 h-3.5 shrink-0"
                  style={{ color: activeHoliday.primaryColor }}
                />
              )}
              <span className="truncate">
                {activeHoliday.shortLabel} · 法定假日氛围已开启
              </span>
            </div>
            <p className="text-[11px] text-[var(--tx2)] truncate">
              {activeHoliday.greeting} · 已联动「{THEME_LIBRARY[accentTheme].name}」主题色
            </p>
          </div>

          {autoStatutoryHoliday && (
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: themeSwatch }}
            />
          )}
        </section>
      )}
    </>
  );
};
