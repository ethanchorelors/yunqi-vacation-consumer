import React, { useId, useMemo } from 'react';
import { motion } from 'motion/react';
import { SevereWeatherAlert } from '../utils/weatherForecast';

export type WeatherBackdropKind = SevereWeatherAlert['kind'] | 'clear';

interface WeatherParticleBackdropProps {
  kind: WeatherBackdropKind;
  ambientSunbeams?: boolean;
  powerSavingMode?: boolean;
}

interface RainDropSpec {
  id: number;
  x: number;
  y: number;
  len: number;
  duration: number;
  delay: number;
  opacity: number;
  strokeWidth: number;
  foreground: boolean;
}

interface RainSplashSpec {
  id: number;
  cx: number;
  cy: number;
  rx: number;
  duration: number;
  delay: number;
}

interface WindStreakSpec {
  id: number;
  y: number;
  width: number;
  curve: number;
  duration: number;
  delay: number;
  opacity: number;
}

interface SnowFlakeSpec {
  id: number;
  x: number;
  r: number;
  scale: number;
  drift: number;
  duration: number;
  delay: number;
  opacity: number;
  isCrystal: boolean;
  spinDir: 1 | -1;
}

interface SunBeamSpec {
  id: number;
  angle: number;
  spread: number;
  length: number;
  duration: number;
  delay: number;
  baseOpacity: number;
}

interface LightMoteSpec {
  id: number;
  x: number;
  y: number;
  r: number;
  duration: number;
  delay: number;
  opacity: number;
}

function deterministic(seed: number): number {
  const x = Math.sin(seed * 9301 + 49297) * 233280;
  return x - Math.floor(x);
}

const GRADIENT_OVERLAY_BY_KIND: Record<WeatherBackdropKind, string> = {
  storm:
    'bg-gradient-to-b from-slate-950/92 via-indigo-950/84 to-slate-900/92',
  heavy_rain:
    'bg-gradient-to-b from-slate-900/88 via-sky-950/82 to-cyan-950/90',
  gale: 'bg-gradient-to-b from-slate-900/84 via-teal-950/76 to-amber-950/68',
  blizzard:
    'bg-gradient-to-b from-slate-950/88 via-sky-950/80 to-indigo-950/88',
  extreme_cold:
    'bg-gradient-to-b from-slate-950/88 via-sky-950/80 to-indigo-950/88',
  extreme_heat:
    'bg-gradient-to-b from-stone-950/82 via-amber-950/70 to-orange-950/80',
  clear:
    'bg-gradient-to-b from-sky-950/78 via-cyan-950/68 to-amber-950/65',
};

