import { animate, type MotionValue } from 'motion/react';
import {
  APPLE_SPRING_BOUNCY,
  BUTLER_SQUASH_RECOVER_SPRING,
} from './motionPrimitives';

export interface BouncyBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export interface BouncyThrowResult {
  x: number;
  y: number;
  vx: number;
  vy: number;
  bounceCount: number;
}

export interface BouncyThrowOptions {
  posX: MotionValue<number>;
  posY: MotionValue<number>;
  scaleX?: MotionValue<number>;
  scaleY?: MotionValue<number>;
  bubbleOffsetX?: MotionValue<number>;
  initialVx: number;
  initialVy: number;
  bounds: BouncyBounds;
  restitution?: number;
  friction?: number;
  stopSpeed?: number;
  maxDurationMs?: number;
  onBoundaryImpact?: (axis: 'x' | 'y', impactSpeed: number) => void;
  onSettle: (result: BouncyThrowResult) => void;
}

/**
 * 边缘软阻尼橡皮筋映射：拖拽越过屏幕/容器边界时提供细腻弹性阻尼，避免硬撞截断感
 */
export function applyRubberBandDrag(
  raw: number,
  min: number,
  max: number,
  maxOver = 22
): number {
  if (raw < min) {
    const over = min - raw;
    const damped = (over * maxOver) / (over + maxOver * 1.45);
    return min - damped;
  }
  if (raw > max) {
    const over = raw - max;
    const damped = (over * maxOver) / (over + maxOver * 1.45);
    return max + damped;
  }
  return raw;
}

export function clampVelocity(v: number, maxAbs = 2100): number {
  if (!Number.isFinite(v)) return 0;
  return Math.max(-maxAbs, Math.min(maxAbs, v));
}

/**
 * 触发一次 GPU 合成层的挤压-回弹形变冲量（不触碰 React state）
 */
export function triggerSquashImpulse(
  scaleX: MotionValue<number> | undefined,
  scaleY: MotionValue<number> | undefined,
  axis: 'x' | 'y',
  impactSpeed: number
) {
  if (!scaleX || !scaleY) return;
  const intensity = Math.min(0.18, Math.max(0.04, (impactSpeed / 1600) * 0.16));
  if (axis === 'x') {
    scaleX.set(1 - intensity);
    scaleY.set(1 + intensity * 0.85);
  } else {
    scaleY.set(1 - intensity);
    scaleX.set(1 + intensity * 0.85);
  }
  animate(scaleX, 1, BUTLER_SQUASH_RECOVER_SPRING);
  animate(scaleY, 1, BUTLER_SQUASH_RECOVER_SPRING);
}

/**
 * 轻量级 2D 惯性抛掷与边界碰撞弹跳（Bouncy）物理引擎：
 * - 单 rAF 闭环直接驱动 MotionValue（transform 层），整个滑行与反弹期 0 次 React 重渲染
 * - 支持四向边界弹性碰撞（restitution）、挤压回弹（squash & stretch）与附属气泡惯性滞后反弹
 */
export function startBouncyThrowSimulation(
  opts: BouncyThrowOptions
): () => void {
  const {
    posX,
    posY,
    scaleX,
    scaleY,
    bubbleOffsetX,
    bounds,
    restitution = 0.56,
    friction = 3.7,
    stopSpeed = 165,
    maxDurationMs = 740,
    onBoundaryImpact,
    onSettle,
  } = opts;

  let vx = clampVelocity(opts.initialVx);
  let vy = clampVelocity(opts.initialVy);
  let x = posX.get();
  let y = posY.get();
  let bounceCount = 0;
  let rafId: number | null = null;
  let cancelled = false;
  let lastTs = performance.now();
  const startTs = lastTs;
  let lastImpactTs = 0;

  const finish = () => {
    if (cancelled) return;
    cancelled = true;
    rafId = null;
    onSettle({ x, y, vx, vy, bounceCount });
  };

  // 若初始释放速度极低，无需开启物理滑行，直接交还吸附逻辑
  if (Math.hypot(vx, vy) < stopSpeed && x >= bounds.minX && x <= bounds.maxX && y >= bounds.minY && y <= bounds.maxY) {
    finish();
    return () => {
      cancelled = true;
    };
  }

  const step = (now: number) => {
    if (cancelled) return;
    const rawDt = (now - lastTs) / 1000;
    lastTs = now;
    const dt = Math.min(0.032, Math.max(0.001, rawDt));

    const decay = Math.exp(-friction * dt);
    vx *= decay;
    vy *= decay;

    x += vx * dt;
    y += vy * dt;

    // 左右边界弹性碰撞检测
    if (x <= bounds.minX) {
      x = bounds.minX;
      const impact = Math.abs(vx);
      if (vx < 0) {
        vx = Math.abs(vx) * restitution;
        bounceCount += 1;
        if (impact > 180) {
          triggerSquashImpulse(scaleX, scaleY, 'x', impact);
          if (bubbleOffsetX) {
            bubbleOffsetX.set(Math.min(16, impact * 0.015));
            animate(bubbleOffsetX, 0, APPLE_SPRING_BOUNCY);
          }
          if (now - lastImpactTs > 95) {
            lastImpactTs = now;
            onBoundaryImpact?.('x', impact);
          }
        }
      }
    } else if (x >= bounds.maxX) {
      x = bounds.maxX;
      const impact = Math.abs(vx);
      if (vx > 0) {
        vx = -Math.abs(vx) * restitution;
        bounceCount += 1;
        if (impact > 180) {
          triggerSquashImpulse(scaleX, scaleY, 'x', impact);
          if (bubbleOffsetX) {
            bubbleOffsetX.set(-Math.min(16, impact * 0.015));
            animate(bubbleOffsetX, 0, APPLE_SPRING_BOUNCY);
          }
          if (now - lastImpactTs > 95) {
            lastImpactTs = now;
            onBoundaryImpact?.('x', impact);
          }
        }
      }
    }

    // 上下边界弹性碰撞检测
    if (y <= bounds.minY) {
      y = bounds.minY;
      const impact = Math.abs(vy);
      if (vy < 0) {
        vy = Math.abs(vy) * restitution;
        bounceCount += 1;
        if (impact > 180) {
          triggerSquashImpulse(scaleX, scaleY, 'y', impact);
          if (now - lastImpactTs > 95) {
            lastImpactTs = now;
            onBoundaryImpact?.('y', impact);
          }
        }
      }
    } else if (y >= bounds.maxY) {
      y = bounds.maxY;
      const impact = Math.abs(vy);
      if (vy > 0) {
        vy = -Math.abs(vy) * restitution;
        bounceCount += 1;
        if (impact > 180) {
          triggerSquashImpulse(scaleX, scaleY, 'y', impact);
          if (now - lastImpactTs > 95) {
            lastImpactTs = now;
            onBoundaryImpact?.('y', impact);
          }
        }
      }
    }

    posX.set(x);
    posY.set(y);

    const speed = Math.hypot(vx, vy);
    if (speed < stopSpeed || now - startTs >= maxDurationMs || bounceCount >= 3) {
      finish();
      return;
    }

    rafId = window.requestAnimationFrame(step);
  };

  rafId = window.requestAnimationFrame(step);

  return () => {
    cancelled = true;
    if (rafId !== null) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
  };
}
