import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Circle } from 'lucide-react';
import {
  AnimatePresence,
  animate,
  motion,
  useDragControls,
  useMotionValue,
  useReducedMotion,
} from 'motion/react';
import {
  APPLE_DURATION,
  APPLE_EASE,
  APPLE_SPRING_SHEET,
  APPLE_SPRING_SNAPPY,
} from '../utils/motionPrimitives';
import { ThemeKey } from '../types/resort';

interface MotionSheetProps {
  children: React.ReactNode;
  onClose: () => void;
  ariaLabel?: string;
  ariaLabelledBy?: string;
  dataTheme?: ThemeKey | string;
  powerSavingMode?: boolean;
  /** 是否在顶部渲染标准拖拽抓手，并支持向下拖拽关闭 */
  showHandle?: boolean;
  /** 面板自定义样式类（背景、圆角、最大宽度与高度等） */
  sheetClassName?: string;
  /** 遮罩容器对齐与内边距类 */
  backdropClassName?: string;
  /** Escape 关闭是否启用（默认 true） */
  closeOnEscape?: boolean;
  /** z-index 类（默认 z-50） */
  zIndexClass?: string;
}

/**
 * 统一底部抽屉 / 居中弹出层容器
 * - 统一遮罩淡入淡出 + 物理弹簧升降
 * - 顶部抓手区域支持跟手下拉拖拽关闭（不冲突内部滚动列表）
 * - 自动绑定 Escape 关闭
 */
export const MotionSheet: React.FC<MotionSheetProps> = ({
  children,
  onClose,
  ariaLabel,
  ariaLabelledBy,
  dataTheme,
  powerSavingMode = false,
  showHandle = true,
  sheetClassName = 'bg-[var(--card)] text-[var(--tx)] w-full max-w-[390px] sm:max-w-[480px] lg:max-w-[640px] max-h-[88vh] rounded-t-3xl overflow-hidden flex flex-col shadow-2xl border-t border-[var(--line)]',
  backdropClassName = 'fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-end justify-center',
  closeOnEscape = true,
  zIndexClass,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const shouldReduceMotion = Boolean(prefersReducedMotion || powerSavingMode);
  const dragControls = useDragControls();

  useEffect(() => {
    if (!closeOnEscape) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [closeOnEscape, onClose]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{
        duration: shouldReduceMotion ? 0.1 : APPLE_DURATION.backdrop,
        ease: APPLE_EASE,
      }}
      onClick={onClose}
      className={
        zIndexClass
          ? backdropClassName.replace(/\bz-\d+\b/, zIndexClass)
          : backdropClassName
      }
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledBy}
    >
      <motion.div
        data-theme={dataTheme}
        initial={
          shouldReduceMotion ? { opacity: 0 } : { y: 44, opacity: 0.72 }
        }
        animate={{ y: 0, opacity: 1 }}
        exit={
          shouldReduceMotion
            ? { opacity: 0, transition: { duration: 0.1 } }
            : {
                y: 36,
                opacity: 0,
                transition: {
                  duration: APPLE_DURATION.sheetExit,
                  ease: APPLE_EASE,
                },
              }
        }
        transition={
          shouldReduceMotion ? { duration: 0.12 } : APPLE_SPRING_SHEET
        }
        drag={shouldReduceMotion ? false : 'y'}
        dragControls={dragControls}
        dragListener={false}
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0.04, bottom: 0.42 }}
        onDragEnd={(_, info) => {
          if (info.offset.y > 72 || info.velocity.y > 380) {
            onClose();
          }
        }}
        onClick={(e) => e.stopPropagation()}
        className={`${sheetClassName} will-change-transform`}
      >
        {showHandle && (
          <div
            onPointerDown={(e) => {
              if (!shouldReduceMotion) {
                dragControls.start(e);
              }
            }}
            aria-hidden="true"
            className="w-full pt-2.5 pb-1 flex justify-center shrink-0 cursor-grab active:cursor-grabbing touch-none select-none"
          >
            <span className="w-10 h-1 rounded-full bg-slate-300/90 dark:bg-slate-600/90" />
          </div>
        )}
        {children}
      </motion.div>
    </motion.div>
  );
};

