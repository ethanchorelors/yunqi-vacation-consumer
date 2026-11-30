import type { Transition } from 'motion/react';

/**
 * 苹果级统一动效语言常量
 * - 所有位移/缩放/展开共享同一套减速曲线与物理弹簧参数
 * - 高频操作更快更克制，所有容器与手势均可被打断衔接
 */
export const APPLE_EASE = [0.22, 1, 0.36, 1] as const;

export const APPLE_SPRING_SNAPPY: Transition = {
  type: 'spring',
  stiffness: 480,
  damping: 34,
  mass: 0.78,
};

export const APPLE_SPRING_SHEET: Transition = {
  type: 'spring',
  stiffness: 390,
  damping: 36,
  mass: 0.85,
};

export const APPLE_SPRING_GENTLE: Transition = {
  type: 'spring',
  stiffness: 310,
  damping: 30,
  mass: 0.9,
};

export const APPLE_SPRING_BOUNCY: Transition = {
  type: 'spring',
  stiffness: 430,
  damping: 17,
  mass: 0.82,
};

export const BUTLER_SQUASH_RECOVER_SPRING: Transition = {
  type: 'spring',
  stiffness: 520,
  damping: 16,
  mass: 0.68,
};

export const APPLE_DURATION = {
  backdrop: 0.16,
  sheetExit: 0.18,
  quick: 0.14,
  collapse: 0.22,
} as const;
