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
import type { DemoPaymentAttempt } from '../utils/demoPaymentAttempts';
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
  paymentAttempt?: DemoPaymentAttempt;
  onSimulateResultUnknown: (orderId: string, method: PaymentMethod) => void;
  onCheckPaymentStatus: (attempt: DemoPaymentAttempt) => void;
  onEndDemoAttempt: (attempt: DemoPaymentAttempt) => void;
  onContactSupport: (orderId: string) => void;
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
    desc: '演示选项 · 退改以套餐商家条款为准',
    icon: Smartphone,
  },
  {
    id: 'alipay',
    label: '支付宝',
    desc: '演示选项 · 实际可用方式以确认页为准',
    icon: Wallet,
  },
  {
    id: 'unionpay',
    label: '云闪付 / 银行卡',
    desc: '演示选项 · 任何差价需在付款前列明',
    icon: CreditCard,
  },
  {
    id: 'enterprise',
    label: '企业月结授信',
    desc: '演示选项 · 结算方式待商家确认',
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
  paymentAttempt,
  onSimulateResultUnknown,
  onCheckPaymentStatus,
  onEndDemoAttempt,
  onContactSupport,
}) => {
  const [selectedMethod, setSelectedMethod] = useState<PaymentMethod>(
    order.paymentMethod ?? 'wechat'
  );
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [payPhase, setPayPhase] = useState<'idle' | 'verifying' | 'issuing'>('idle');
  const [confirmCancelPending, setConfirmCancelPending] = useState(false);
  const [confirmEndUnknown, setConfirmEndUnknown] = useState(false);
  const expiredNotifiedRef = useRef(false);
  const submitTimersRef = useRef<number[]>([]);
  const isSubmitting = payPhase !== 'idle';

  const expiresAt = order.paymentExpiresAt ?? Date.now() + 15 * 60 * 1000;
  const remainingMs = Math.max(0, expiresAt - nowMs);
  const isPaymentUnknown = paymentAttempt?.status === 'unknown';
  const isExpired = !isPaymentUnknown && remainingMs <= 0;

  useEffect(() => {
    expiredNotifiedRef.current = false;
    setConfirmCancelPending(false);
    setConfirmEndUnknown(false);
    setPayPhase('idle');
    return () => {
      submitTimersRef.current.forEach((t) => window.clearTimeout(t));
      submitTimersRef.current = [];
    };
  }, [order.id]);

  useEffect(() => {
    if (paymentAttempt?.status === 'unknown') return;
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
  }, [expiresAt, order.id, onExpireOrder, paymentAttempt?.status]);

  const totalSecs = Math.floor(remainingMs / 1000);
  const mins = String(Math.floor(totalSecs / 60)).padStart(2, '0');
  const secs = String(totalSecs % 60).padStart(2, '0');

  const snapshot = getFallbackPriceSnapshot(order);
  const earnedPoints =
    order.pointsEarned ??
    Math.max(10, Math.floor(snapshot.finalPayable / POINTS_EARN_DIVISOR));

  const handleConfirm = () => {
    if (isExpired || isSubmitting || paymentAttempt?.status === 'unknown') return;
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

  const copyOrderId = async () => {
    try {
      await navigator.clipboard.writeText(order.id);
      onContactSupport(order.id);
    } catch {
      onContactSupport(order.id);
    }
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
            <span>费用与支付预览 · 余量待商家确认</span>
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

      {/* 演示订单倒计时条（不会锁定真实房态） */}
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
            {isPaymentUnknown
              ? '演练结果未知 · 已暂停自动过期'
              : isExpired
              ? '演示订单已过期，可重新选择套餐'
              : '请在 15 分钟内完成演示确认'}
          </span>
        </span>
        <span className="font-bold tabular-nums font-mono px-2 py-0.5 rounded-lg bg-white/85 dark:bg-black/30">
          {isPaymentUnknown ? '暂停' : isExpired ? '00:00' : `${mins}:${secs}`}
        </span>
      </div>

      {/* 滚动内容 */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* 核心应付总额展示 */}
        <div className="rounded-2xl bg-[var(--bg)] p-4 text-center space-y-1">
          <div className="text-[11px] font-medium text-[var(--tx2)]">
            演示金额（非实付） · {order.id}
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
            <span>演示确认后展示核销码样式 · 积分为模拟值（+{earnedPoints}）</span>
          </div>
        </div>

        {/* 价格快照明细 */}
        <div className="rounded-2xl bg-[var(--bg)] p-4 space-y-3 text-xs">
          <div className="flex items-center justify-between text-xs font-bold text-[var(--tx)]">
            <span>估价明细（按所选日期与人数计算）</span>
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
                  <span>优惠券抵扣（{order.couponTitle || '已选'}）</span>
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

        <div className="rounded-2xl bg-[var(--bg)] p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-[var(--tx)]">套餐权益快照</span>
            <span className="text-[10px] font-semibold text-[var(--tx3)]">{order.steps.length} 项 · 与详情页一致</span>
          </div>
          <ul className="max-h-40 overflow-y-auto space-y-1.5 m-0 p-0 list-none">
            {order.steps.map((step) => (
              <li key={step.id} className="flex items-start justify-between gap-3 text-[11px]">
                <span className="font-semibold text-[var(--tx)]">{step.title}</span>
                <span className="text-[var(--tx2)] text-right shrink-0">{step.merchant}</span>
              </li>
            ))}
          </ul>
          <p className="m-0 text-[10px] leading-relaxed text-[var(--tx3)]">这是从所选套餐生成的本地权益预览；服务内容、余量与最终价格尚未得到商家确认。</p>
        </div>

        <div role="note" className="rounded-2xl border border-amber-200 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-700/40 p-3 text-[11px] leading-relaxed text-amber-950 dark:text-amber-100">
          <div className="flex items-center gap-1.5 font-extrabold"><ShieldCheck className="w-4 h-4 shrink-0" />付款前请核对退改与额外费用</div>
          <p className="mt-1.5 mb-0">本预览未连接实时房态或真实支付，不会占用库存或扣款。价格为日期/人数估算，余量待商家确认；取消与退款依套餐商家条款，节假日、指定房型、升级或额外服务如产生差价，应在正式付款前列明并由你确认。</p>
        </div>

        {paymentAttempt?.status === 'unknown' && (
          <div role="alert" className="rounded-2xl border border-rose-300 bg-rose-50 dark:bg-rose-950/35 dark:border-rose-700/50 p-3.5 space-y-1.5 text-xs text-rose-950 dark:text-rose-100">
            <div className="font-extrabold">演练状态：结果未知 · 已暂停重复确认</div>
            <p className="m-0 leading-relaxed">这是本地恢复演练记录；原型没有向支付网关发送请求，因此没有真实扣款，也不能查询真实交易。若真实支付状态不确定，请勿重复付款，改用支付渠道或商家提供的人工渠道核实。</p>
            <div className="text-[10px] text-rose-800/80 dark:text-rose-200/80">演练记录 {paymentAttempt.id} · 已查看本地记录 {paymentAttempt.checkCount} 次</div>
          </div>
        )}

        {/* 支付方式选择 */}
        <div className="space-y-3">
          <div className="text-sm font-bold text-[var(--tx)]">
            支付方式预览（演示）
          </div>
          <div className="space-y-2">
            {PAYMENT_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const active = selectedMethod === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={isExpired || isPaymentUnknown}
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

        {order.isDemoOrder && paymentAttempt?.status !== 'unknown' && !isExpired && (
          <details className="rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-3 text-xs">
            <summary className="cursor-pointer font-bold text-[var(--tx2)]">异常恢复演练（仅本地，不会支付）</summary>
            <p className="mt-2 mb-2 leading-relaxed text-[var(--tx2)]">可模拟“结果未知”状态，验证刷新后恢复和防重复交互。此按钮只保存演示记录，不会发送支付请求或扣款。</p>
            <button
              type="button"
              onClick={() => onSimulateResultUnknown(order.id, selectedMethod)}
              className="w-full min-h-[38px] rounded-xl bg-rose-100 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200 font-bold cursor-pointer"
            >
              模拟结果未知并暂停确认
            </button>
          </details>
        )}
      </div>

      {/* 底部操作栏 */}
      <div className="px-4 pt-3 pb-[max(16px,env(safe-area-inset-bottom))] shadow-[0_-1px_0_var(--line2)] bg-[var(--card)] space-y-2 shrink-0">
        {paymentAttempt?.status === 'unknown' ? (
          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onCheckPaymentStatus(paymentAttempt)}
                className="min-h-[42px] rounded-full bg-[var(--pri-xl)] text-[var(--pri-d)] dark:text-[var(--pri)] text-[11px] font-extrabold cursor-pointer"
              >
                检查本地记录
              </button>
              <button
                type="button"
                onClick={() => onPayLater(order.id)}
                className="min-h-[42px] rounded-full bg-[var(--bg)] text-[var(--tx)] text-[11px] font-bold cursor-pointer"
              >
                稍后查看订单
              </button>
            </div>
            <button
              type="button"
              onClick={copyOrderId}
              className="w-full min-h-[40px] rounded-full bg-[var(--bg)] text-[var(--tx2)] text-[11px] font-bold cursor-pointer"
            >
              复制订单号并打开本地管家面板
            </button>
            <p className="m-0 text-center text-[10px] leading-relaxed text-[var(--tx3)]">原型未接入真实支付状态查询或人工客服；本地“检查”不会向外部服务发请求。</p>
            {!confirmEndUnknown ? (
              <button
                type="button"
                onClick={() => setConfirmEndUnknown(true)}
                className="w-full min-h-[38px] rounded-full border border-rose-300 text-rose-700 dark:text-rose-200 text-[11px] font-bold cursor-pointer"
              >
                结束本地演练并恢复待支付操作
              </button>
            ) : (
              <div className="rounded-2xl bg-rose-50 dark:bg-rose-950/35 p-3 space-y-2 text-xs" role="alert">
                <p className="m-0 leading-relaxed text-rose-900 dark:text-rose-100">确认仅结束这个本地演练状态。由于本原型从未发送支付请求，此操作记录为“未发起付款”；真实支付场景不可用此方式判定未扣款。</p>
                <div className="grid grid-cols-2 gap-2">
                  <button type="button" onClick={() => setConfirmEndUnknown(false)} className="min-h-[38px] rounded-full bg-[var(--card)] font-bold text-[var(--tx)] cursor-pointer">继续等待</button>
                  <button type="button" onClick={() => onEndDemoAttempt(paymentAttempt)} className="min-h-[38px] rounded-full bg-rose-600 text-white font-bold cursor-pointer">确认结束演练</button>
                </div>
              </div>
            )}
          </div>
        ) : !isExpired ? (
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
                    <span>演示确认完成 · 正在展示核销码样式...</span>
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
                    <span>演示流程校验中...</span>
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
                      运行演示流程（不扣款） · ¥{snapshot.finalPayable.toLocaleString()}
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
                  取消后将结束演示订单；优惠券与积分仅为模拟抵扣，本预览不会占用真实库存。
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
                    确认取消演示订单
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
                  稍后处理（演示倒计时 15 分）
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmCancelPending(true)}
                  className="min-h-[40px] py-2 rounded-full bg-[var(--bg)] text-[11px] font-bold text-[var(--tx2)] hover:text-rose-600 cursor-pointer active:scale-[0.98] transition-all"
                >
                  取消演示订单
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
            返回并恢复演示优惠
          </button>
        )}
      </div>
    </MotionSheet>
  );
};