interface AnimatedNumberProps {
  value: number;
  prefix?: string;
  suffix?: string;
  className?: string;
  powerSavingMode?: boolean;
  /** 自定义整数格式化 */
  format?: (val: number) => string;
}

/**
 * 数值平滑滚动数字（用于价格、优惠券抵扣、退款金额试算、积分）
 * 状态改变时让数值从旧值流畅推演至新值，而非生硬跳变
 */
export const AnimatedNumber: React.FC<AnimatedNumberProps> = ({
  value,
  prefix = '',
  suffix = '',
  className = '',
  powerSavingMode = false,
  format = (n) => Math.round(n).toLocaleString(),
}) => {
  const prefersReducedMotion = useReducedMotion();
  const shouldReduce = Boolean(prefersReducedMotion || powerSavingMode);
  const motionVal = useMotionValue(value);
  const [display, setDisplay] = useState(() => format(value));
  const prevValueRef = useRef(value);

  useEffect(() => {
    if (shouldReduce || prevValueRef.current === value) {
      motionVal.set(value);
      setDisplay(format(value));
      prevValueRef.current = value;
      return;
    }
    prevValueRef.current = value;
    const controls = animate(motionVal, value, {
      duration: 0.28,
      ease: APPLE_EASE,
      onUpdate: (latest) => {
        setDisplay(format(latest));
      },
      onComplete: () => {
        setDisplay(format(value));
      },
    });
    return () => controls.stop();
  }, [value, shouldReduce, motionVal, format]);

  return (
    <span className={`tabular-nums ${className}`}>
      {prefix}
      {display}
      {suffix}
    </span>
  );
};

interface ExpandableCollapseProps {
  open: boolean;
  children: React.ReactNode;
  className?: string;
  powerSavingMode?: boolean;
}

/**
 * 平滑折叠/展开容器（用于表单内联展开、二次确认条、详情抽屉手风琴）
 */
