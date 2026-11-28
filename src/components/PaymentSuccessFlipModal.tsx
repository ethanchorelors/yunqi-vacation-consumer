import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  CreditCard,
  QrCode,
  RotateCw,
  ShieldCheck,
  Sparkles,
  Ticket,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { THEME_LIBRARY } from '../data/resortData';
import { BookingOrder, PaymentMethod } from '../types/resort';
import { triggerHapticFeedback } from '../utils/haptics';
import {
  APPLE_EASE,
  APPLE_SPRING_GENTLE,
  APPLE_SPRING_SNAPPY,
} from '../utils/motionPrimitives';
import { AnimatedNumber } from './MotionPrimitives';

export interface PaymentSuccessFlipModalProps {
  order: BookingOrder;
  earnedPoints?: number;
  mintedPassCode: string;
  paymentMethod?: PaymentMethod;
  powerSavingMode?: boolean;
  onClose: () => void;
  onOpenQrPass: () => void;
  onGoToItinerary: () => void;
}

export const PaymentSuccessFlipModal: React.FC<PaymentSuccessFlipModalProps> = ({
  order,
  earnedPoints = 0,
  mintedPassCode,
  paymentMethod,
  powerSavingMode = false,
  onClose,
  onOpenQrPass,
  onGoToItinerary,
}) => {
  const [isFlipped, setIsFlipped] = useState(false);
  const [hasMinted, setHasMinted] = useState(false);
  const themeMeta = THEME_LIBRARY[order.theme] ?? THEME_LIBRARY.forest;

  useEffect(() => {
    // 自动在 380ms 触发 3D 翻转动效，平滑推演至已生效凭证态
    const flipTimer = window.setTimeout(() => {
      setIsFlipped(true);
      triggerHapticFeedback('verify', !powerSavingMode);
    }, 420);

    const mintTimer = window.setTimeout(() => {
      setHasMinted(true);
      triggerHapticFeedback('save', !powerSavingMode);
    }, 980);

    return () => {
      window.clearTimeout(flipTimer);
      window.clearTimeout(mintTimer);
    };
  }, [powerSavingMode]);

  const toggleManualFlip = () => {
    triggerHapticFeedback('tap', !powerSavingMode);
    setIsFlipped((v) => !v);
  };

  const paymentLabel =
    paymentMethod === 'wechat'
      ? '微信支付（演示选项）'
      : paymentMethod === 'alipay'
      ? '支付宝（演示选项）'
      : paymentMethod === 'enterprise'
      ? '企业月结授信（演示选项）'
      : '云闪付 / 银行卡（演示选项）';

  return (
    <div
      data-theme={order.theme}
      role="dialog"
      aria-modal="true"
      aria-label="本地演示确认结果与核销码样式预览"
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm overflow-y-auto p-2.5 sm:p-4 flex items-center justify-center min-h-full"
    >
      <motion.div
        initial={powerSavingMode ? { opacity: 0 } : { opacity: 0, scale: 0.94, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={powerSavingMode ? { opacity: 0 } : { opacity: 0, scale: 0.95, y: 12 }}
        transition={powerSavingMode ? { duration: 0.12 } : APPLE_SPRING_SNAPPY}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[min(calc(100vw-16px),375px)] sm:max-w-[400px] bg-[var(--card)] text-[var(--tx)] rounded-2xl sm:rounded-[28px] border border-[var(--line)] shadow-2xl p-3.5 sm:p-5 space-y-2.5 sm:space-y-3.5 my-auto max-h-[92dvh] overflow-y-auto overflow-x-hidden flex flex-col pb-[max(12px,env(safe-area-inset-bottom))]"
      >
        {/* 顶部标题与关闭 */}
        <div className="flex items-center justify-between gap-2 pb-2 sm:pb-2.5 border-b border-[var(--line2)]">
          <div className="min-w-0 space-y-0.5">
            <div className="inline-flex items-center gap-1.5 text-[10px] sm:text-[11px] font-extrabold text-[var(--pri-d)] dark:text-[var(--pri)]">
              <Sparkles className="w-3.5 h-3.5 text-[var(--acc)] shrink-0" />
              <span>演示流程完成 · 未发生真实支付</span>
            </div>
            <h2 className="text-xs sm:text-sm font-extrabold text-[var(--tx)] truncate">
              {order.packageTitle}
            </h2>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={toggleManualFlip}
              aria-label="翻转卡片正反面"
              title="翻转卡片"
              className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-[var(--bg)] border border-[var(--line)] flex items-center justify-center text-[var(--tx2)] hover:text-[var(--tx)] cursor-pointer transition-transform active:scale-90"
            >
              <RotateCw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="关闭"
              className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-[var(--bg)] border border-[var(--line)] flex items-center justify-center text-[var(--tx2)] hover:text-[var(--tx)] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 生命周期微型指示进度 */}
        <div className="flex items-center justify-between text-[9.5px] sm:text-[10px] font-bold px-1 text-[var(--tx3)] tabular-nums">
          <span className="text-[var(--tx2)] flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
            演示待确认
          </span>
          <ArrowRight className="w-3 h-3 text-[var(--line2)]" />
          <span className="text-emerald-700 dark:text-emerald-400 flex items-center gap-1 font-extrabold">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            演示已确认
          </span>
          <ArrowRight className="w-3 h-3 text-[var(--line2)]" />
          <span className="opacity-60 flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700" />
            商家服务待确认
          </span>
        </div>

        {/* 3D 翻转卡片舞台 (Perspective Stage) */}
        <div
          className="relative w-full min-h-[255px] sm:min-h-[290px] select-none"
          style={{ perspective: '1200px' }}
        >
          <motion.div
            animate={
              powerSavingMode
                ? undefined
                : {
                    rotateY: isFlipped ? 180 : 0,
                  }
            }
            transition={
              powerSavingMode
                ? { duration: 0.1 }
                : {
                    type: 'spring',
                    stiffness: 240,
                    damping: 26,
                    mass: 0.85,
                  }
            }
            style={{
              transformStyle: 'preserve-3d',
            }}
            className="w-full h-full relative"
          >
            {/* ====== 正面：待支付锁单旧状态卡 (Front Face: Pending Payment) ====== */}
            <div
              style={{
                backfaceVisibility: 'hidden',
                WebkitBackfaceVisibility: 'hidden',
              }}
              className={`w-full rounded-2xl bg-amber-50/90 dark:bg-amber-950/40 border-2 border-amber-300/80 dark:border-amber-700/60 p-3 sm:p-4 space-y-2.5 sm:space-y-3.5 shadow-md ${
                isFlipped && powerSavingMode ? 'hidden' : 'block'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-amber-200/80 dark:bg-amber-900/60 text-amber-900 dark:text-amber-200 text-[10px] sm:text-[10.5px] font-extrabold">
                  <Clock className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                  <span>演示阶段 · 未发生扣款</span>
                </span>
                <span className="font-mono text-[10px] sm:text-[10.5px] text-amber-800/80 dark:text-amber-300/80 tabular-nums">
                  {order.id}
                </span>
              </div>

              <div className="space-y-1 text-center py-1.5 sm:py-2 bg-amber-100/50 dark:bg-amber-900/30 rounded-xl border border-amber-200/60 dark:border-amber-800/40">
                <div className="text-[10px] sm:text-[10.5px] font-bold text-amber-800 dark:text-amber-300">
                  演示金额（非实付）
                </div>
                <div className="text-xl sm:text-2xl font-extrabold text-amber-900 dark:text-amber-200 tabular-nums">
                  ¥{order.totalPrice.toLocaleString()}
                </div>
                <div className="text-[9.5px] sm:text-[10px] text-amber-700/80 dark:text-amber-300/70">
                  模拟确认状态 · 不会锁定真实房态
                </div>
              </div>

              <div className="rounded-xl bg-white/70 dark:bg-black/20 p-2 sm:p-2.5 border border-amber-200/50 dark:border-amber-800/30 space-y-1 sm:space-y-1.5 text-[10.5px] sm:text-[11px] text-amber-950 dark:text-amber-100 tabular-nums">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] sm:text-[10.5px] text-amber-800 dark:text-amber-300">预订出行</span>
                  <span className="truncate max-w-[170px] text-right">{order.destination} · {order.checkInDate}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[10px] sm:text-[10.5px] text-amber-800 dark:text-amber-300">未生效凭据</span>
                  <span className="font-mono font-bold text-amber-800/90 dark:text-amber-300">
                    {order.qrPassCode?.startsWith('YQ-LOCK-')
                      ? order.qrPassCode
                      : 'YQ-LOCK-••••'}
                  </span>
                </div>
              </div>

              <div className="text-center pt-0.5 sm:pt-1">
                <span className="text-[10px] sm:text-[10.5px] font-bold text-amber-800 dark:text-amber-300 inline-flex items-center gap-1 animate-pulse">
                  <span>正在展示演示确认效果 · 不会生成真实凭证</span>
                </span>
              </div>
            </div>

            {/* ====== 反面：已生效全包电子凭证态 (Back Face: Active Vacation Pass) ====== */}
            <div
              style={{
                backfaceVisibility: 'hidden',
                WebkitBackfaceVisibility: 'hidden',
                transform: 'rotateY(180deg)',
              }}
              className={`w-full rounded-2xl border-2 border-emerald-400/80 dark:border-emerald-500/60 shadow-xl overflow-hidden ${
                !isFlipped && powerSavingMode ? 'hidden' : 'block'
              }`}
            >
              {/* 卡头背景渐变 */}
              <div
                className="p-2.5 sm:p-3.5 text-white space-y-1.5 sm:space-y-2 relative overflow-hidden"
                style={{
                  background:
                    'linear-gradient(135deg, var(--pri-d) 0%, var(--pri) 60%, var(--acc) 100%)',
                }}
              >
                {/* 镜面扫光特效 */}
                {!powerSavingMode && (
                  <motion.div
                    initial={{ x: '-120%', opacity: 0 }}
                    animate={{ x: '140%', opacity: [0, 0.45, 0.45, 0] }}
                    transition={{ duration: 0.9, delay: 0.2, ease: APPLE_EASE }}
                    className="pointer-events-none absolute inset-y-0 w-2/3 -skew-x-12 bg-gradient-to-r from-transparent via-white/40 to-transparent"
                  />
                )}

                <div className="flex items-center justify-between text-xs relative z-10">
                  <motion.span
                    initial={{ scale: 0.8, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={APPLE_SPRING_SNAPPY}
                    className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-emerald-400 text-slate-950 text-[10px] sm:text-[10.5px] font-extrabold shadow-xs"
                  >
                    <ShieldCheck className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                    <span>演示已确认 · 凭证不可实际使用</span>
                  </motion.span>
                  <span className="font-mono text-[10px] sm:text-[10.5px] opacity-90 tabular-nums">
                    {order.id}
                  </span>
                </div>

                <div className="relative z-10 space-y-0.5 pt-0.5 sm:pt-1">
                  <div className="text-[10px] sm:text-[11px] font-bold opacity-90">
                    {order.destination} · {order.checkInDate} · {order.guests}
                  </div>
                  <h3 className="text-xs sm:text-[15px] font-extrabold leading-snug truncate">
                    {order.packageTitle}
                  </h3>
                </div>
              </div>

              {/* 票券齿孔装饰线 */}
              <div className="relative bg-[var(--card)] py-1 sm:py-1.5 flex items-center justify-between border-y border-dashed border-[var(--line)]">
                <span className="w-2.5 sm:w-3 h-5 sm:h-6 rounded-r-full bg-black/65 -ml-1 border-r border-[var(--line)]" />
                <span className="text-[9.5px] sm:text-[10px] font-extrabold text-[var(--tx3)] tracking-wider">
                  演 示 凭 证 样 式 · 不 可 实 际 核 销
                </span>
                <span className="w-2.5 sm:w-3 h-5 sm:h-6 rounded-l-full bg-black/65 -mr-1 border-l border-[var(--line)]" />
              </div>

              {/* 核心新生成的统一通行码与数值变动 */}
              <div className="p-2.5 sm:p-3.5 bg-[var(--card)] space-y-2 sm:space-y-3">
                <div className="rounded-xl bg-[var(--bg)] border border-[var(--line)] p-2 sm:p-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[9.5px] sm:text-[10px] font-bold text-[var(--tx3)]">
                      演示通码样式（不可核销）
                    </div>
                    <motion.div
                      initial={{ scale: 0.85, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={APPLE_SPRING_SNAPPY}
                      className="font-mono text-sm sm:text-base font-extrabold text-[var(--pri-d)] dark:text-[var(--pri)] tracking-wider mt-0.5"
                    >
                      {mintedPassCode}
                    </motion.div>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenQrPass}
                    className="px-2 sm:px-2.5 py-1 sm:py-1.5 rounded-lg bg-[var(--pri-xl)] text-[var(--pri-d)] dark:text-[var(--pri)] border border-[var(--pri)]/30 text-[10.5px] sm:text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer hover:bg-[var(--pri)]/20 transition-colors shrink-0"
                  >
                    <QrCode className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                    <span>查看样式</span>
                  </button>
                </div>

                {/* 数值平滑变动区 */}
                <div className="rounded-xl bg-[var(--bg)] border border-[var(--line)] p-2 sm:p-2.5 space-y-1 sm:space-y-1.5 text-[10.5px] sm:text-[11px] tabular-nums">
                  <div className="flex items-center justify-between text-[var(--tx2)]">
                    <span>演示金额（未扣款 · {paymentLabel}）</span>
                    <span className="font-extrabold text-[var(--tx)]">
                      ¥
                      <AnimatedNumber
                        value={order.totalPrice}
                        powerSavingMode={powerSavingMode}
                      />
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-emerald-700 dark:text-emerald-400 font-bold">
                    <span>模拟积分（非真实入账）</span>
                    <span className="inline-flex items-center gap-1">
                      <Sparkles className="w-3 h-3" />
                      +{hasMinted ? earnedPoints : 0} 积分
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[10px] sm:text-[10.5px] text-[var(--tx3)] pt-1 border-t border-[var(--line2)]">
                    <span>服务节点预览</span>
                    <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                      {order.steps.length} 项样例 · 商家未确认
                    </span>
                  </div>
                </div>

                {/* 子券微型清单 */}
                <div className="space-y-1 sm:space-y-1.5">
                  <div className="text-[10px] sm:text-[10.5px] font-bold text-[var(--tx2)]">
                    服务节点样式预览
                  </div>
                  <div className="max-h-[64px] sm:max-h-[88px] overflow-y-auto no-scrollbar space-y-1">
                    {order.steps.map((st, idx) => (
                      <motion.div
                        key={st.id}
                        initial={{ opacity: 0, x: -6 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: 0.12 * idx, ...APPLE_SPRING_SNAPPY }}
                        className="p-1 sm:p-1.5 rounded-lg bg-[var(--bg)] border border-[var(--line2)] flex items-center justify-between gap-2 text-[10px] sm:text-[10.5px]"
                      >
                        <div className="min-w-0 truncate font-semibold text-[var(--tx)]">
                          {st.title}
                        </div>
                        <span className="inline-flex items-center gap-1 font-mono font-bold text-emerald-700 dark:text-emerald-400 shrink-0 text-[9.5px] sm:text-[10px]">
                          <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                          <span>样例 {st.code || `VRF-${1020 + idx}`}</span>
                        </span>
                      </motion.div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </div>

        <div role="note" className="rounded-xl border border-amber-300/80 bg-amber-50 dark:bg-amber-950/40 px-3 py-2 text-[10.5px] leading-relaxed text-amber-950 dark:text-amber-100">
          仅为本地流程演示：未接入真实支付、实时房态或商家确认；金额、积分与通码均为样例数据，不可用于实际付款、入住或核销。
        </div>

        {/* 底部行动按钮 */}
        <div className="grid grid-cols-2 gap-2 pt-0.5 sm:pt-1">
          <button
            type="button"
            onClick={onOpenQrPass}
            className="min-h-[38px] sm:min-h-[42px] px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl bg-[var(--bg)] border border-[var(--line)] hover:border-[var(--pri)]/45 text-[11px] sm:text-xs font-bold text-[var(--tx)] inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
          >
            <QrCode className="w-3.5 h-3.5 text-[var(--pri-d)] dark:text-[var(--pri)] shrink-0" />
            <span>查看演示码样式</span>
          </button>

          <button
            type="button"
            onClick={onGoToItinerary}
            className="min-h-[38px] sm:min-h-[42px] px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl text-white text-[11px] sm:text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer shadow-xs transition-colors"
            style={{ backgroundColor: 'var(--pri-d)' }}
          >
            <span>进入行程详情</span>
            <ArrowRight className="w-3.5 h-3.5 shrink-0" />
          </button>
        </div>
      </motion.div>
    </div>
  );
};