export const WeatherParticleBackdrop: React.FC<WeatherParticleBackdropProps> = ({
  kind,
  ambientSunbeams = false,
  powerSavingMode = false,
}) => {
  const uid = useId().replace(/:/g, '');
  const rainGradId = `rain-grad-${uid}`;
  const windGradId = `wind-grad-${uid}`;
  const beamGradId = `beam-grad-${uid}`;
  const solarCoreId = `solar-core-${uid}`;
  const snowGlowId = `snow-glow-${uid}`;

  const isRain = kind === 'heavy_rain' || kind === 'storm';
  const isSnow = kind === 'extreme_cold' || kind === 'blizzard';
  const isClearOrHeat = kind === 'extreme_heat' || kind === 'clear';
  const showSunbeams = isClearOrHeat || ambientSunbeams;

  // 1. 下雨粒子：前景+背景双层斜向雨丝 & 底部水花涟漪
  const rainDrops = useMemo<RainDropSpec[]>(
    () =>
      Array.from({ length: kind === 'storm' ? 48 : 40 }, (_, i) => {
        const foreground = i % 3 === 0;
        return {
          id: i,
          x: Math.round(deterministic(i + 1) * 460 - 30),
          y: Math.round(deterministic(i + 50) * -260 - 40),
          len: foreground
            ? 38 + Math.round(deterministic(i + 90) * 32)
            : 20 + Math.round(deterministic(i + 90) * 20),
          duration: foreground
            ? 0.56 + deterministic(i + 120) * 0.28
            : 0.85 + deterministic(i + 120) * 0.45,
          delay: deterministic(i + 170) * 1.4,
          opacity: foreground
            ? 0.45 + deterministic(i + 210) * 0.4
            : 0.2 + deterministic(i + 210) * 0.25,
          strokeWidth: foreground ? 1.85 : 1.05,
          foreground,
        };
      }),
    [kind]
  );

  const rainSplashes = useMemo<RainSplashSpec[]>(
    () =>
      Array.from({ length: 12 }, (_, i) => ({
        id: i,
        cx: 28 + Math.round(deterministic(i + 281) * 344),
        cy: 620 + Math.round(deterministic(i + 307) * 150),
        rx: 10 + Math.round(deterministic(i + 331) * 12),
        duration: 0.9 + deterministic(i + 359) * 0.6,
        delay: deterministic(i + 379) * 1.6,
      })),
    []
  );

  // 2. 大风粒子：空气动力学曲线风带 + 飞沫微粒
  const windStreaks = useMemo<WindStreakSpec[]>(
    () =>
      Array.from({ length: 18 }, (_, i) => ({
        id: i,
        y: 60 + Math.round(deterministic(i + 11) * 680),
        width: 115 + Math.round(deterministic(i + 41) * 145),
        curve: (deterministic(i + 83) - 0.5) * 40,
        duration: 1.35 + deterministic(i + 109) * 1.35,
        delay: deterministic(i + 151) * 1.8,
        opacity: 0.26 + deterministic(i + 199) * 0.44,
      })),
    []
  );

  const galeMotes = useMemo(
    () =>
      Array.from({ length: 20 }, (_, i) => ({
        id: i,
        y: 75 + Math.round(deterministic(i + 301) * 660),
        r: 1.4 + deterministic(i + 347) * 2.2,
        duration: 1.65 + deterministic(i + 389) * 1.5,
        delay: deterministic(i + 419) * 2.0,
        opacity: 0.3 + deterministic(i + 457) * 0.45,
      })),
    []
  );

  // 3. 大雪粒子：六角雪花结晶旋转飘落 + 景深柔光雪粒
  const snowFlakes = useMemo<SnowFlakeSpec[]>(
    () =>
      Array.from({ length: kind === 'blizzard' ? 42 : 34 }, (_, i) => {
        const isCrystal = i % 3 === 0;
        return {
          id: i,
          x: Math.round(deterministic(i + 503) * 390 + 5),
          r: isCrystal
            ? 3.2 + deterministic(i + 547) * 2.5
            : 1.8 + deterministic(i + 547) * 3.2,
          scale: isCrystal ? 0.8 + deterministic(i + 563) * 0.55 : 1,
          drift: (deterministic(i + 587) - 0.5) * (kind === 'blizzard' ? 76 : 48),
          duration:
            (kind === 'blizzard' ? 3.2 : 4.5) + deterministic(i + 613) * 3.2,
          delay: deterministic(i + 653) * 3.2,
          opacity: isCrystal
            ? 0.55 + deterministic(i + 691) * 0.4
            : 0.3 + deterministic(i + 691) * 0.45,
          isCrystal,
          spinDir: i % 2 === 0 ? 1 : -1,
        };
      }),
    [kind]
  );

  // 4. 晴空 / 高温：扩散光束射线 + 太阳光晕脉冲 + 浮尘光斑
  const sunBeams = useMemo<SunBeamSpec[]>(
    () => [
      { id: 0, angle: 112, spread: 14, length: 920, duration: 5.8, delay: 0, baseOpacity: 0.32 },
      { id: 1, angle: 128, spread: 18, length: 960, duration: 6.4, delay: 0.6, baseOpacity: 0.42 },
      { id: 2, angle: 146, spread: 13, length: 940, duration: 5.2, delay: 1.1, baseOpacity: 0.34 },
      { id: 3, angle: 162, spread: 16, length: 900, duration: 6.8, delay: 0.3, baseOpacity: 0.28 },
      { id: 4, angle: 178, spread: 12, length: 820, duration: 5.6, delay: 1.4, baseOpacity: 0.22 },
    ],
    []
  );

  const lightMotes = useMemo<LightMoteSpec[]>(
    () =>
      Array.from({ length: 26 }, (_, i) => ({
        id: i,
        x: Math.round(deterministic(i + 701) * 380 + 10),
        y: 120 + Math.round(deterministic(i + 739) * 620),
        r: 1.5 + deterministic(i + 773) * 3.0,
        duration: 3.4 + deterministic(i + 809) * 2.6,
        delay: deterministic(i + 839) * 2.4,
        opacity: 0.28 + deterministic(i + 877) * 0.5,
      })),
    []
  );

  const sunOriginX = 338;
  const sunOriginY = 64;

  return (
    <motion.div
      aria-hidden="true"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3 }}
      className={`pointer-events-none absolute inset-0 overflow-hidden ${GRADIENT_OVERLAY_BY_KIND[kind]}`}
    >
      {/* 顶部氛围光晕 */}
      <motion.div
        animate={
          powerSavingMode
            ? undefined
            : {
                opacity: [0.45, 0.78, 0.45],
                scale: [1, 1.08, 1],
              }
        }
        transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
        className={`absolute -top-24 left-1/2 -translate-x-1/2 w-[540px] h-[340px] rounded-full blur-3xl ${
          kind === 'storm'
            ? 'bg-indigo-400/28'
            : kind === 'heavy_rain'
            ? 'bg-sky-400/24'
            : kind === 'gale'
            ? 'bg-teal-400/24'
            : isClearOrHeat
            ? 'bg-amber-300/35'
            : 'bg-cyan-300/26'
        }`}
      />

      {/* 雷暴闪电瞬时辉光 */}
      {kind === 'storm' && !powerSavingMode && (
        <motion.div
          animate={{ opacity: [0, 0, 0.3, 0, 0.18, 0, 0] }}
          transition={{
            duration: 5.5,
            times: [0, 0.56, 0.58, 0.61, 0.63, 0.67, 1],
            repeat: Infinity,
          }}
          className="absolute inset-0 bg-indigo-200/30"
        />
      )}

      {/* 全屏 SVG 气象粒子层 */}
      <svg
        className="w-full h-full"
        viewBox="0 0 400 800"
        preserveAspectRatio="xMidYMid slice"
        fill="none"
      >
        <defs>
          <linearGradient id={rainGradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#bae6fd" stopOpacity="0" />
            <stop offset="65%" stopColor="#7dd3fc" stopOpacity="0.88" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0.98" />
          </linearGradient>

          <linearGradient id={windGradId} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#99f6e4" stopOpacity="0" />
            <stop offset="45%" stopColor="#5eead4" stopOpacity="0.82" />
            <stop offset="85%" stopColor="#fde68a" stopOpacity="0.58" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
          </linearGradient>

          <linearGradient id={beamGradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#fef9c3" stopOpacity="0.9" />
            <stop offset="40%" stopColor="#fde047" stopOpacity="0.38" />
            <stop offset="100%" stopColor="#fb923c" stopOpacity="0" />
          </linearGradient>

          <radialGradient id={solarCoreId} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#fef9c3" stopOpacity="0.92" />
            <stop offset="35%" stopColor="#fde047" stopOpacity="0.45" />
            <stop offset="70%" stopColor="#fb923c" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#ea580c" stopOpacity="0" />
          </radialGradient>

          <radialGradient id={snowGlowId} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
            <stop offset="55%" stopColor="#bae6fd" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#bae6fd" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* 1. 下雨（强降雨 / 雷暴）：双层雨丝下落 + 水花涟漪 + 闪电 */}
        {isRain && (
          <g>
            {rainDrops.map((drop) => (
              <motion.line
                key={drop.id}
                x1={drop.x}
                y1={drop.y}
                x2={drop.x - drop.len * 0.22}
                y2={drop.y + drop.len}
                stroke={`url(#${rainGradId})`}
                strokeWidth={drop.strokeWidth}
                strokeLinecap="round"
                initial={{ opacity: drop.opacity * 0.65, y: 0, x: 0 }}
                animate={
                  powerSavingMode
                    ? { opacity: drop.opacity * 0.45 }
                    : {
                        y: [0, 980],
                        x: [0, -195],
                        opacity: [0, drop.opacity, drop.opacity, 0],
                      }
                }
                transition={
                  powerSavingMode
                    ? undefined
                    : {
                        duration: drop.duration,
                        delay: drop.delay,
                        repeat: Infinity,
                        ease: 'linear',
                      }
                }
              />
            ))}

            {/* 落地水花涟漪扩散 */}
            {!powerSavingMode &&
              rainSplashes.map((sp) => (
                <motion.ellipse
                  key={`splash-${sp.id}`}
                  cx={sp.cx}
                  cy={sp.cy}
                  rx={sp.rx}
                  ry={Math.max(2.5, sp.rx * 0.28)}
                  stroke="#bae6fd"
                  strokeWidth="1.1"
                  initial={{ scale: 0.25, opacity: 0.7 }}
                  animate={{ scale: [0.25, 1.35], opacity: [0.75, 0] }}
                  transition={{
                    duration: sp.duration,
                    delay: sp.delay,
                    repeat: Infinity,
                    ease: 'easeOut',
                  }}
                />
              ))}

            {/* 分叉闪电轨迹（仅雷暴） */}
            {kind === 'storm' && !powerSavingMode && (
              <motion.g
                animate={{ opacity: [0, 0, 0.95, 0.12, 0.78, 0, 0] }}
                transition={{
                  duration: 5.5,
                  times: [0, 0.56, 0.58, 0.6, 0.625, 0.66, 1],
                  repeat: Infinity,
                }}
              >
                <path
                  d="M276 14 L242 126 L272 134 L228 264 L252 152 L222 144 Z"
                  fill="#e0e7ff"
                  stroke="#a5b4fc"
                  strokeWidth="1.5"
                />
                <path
                  d="M248 136 L204 198 L224 196 L192 238"
                  stroke="#c7d2fe"
                  strokeWidth="1.3"
                  strokeLinecap="round"
                />
              </motion.g>
            )}
          </g>
        )}

        {/* 2. 大风 / 强阵风：空气动力学流线风带 + 海雾飞沫 */}
        {kind === 'gale' && (
          <g>
            {windStreaks.map((w) => {
              const d = `M 0 ${w.y} Q ${Math.round(w.width * 0.48)} ${
                w.y + w.curve
              } ${w.width} ${w.y - Math.round(w.curve * 0.35)}`;
              return (
                <motion.path
                  key={w.id}
                  d={d}
                  stroke={`url(#${windGradId})`}
                  strokeWidth={w.id % 3 === 0 ? 2.3 : 1.4}
                  strokeLinecap="round"
                  initial={{ x: -w.width - 40, opacity: w.opacity * 0.5 }}
                  animate={
                    powerSavingMode
                      ? { x: 80, opacity: w.opacity * 0.45 }
                      : {
                          x: [-w.width - 60, 460],
                          opacity: [0, w.opacity, w.opacity, 0],
                        }
                  }
                  transition={
                    powerSavingMode
                      ? undefined
                      : {
                          duration: w.duration,
                          delay: w.delay,
                          repeat: Infinity,
                          ease: [0.22, 0.61, 0.36, 1],
                        }
                  }
                />
              );
            })}

            {galeMotes.map((m) => (
              <motion.circle
                key={`mote-${m.id}`}
                cx={0}
                cy={m.y}
                r={m.r}
                fill={m.id % 3 === 0 ? '#fde68a' : '#99f6e4'}
                initial={{ x: -20, y: 0, opacity: m.opacity * 0.5 }}
                animate={
                  powerSavingMode
                    ? { x: 180, opacity: m.opacity * 0.4 }
                    : {
                        x: [-20, 430],
                        y: [0, -20, 12, -8],
                        opacity: [0, m.opacity, m.opacity, 0],
                      }
                }
                transition={
                  powerSavingMode
                    ? undefined
                    : {
                        duration: m.duration,
                        delay: m.delay,
                        repeat: Infinity,
                        ease: 'linear',
                      }
                }
              />
            ))}
          </g>
        )}

        {/* 3. 大雪 / 寒潮：精细六角雪晶旋转飘落 + 柔焦雪团 */}
        {isSnow && (
          <g>
            {snowFlakes.map((f) => (
              <motion.g
                key={f.id}
                initial={{ x: f.x, y: -36, opacity: f.opacity * 0.6 }}
                animate={
                  powerSavingMode
                    ? { x: f.x, y: 240, opacity: f.opacity * 0.45 }
                    : {
                        y: [-36, 845],
                        x: [f.x, f.x + f.drift, f.x - f.drift * 0.55, f.x],
                        rotate: f.isCrystal ? [0, f.spinDir * 240] : 0,
                        opacity: [0, f.opacity, f.opacity, 0],
                      }
                }
                transition={
                  powerSavingMode
                    ? undefined
                    : {
                        duration: f.duration,
                        delay: f.delay,
                        repeat: Infinity,
                        ease: 'linear',
                      }
                }
              >
                {f.isCrystal ? (
                  <g transform={`scale(${f.scale})`}>
                    <path
                      d="M0 -7.5 L0 7.5 M-6.5 -3.75 L6.5 3.75 M-6.5 3.75 L6.5 -3.75"
                      stroke="#f0f9ff"
                      strokeWidth="1.35"
                      strokeLinecap="round"
                    />
                    <path
                      d="M-2 -5 L0 -3 L2 -5 M-2 5 L0 3 L2 5 M3.3 -4.1 L2.6 -1.5 L5.3 -1.2 M-3.3 4.1 L-2.6 1.5 L-5.3 1.2"
                      stroke="#bae6fd"
                      strokeWidth="1.05"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </g>
                ) : (
                  <circle cx={0} cy={0} r={f.r * 1.4} fill={`url(#${snowGlowId})`} />
                )}
              </motion.g>
            ))}
          </g>
        )}

        {/* 4. 晴空 / 高温 / 晴日阵风：动态光束扩散射线 + 扩散光环 + 浮尘光斑 */}
        {showSunbeams && (
          <g opacity={isClearOrHeat ? 1 : 0.58}>
            {/* 太阳光晕中心 + 光环扩散波 */}
            <motion.circle
              cx={sunOriginX}
              cy={sunOriginY}
              r={165}
              fill={`url(#${solarCoreId})`}
              animate={
                powerSavingMode
                  ? undefined
                  : { scale: [1, 1.14, 1], opacity: [0.78, 1, 0.78] }
              }
              transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
            />

            {!powerSavingMode &&
              [0, 1, 2].map((ringIdx) => (
                <motion.circle
                  key={`sun-ring-${ringIdx}`}
                  cx={sunOriginX}
                  cy={sunOriginY}
                  r={72}
                  stroke="#fef08a"
                  strokeWidth="1.4"
                  initial={{ scale: 0.4, opacity: 0.55 }}
                  animate={{ scale: [0.4, 3.8], opacity: [0.55, 0] }}
                  transition={{
                    duration: 4.8,
                    delay: ringIdx * 1.6,
                    repeat: Infinity,
                    ease: 'easeOut',
                  }}
                />
              ))}

            {/* 放射状动态扩散光束（从光源向西南扇形铺开） */}
            {sunBeams.map((beam) => {
              const halfSpread = beam.spread / 2;
              const radA = ((beam.angle - halfSpread) * Math.PI) / 180;
              const radB = ((beam.angle + halfSpread) * Math.PI) / 180;
              const x1 = sunOriginX + Math.cos(radA) * beam.length;
              const y1 = sunOriginY + Math.sin(radA) * beam.length;
              const x2 = sunOriginX + Math.cos(radB) * beam.length;
              const y2 = sunOriginY + Math.sin(radB) * beam.length;

              return (
                <motion.polygon
                  key={`beam-${beam.id}`}
                  points={`${sunOriginX},${sunOriginY} ${x1.toFixed(1)},${y1.toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)}`}
                  fill={`url(#${beamGradId})`}
                  style={{ transformOrigin: `${sunOriginX}px ${sunOriginY}px` }}
                  initial={{ opacity: beam.baseOpacity * 0.65, scale: 0.96 }}
                  animate={
                    powerSavingMode
                      ? { opacity: beam.baseOpacity * 0.55 }
                      : {
                          opacity: [
                            beam.baseOpacity * 0.45,
                            beam.baseOpacity,
                            beam.baseOpacity * 0.5,
                          ],
                          scale: [0.95, 1.07, 0.95],
                          rotate: [-2.2, 2.5, -2.2],
                        }
                  }
                  transition={
                    powerSavingMode
                      ? undefined
                      : {
                          duration: beam.duration,
                          delay: beam.delay,
                          repeat: Infinity,
                          ease: 'easeInOut',
                        }
                  }
                />
              );
            })}

            {/* 高温热浪纹理（仅 extreme_heat 额外叠加） */}
            {kind === 'extreme_heat' &&
              [0, 1, 2, 3].map((waveIdx) => (
                <motion.path
                  key={`heat-wave-${waveIdx}`}
                  d={`M -20 ${590 + waveIdx * 48} Q 100 ${
                    572 + waveIdx * 48
                  } 200 ${590 + waveIdx * 48} T 420 ${590 + waveIdx * 48}`}
                  stroke="#fdba74"
                  strokeWidth="1.35"
                  strokeOpacity="0.34"
                  animate={
                    powerSavingMode
                      ? undefined
                      : { y: [0, -26, 0], opacity: [0.14, 0.45, 0.14] }
                  }
                  transition={{
                    duration: 3.6 + waveIdx * 0.4,
                    repeat: Infinity,
                    ease: 'easeInOut',
                  }}
                />
              ))}

            {/* 漂浮金色光斑微粒 */}
            {lightMotes.map((m) => (
              <motion.circle
                key={`light-mote-${m.id}`}
                cx={m.x}
                cy={m.y}
                r={m.r}
                fill={kind === 'clear' ? '#fef9c3' : '#fde047'}
                initial={{ y: 0, opacity: m.opacity * 0.45 }}
                animate={
                  powerSavingMode
                    ? { opacity: m.opacity * 0.35 }
                    : {
                        y: [0, -180],
                        x: [0, (m.id % 2 === 0 ? 1 : -1) * 22, 0],
                        scale: [0.7, 1.2, 0.7],
                        opacity: [0, m.opacity, 0],
                      }
                }
                transition={
                  powerSavingMode
                    ? undefined
                    : {
                        duration: m.duration,
                        delay: m.delay,
                        repeat: Infinity,
                        ease: 'easeInOut',
                      }
                }
              />
            ))}
          </g>
        )}
      </svg>
    </motion.div>
  );
};
