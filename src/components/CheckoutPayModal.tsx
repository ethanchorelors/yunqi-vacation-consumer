import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Coins,
  CreditCard,
  Loader2,
  Lock,
  ShieldCheck,
  Smartphone,
  Sparkles,
  TicketPercent,
  UserCheck,
  Wallet,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AnimatedNumber,
  AnimatedVerifyIcon,
  ExpandableCollapse,
  MotionSheet,
} from './MotionPrimitives';
import { APPLE_EASE } from '../utils/motionPrimitives';
import { BookingOrder, PaymentMethod } from '../types/resort';
import {
  getFallbackPriceSnapshot,
  POINTS_EARN_DIVISOR,
} from '../utils/priceEngine';

interface CheckoutPayModalProps {
  order: BookingOrder;
  powerSavingMode?: boolean;
  onConfirmPay: (orderId: string, method: PaymentMethod) => void;
  onPayLater: (orderId: string) => void;
  onExpireOrder: (orderId: string) => void;
  onCancelPendingOrder: (orderId: string) => void;
}

const PAYMENT_OPTIONS: Array<{
  id: PaymentMethod;
  label: string;
  desc: string;
  icon: React.FC<{ className?: string }>;
}> = [
  {
    id: 'wechat',
    label: '微信支付',
    desc: '免密极速出码 · 支持退订原路秒退',
    icon: Smartphone,
  },
  {
    id: 'alipay',
    label: '支付宝',
    desc: '花呗 / 余额宝可用 · 担保交易',
    icon: Wallet,
  },
  {
    id: 'unionpay',
    label: '云闪付 / 银行卡',
    desc: '银联高端卡享额外积分礼遇',
    icon: CreditCard,
  },
  {
    id: 'enterprise',
    label: '企业月结授信',
    desc: '关联企业团建台账 · 支持专票对公',
    icon: ShieldCheck,
  },
];