export const ExpandableCollapse: React.FC<ExpandableCollapseProps> = ({
  open,
  children,
  className = '',
  powerSavingMode = false,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const shouldReduce = Boolean(prefersReducedMotion || powerSavingMode);

  return (
    <AnimatePresence initial={false}>
      {open && (
        <motion.div
          initial={shouldReduce ? { opacity: 0 } : { height: 0, opacity: 0 }}
          animate={
            shouldReduce
              ? { opacity: 1 }
              : {
                  height: 'auto',
                  opacity: 1,
                  transition: {
                    height: { duration: APPLE_DURATION.collapse, ease: APPLE_EASE },
                    opacity: { duration: 0.16, delay: 0.03, ease: APPLE_EASE },
                  },
                }
          }
          exit={
            shouldReduce
              ? { opacity: 0, transition: { duration: 0.1 } }
              : {
                  height: 0,
                  opacity: 0,
                  transition: {
                    height: { duration: 0.18, ease: APPLE_EASE },
                    opacity: { duration: 0.12, ease: APPLE_EASE },
                  },
                }
          }
          className={`overflow-hidden ${className}`}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
};

interface SegmentedSlidePillProps {
  layoutId: string;
  className?: string;
}

/**
 * 分段选择条共享滑块高亮胶囊（Apple Segmented Control 手感）
 * 需放在 `relative` 定位的激活态 tab button 内部首层
 */
export const SegmentedSlidePill: React.FC<SegmentedSlidePillProps> = ({
  layoutId,
  className = 'bg-[var(--pri-d)] shadow-2xs',
}) => {
  const prefersReducedMotion = useReducedMotion();
  return (
    <motion.span
      layoutId={layoutId}
      aria-hidden="true"
      transition={
        prefersReducedMotion ? { duration: 0.08 } : APPLE_SPRING_SNAPPY
      }
      className={`absolute inset-0 rounded-[inherit] pointer-events-none ${className}`}
    />
  );
};

interface AnimatedVerifyIconProps {
  verified: boolean;
  sizeClass?: string;
}

/**
 * 核销/完成态对勾图标微弹过渡
 */
export const AnimatedVerifyIcon: React.FC<AnimatedVerifyIconProps> = ({
  verified,
  sizeClass = 'w-5 h-5',
}) => {
  const prefersReducedMotion = useReducedMotion();
  return (
    <AnimatePresence mode="wait" initial={false}>
      {verified ? (
        <motion.span
          key="verified"
          initial={prefersReducedMotion ? false : { scale: 0.6, opacity: 0.4 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={prefersReducedMotion ? undefined : { scale: 0.75, opacity: 0 }}
          transition={APPLE_SPRING_SNAPPY}
          className="inline-flex items-center justify-center"
        >
          <CheckCircle2
            className={`${sizeClass} text-emerald-700 dark:text-emerald-400`}
          />
        </motion.span>
      ) : (
        <motion.span
          key="unverified"
          initial={prefersReducedMotion ? false : { scale: 0.8, opacity: 0.5 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={prefersReducedMotion ? undefined : { scale: 0.75, opacity: 0 }}
          transition={{ duration: 0.12, ease: APPLE_EASE }}
          className="inline-flex items-center justify-center"
        >
          <Circle className={`${sizeClass} text-[var(--tx3)]`} />
        </motion.span>
      )}
    </AnimatePresence>
  );
};

interface MotionSwitchProps {
  checked: boolean;
  onToggle: () => void;
  ariaLabel: string;
  activeTrackClass?: string;
}

/**
 * 统一阻尼物理开关（Apple Switch Thumb）
 */
export const MotionSwitch: React.FC<MotionSwitchProps> = ({
  checked,
  onToggle,
  ariaLabel,
  activeTrackClass = 'bg-[var(--pri-d)]',
}) => {
  const prefersReducedMotion = useReducedMotion();
  return (
    <button
      type="button"
      role="switch"
      aria-label={ariaLabel}
      aria-checked={checked}
      onClick={onToggle}
      className="min-h-[44px] flex items-center cursor-pointer shrink-0"
    >
      <span
        className={`relative flex items-center w-11 h-6 p-0.5 rounded-full transition-colors duration-200 ${
          checked ? activeTrackClass : 'bg-[var(--line)]'
        }`}
      >
        <motion.span
          layout
          transition={
            prefersReducedMotion ? { duration: 0.08 } : APPLE_SPRING_SNAPPY
          }
          style={{
            marginLeft: checked ? 'auto' : 0,
            marginRight: checked ? 0 : 'auto',
          }}
          className="w-5 h-5 rounded-full bg-white shadow-sm block"
        />
      </span>
    </button>
  );
};

interface MotionDialogProps {
  children: React.ReactNode;
  onClose: () => void;
  ariaLabel?: string;
  ariaLabelledBy?: string;
  dataTheme?: ThemeKey | string;
  powerSavingMode?: boolean;
  dialogClassName?: string;
  backdropClassName?: string;
  closeOnEscape?: boolean;
}

/**
 * Apple 风格居中确认弹窗容器（用于删除确认等不可逆操作）
 * - 遮罩温和暗化 + 微模糊
 * - 居中弹窗采用克制的轻缩放入场（0.94 -> 1）与快速收拢退出，无底部拖拽干扰
 */
export const MotionDialog: React.FC<MotionDialogProps> = ({
  children,
  onClose,
  ariaLabel,
  ariaLabelledBy,
  dataTheme,
  powerSavingMode = false,
  dialogClassName = 'bg-[var(--card)] text-[var(--tx)] w-full max-w-[344px] rounded-3xl p-5 shadow-2xl border border-[var(--line)]',
  backdropClassName = 'fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-4',
  closeOnEscape = true,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const shouldReduceMotion = Boolean(prefersReducedMotion || powerSavingMode);

  useEffect(() => {
    if (!closeOnEscape) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [closeOnEscape, onClose]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{
        duration: shouldReduceMotion ? 0.1 : APPLE_DURATION.backdrop,
        ease: APPLE_EASE,
      }}
      onClick={onClose}
      className={backdropClassName}
      role="alertdialog"
      aria-modal="true"
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledBy}
    >
      <motion.div
        data-theme={dataTheme}
        initial={
          shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.94, y: 6 }
        }
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={
          shouldReduceMotion
            ? { opacity: 0, transition: { duration: 0.1 } }
            : {
                opacity: 0,
                scale: 0.95,
                y: 4,
                transition: { duration: 0.14, ease: APPLE_EASE },
              }
        }
        transition={
          shouldReduceMotion ? { duration: 0.12 } : APPLE_SPRING_SNAPPY
        }
        onClick={(e) => e.stopPropagation()}
        className={`${dialogClassName} will-change-transform`}
      >
        {children}
      </motion.div>
    </motion.div>
  );
};

interface UseScrollRevealOptions {
  rootMargin?: string;
  threshold?: number;
  disabled?: boolean;
}

/**
 * 渐进式滚动可见性探测 Hook
 * - 元素进入视口（或已位于视口上方）时一次性触发 revealed = true
 * - 省电模式或系统减弱动态效果时直接放行，避免等待或遮挡核心内容
 */
export function useScrollReveal<T extends HTMLElement = HTMLDivElement>({
  rootMargin = '0px 0px -36px 0px',
  threshold = 0.04,
  disabled = false,
}: UseScrollRevealOptions = {}) {
  const ref = useRef<T | null>(null);
  const prefersReducedMotion = useReducedMotion();
  const shouldBypass = Boolean(disabled || prefersReducedMotion);
  const [isRevealed, setIsRevealed] = useState(
    () => shouldBypass || typeof IntersectionObserver === 'undefined'
  );

  useEffect(() => {
    if (shouldBypass) {
      setIsRevealed(true);
      return;
    }
    if (isRevealed) return;
    const node = ref.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setIsRevealed(true);
      return;
    }

    const rect = node.getBoundingClientRect();
    if (rect.top < window.innerHeight - 20) {
      setIsRevealed(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (
            entry.isIntersecting ||
            entry.boundingClientRect.top < window.innerHeight - 16
          ) {
            setIsRevealed(true);
            observer.disconnect();
            break;
          }
        }
      },
      { rootMargin, threshold }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [shouldBypass, isRevealed, rootMargin, threshold]);

  return { ref, isRevealed: shouldBypass || isRevealed, shouldReduce: shouldBypass };
}

interface StaggerRevealItemProps {
  children: React.ReactNode;
  /** 由外层板块统一传入触发态；省略时卡片自身独立监听进入视口 */
  revealed?: boolean;
  index?: number;
  maxStaggerIndex?: number;
  staggerStep?: number;
  baseDelay?: number;
  yOffset?: number;
  powerSavingMode?: boolean;
  className?: string;
}

/**
 * 渐进式上浮交错卡片包装器
 * - 仅驱动 transform (y / scale) 与 opacity 合成层属性，丝滑且无布局抖动
 * - 支持板块协同交错与瀑布流逐行独立浮现两种模式
 */
export const StaggerRevealItem: React.FC<StaggerRevealItemProps> = ({
  children,
  revealed,
  index = 0,
  maxStaggerIndex = 5,
  staggerStep = 0.055,
  baseDelay = 0.04,
  yOffset = 18,
  powerSavingMode = false,
  className = '',
}) => {
  const prefersReducedMotion = useReducedMotion();
  const shouldReduce = Boolean(powerSavingMode || prefersReducedMotion);
  const selfReveal = useScrollReveal<HTMLDivElement>({
    rootMargin: '0px 0px -24px 0px',
    threshold: 0.02,
    disabled: shouldReduce || revealed !== undefined,
  });

  const isVisible =
    shouldReduce || (revealed !== undefined ? revealed : selfReveal.isRevealed);
  const delay = shouldReduce
    ? 0
    : baseDelay + Math.min(Math.max(0, index), maxStaggerIndex) * staggerStep;

  return (
    <motion.div
      ref={revealed === undefined ? selfReveal.ref : undefined}
      initial={
        shouldReduce ? false : { opacity: 0, y: yOffset, scale: 0.985 }
      }
      animate={
        isVisible
          ? { opacity: 1, y: 0, scale: 1 }
          : shouldReduce
          ? { opacity: 1 }
          : { opacity: 0, y: yOffset, scale: 0.985 }
      }
      transition={
        shouldReduce
          ? { duration: 0.12 }
          : {
              duration: 0.42,
              delay: isVisible ? delay : 0,
              ease: APPLE_EASE,
            }
      }
      className={`will-change-transform ${className}`}
    >
      {children}
    </motion.div>
  );
};