export const CheckoutPayModal: React.FC<CheckoutPayModalProps> = ({
  order,
  powerSavingMode = false,
  onConfirmPay,
  onPayLater,
  onExpireOrder,
  onCancelPendingOrder,
}) => {
  const [selectedMethod, setSelectedMethod] = useState<PaymentMethod>(
    order.paymentMethod ?? 'wechat'
  );
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [payPhase, setPayPhase] = useState<'idle' | 'verifying' | 'issuing'>('idle');
  const [confirmCancelPending, setConfirmCancelPending] = useState(false);
  const expiredNotifiedRef = useRef(false);
  const submitTimersRef = useRef<number[]>([]);
  const isSubmitting = payPhase !== 'idle';

  const expiresAt = order.paymentExpiresAt ?? Date.now() + 15 * 60 * 1000;
  const remainingMs = Math.max(0, expiresAt - nowMs);
  const isExpired = remainingMs <= 0;

  useEffect(() => {
    expiredNotifiedRef.current = false;
    setConfirmCancelPending(false);
    setPayPhase('idle');
    return () => {
      submitTimersRef.current.forEach((t) => window.clearTimeout(t));
      submitTimersRef.current = [];
    };
  }, [order.id]);

  useEffect(() => {
    if (Date.now() >= expiresAt) {
      setNowMs(Date.now());
      return;
    }
    const timer = window.setInterval(() => {
      const current = Date.now();
      setNowMs(current);
      if (current >= expiresAt) {
        window.clearInterval(timer);
        if (!expiredNotifiedRef.current) {
          expiredNotifiedRef.current = true;
          onExpireOrder(order.id);
        }
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [expiresAt, order.id, onExpireOrder]);

  const totalSecs = Math.floor(remainingMs / 1000);
  const mins = String(Math.floor(totalSecs / 60)).padStart(2, '0');
  const secs = String(totalSecs % 60).padStart(2, '0');

  const snapshot = getFallbackPriceSnapshot(order);
  const earnedPoints =
    order.pointsEarned ??
    Math.max(10, Math.floor(snapshot.finalPayable / POINTS_EARN_DIVISOR));

  const handleConfirm = () => {
    if (isExpired || isSubmitting) return;
    setConfirmCancelPending(false);
    if (powerSavingMode) {
      setPayPhase('issuing');
      const t = window.setTimeout(() => {
        onConfirmPay(order.id, selectedMethod);
      }, 120);
      submitTimersRef.current.push(t);
      return;
    }
    setPayPhase('verifying');
    const t1 = window.setTimeout(() => {
      setPayPhase('issuing');
    }, 220);
    const t2 = window.setTimeout(() => {
      onConfirmPay(order.id, selectedMethod);
    }, 520);
    submitTimersRef.current.push(t1, t2);
  };

  return (
    <MotionSheet
      onClose={() => {
        if (!isSubmitting) onPayLater(order.id);
      }}
      ariaLabel="收银台付款与价格快照确认"
      dataTheme={order.theme}
      powerSavingMode={powerSavingMode}
      backdropClassName="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end justify-center"
      sheetClassName="bg-[var(--card)] text-[var(--tx)] w-full max-w-[390px] sm:max-w-[480px] lg:max-w-[640px] max-h-[92dvh] rounded-t-2xl sm:rounded-t-3xl overflow-hidden flex flex-col shadow-2xl"
    >
      {/* 顶部栏 */}
      <div className="px-4 py-3 flex items-center justify-between gap-3 bg-[var(--pri-xl)]/55 shrink-0">
        <div className="min-w-0">
          <div className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--pri-d)] dark:text-[var(--pri)]">
            <Lock className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
            <span>云栖担保收银台 · 房态价格已锁定</span>
          </div>
          <h2 className="mt-1 text-sm sm:text-base font-bold text-[var(--tx)] truncate">
            {order.packageTitle}
          </h2>
        </div>

        <button
          type="button"
          disabled={isSubmitting}
          onClick={() => onPayLater(order.id)}
          aria-label="稍后支付并收起"
          className="w-9 h-9 rounded-full bg-[var(--card)] flex items-center justify-center text-[var(--tx2)] hover:text-[var(--tx)] cursor-pointer shrink-0 disabled:opacity-50"
        >
          <X className="w-[18px] h-[18px]" strokeWidth={1.65} />
        </button>
      </div>

      {/* 15分钟锁单倒计时条 */}
      <div
        className={`px-4 py-2 flex items-center justify-between gap-2 text-xs shrink-0 ${
          isExpired
            ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300'
            : 'bg-amber-50 dark:bg-amber-950/35 text-amber-900 dark:text-amber-200'
        }`}
      >
        <span className="inline-flex items-center gap-2 font-semibold">
          <Clock className="w-4 h-4 shrink-0" strokeWidth={1.65} />
          <span>
            {isExpired
              ? '支付已超时，锁定库存与优惠券已释放'
              : '请在 15 分钟内完成支付'}
          </span>
        </span>
        <span className="font-bold tabular-nums font-mono px-2 py-0.5 rounded-lg bg-white/85 dark:bg-black/30">
          {isExpired ? '00:00' : `${mins}:${secs}`}
        </span>
      </div>

      {/* 滚动内容 */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* 核心应付总额展示 */}
        <div className="rounded-2xl bg-[var(--bg)] p-4 text-center space-y-1">
          <div className="text-[11px] font-medium text-[var(--tx2)]">
            订单实付金额 · {order.id}
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold text-[var(--acc)] tabular-nums tracking-tight">
            <AnimatedNumber
              value={snapshot.finalPayable}
              prefix="¥"
              powerSavingMode={powerSavingMode}
            />
          </div>
          <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 tabular-nums">
            <Sparkles className="w-3.5 h-3.5 shrink-0" strokeWidth={1.65} />
            <span>支付成功即出统一核销码，并返 +{earnedPoints} 会员积分</span>
          </div>
        </div>

        {/* 价格快照明细 */}
        <div className="rounded-2xl bg-[var(--bg)] p-4 space-y-3 text-xs">
          <div className="flex items-center justify-between text-xs font-bold text-[var(--tx)]">
            <span>下单价格快照（锁定不可变）</span>
            <span className="text-[11px] font-normal text-[var(--tx2)] tabular-nums">
              {order.checkInDate} · {order.guests}
            </span>
          </div>

          <div className="space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-[var(--tx2)]">
                套餐标准基价（×{snapshot.guestMultiplier} 规格）
              </span>
              <span className="font-semibold text-[var(--tx)] tabular-nums">
                ¥{snapshot.subtotalBeforeDateFactor.toLocaleString()}
              </span>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-[var(--tx2)]">
                档期浮动系数（{snapshot.dateFactorLabel} · ×
                {snapshot.dateFactorMultiplier.toFixed(2)}）
              </span>
              <span className="font-semibold text-[var(--tx)] tabular-nums">
                ¥{snapshot.dateAdjustedSubtotal.toLocaleString()}
              </span>
            </div>

            {snapshot.couponDiscount > 0 && (
              <div className="flex items-center justify-between text-[var(--acc)]">
                <span className="inline-flex items-center gap-1 font-semibold">
                  <TicketPercent className="w-4 h-4" strokeWidth={1.65} />
                  <span>优惠券抵扣（{order.couponTitle || '已锁定'}）</span>
                </span>
                <span className="font-bold tabular-nums">
                  -¥{snapshot.couponDiscount.toLocaleString()}
                </span>
              </div>
            )}

            {snapshot.pointsDiscount > 0 && (
              <div className="flex items-center justify-between text-emerald-700 dark:text-emerald-300">
                <span className="inline-flex items-center gap-1 font-semibold">
                  <Coins className="w-4 h-4" strokeWidth={1.65} />
                  <span>
                    积分抵现（{snapshot.pointsUsed.toLocaleString()} 积分）
                  </span>
                </span>
                <span className="font-bold tabular-nums">
                  -¥{snapshot.pointsDiscount.toLocaleString()}
                </span>
              </div>
            )}

            {order.travelers && order.travelers.length > 0 && (
              <div className="mt-2 rounded-xl bg-[var(--card)] px-3 py-2 flex items-center justify-between gap-2 text-[11px]">
                <span className="inline-flex items-center gap-1 text-[var(--tx2)] font-medium shrink-0">
                  <UserCheck className="w-4 h-4 text-[var(--pri)]" strokeWidth={1.65} />
                  <span>实名出行人</span>
                </span>
                <span className="font-semibold text-[var(--tx)] text-right truncate">
                  {order.travelers.map((t) => t.name).join('、')}
                  {order.contactPhone ? ` (${order.contactPhone})` : ''}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* 支付方式选择 */}
        <div className="space-y-3">
          <div className="text-sm font-bold text-[var(--tx)]">
            选择支付方式
          </div>
          <div className="space-y-2">
            {PAYMENT_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const active = selectedMethod === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={isExpired}
                  onClick={() => setSelectedMethod(opt.id)}
                  className={`w-full p-3 rounded-2xl flex items-center justify-between gap-3 text-left transition-colors cursor-pointer disabled:opacity-50 ${
                    active
                      ? 'bg-[var(--pri-xl)] ring-1 ring-[var(--pri)]/45'
                      : 'bg-[var(--bg)] hover:bg-[var(--pri-xl)]/40'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        active
                          ? 'bg-[var(--pri-d)] text-white'
                          : 'bg-[var(--card)] text-[var(--tx2)]'
                      }`}
                    >
                      <Icon className="w-[18px] h-[18px]" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[var(--tx)]">
                        {opt.label}
                      </div>
                      <div className="text-xs text-[var(--tx2)] font-normal truncate mt-0.5">
                        {opt.desc}
                      </div>
                    </div>
                  </div>

                  <CheckCircle2
                    className={`w-[18px] h-[18px] shrink-0 ${
                      active
                        ? 'text-[var(--pri-d)] dark:text-[var(--pri)]'
                        : 'text-[var(--tx3)]/40'
                    }`}
                    strokeWidth={1.75}
                  />
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* 底部操作栏 */}
      <div className="px-4 pt-3 pb-[max(16px,env(safe-area-inset-bottom))] shadow-[0_-1px_0_var(--line2)] bg-[var(--card)] space-y-2 shrink-0">
        {!isExpired ? (
          <>
            <button
              type="button"
              disabled={isSubmitting}
              onClick={handleConfirm}
              className="w-full min-h-[48px] py-3 rounded-full text-sm font-bold text-white shadow-md cursor-pointer flex items-center justify-center gap-2 disabled:opacity-90 active:scale-[0.99] transition-[background-color,transform] duration-200"
              style={{
                backgroundColor:
                  payPhase === 'issuing' ? '#059669' : 'var(--acc)',
              }}
            >
              <AnimatePresence mode="wait" initial={false}>
                {payPhase === 'issuing' ? (
                  <motion.span
                    key="issuing"
                    initial={powerSavingMode ? false : { opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={powerSavingMode ? undefined : { opacity: 0, y: -4 }}
                    transition={{ duration: 0.16, ease: APPLE_EASE }}
                    className="inline-flex items-center gap-2"
                  >
                    <AnimatedVerifyIcon verified sizeClass="w-4 h-4 text-white" />
                    <span>付款已确认 · 正在签发统一通码与子券...</span>
                  </motion.span>
                ) : payPhase === 'verifying' ? (
                  <motion.span
                    key="verifying"
                    initial={powerSavingMode ? false : { opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={powerSavingMode ? undefined : { opacity: 0, y: -4 }}
                    transition={{ duration: 0.14, ease: APPLE_EASE }}
                    className="inline-flex items-center gap-2"
                  >
                    <Loader2
                      className={`w-4 h-4 shrink-0 ${
                        powerSavingMode ? '' : 'animate-spin'
                      }`}
                    />
                    <span>安全付款校验中...</span>
                  </motion.span>
                ) : (
                  <motion.span
                    key="idle"
                    initial={false}
                    animate={{ opacity: 1, y: 0 }}
                    exit={powerSavingMode ? undefined : { opacity: 0, y: -4 }}
                    transition={{ duration: 0.12, ease: APPLE_EASE }}
                    className="inline-flex items-center gap-2"
                  >
                    <ShieldCheck className="w-[18px] h-[18px] shrink-0" strokeWidth={1.65} />
                    <span>
                      立即确认支付 ¥{snapshot.finalPayable.toLocaleString()}
                    </span>
                  </motion.span>
                )}
              </AnimatePresence>
            </button>

            <ExpandableCollapse
              open={confirmCancelPending}
              powerSavingMode={powerSavingMode}
            >
              <div className="rounded-2xl bg-rose-50 dark:bg-rose-950/35 p-3 space-y-2 text-xs">
                <div className="font-semibold text-rose-800 dark:text-rose-200">
                  取消后将释放当前锁定的档期房态，已扣占的优惠券与积分将立即退回账户。
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmCancelPending(false)}
                    className="min-h-[36px] py-2 rounded-full bg-[var(--card)] font-bold text-[var(--tx)] cursor-pointer"
                  >
                    继续支付
                  </button>
                  <button
                    type="button"
                    onClick={() => onCancelPendingOrder(order.id)}
                    className="min-h-[36px] py-2 rounded-full bg-rose-600 text-white font-bold cursor-pointer active:scale-[0.98] transition-transform"
                  >
                    确认取消并释放
                  </button>
                </div>
              </div>
            </ExpandableCollapse>

            {!confirmCancelPending && (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onPayLater(order.id)}
                  className="min-h-[40px] py-2 rounded-full bg-[var(--bg)] text-[11px] font-bold text-[var(--tx)] cursor-pointer active:scale-[0.98] transition-transform"
                >
                  稍后支付（保留 15 分）
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmCancelPending(true)}
                  className="min-h-[40px] py-2 rounded-full bg-[var(--bg)] text-[11px] font-bold text-[var(--tx2)] hover:text-rose-600 cursor-pointer active:scale-[0.98] transition-all"
                >
                  取消待付释放券
                </button>
              </div>
            )}
          </>
        ) : (
          <button
            type="button"
            onClick={() => onCancelPendingOrder(order.id)}
            className="w-full min-h-[44px] py-3 rounded-full bg-[var(--pri-d)] text-white text-xs font-bold cursor-pointer active:scale-[0.98] transition-transform"
          >
            返回并释放已锁定优惠券与积分
          </button>
        )}
      </div>
    </MotionSheet>
  );
};
