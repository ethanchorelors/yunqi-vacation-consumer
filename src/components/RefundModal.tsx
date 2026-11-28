import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Coins,
  FileWarning,
  Lock,
  RefreshCw,
  RotateCcw,
  Scale,
  ShieldAlert,
  ShieldCheck,
  TicketPercent,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { AnimatedNumber, MotionDialog, MotionSheet } from './MotionPrimitives';
import { BookingOrder, RefundProgressStage } from '../types/resort';
import { APPLE_SPRING_SNAPPY } from '../utils/motionPrimitives';
import { calculateOrderRefundQuote } from '../utils/priceEngine';
import { triggerHapticFeedback } from '../utils/haptics';

interface RefundModalProps {
  order: BookingOrder;
  powerSavingMode?: boolean;
  onSubmitRefund: (
    orderId: string,
    payload: {
      reason: string;
      disputedStepIds: string[];
    }
  ) => void;
  onWithdrawRefund: (orderId: string) => void;
  onAdvanceRefund: (orderId: string) => void;
  onClose: () => void;
}

const REFUND_REASONS = [
  '行程计划有变，需退改部分或全部',
  '目的地天气/交通预警调整',
  '商家核销服务或房态未达预期',
  '重复下单或规格选择有误',
];

const STAGE_STEPS: Array<{
  key: RefundProgressStage;
  label: string;
  desc: string;
}> = [
  { key: 'submitted', label: '提交售后单', desc: '已冻结待退子券并生成退款试算快照' },
  { key: 'reviewing', label: '商户与平台复核', desc: '核验未核销子券及争议冻结证据' },
  { key: 'processing', label: '原路打款清算', desc: '支付通道原路退回资金、积分与优惠券' },
  { key: 'credited', label: '退款已到账', desc: '子券标记已退款，交易闭环完结' },
];

const DEMO_STAGE_STEPS: Array<{
  key: RefundProgressStage;
  label: string;
  desc: string;
}> = [
  { key: 'submitted', label: '提交演示申请', desc: '本地记录演示申请与估价快照' },
  { key: 'reviewing', label: '模拟复核阶段', desc: '展示复核进度样式，不会联系商家' },
  { key: 'processing', label: '模拟退款状态', desc: '本地推进状态，不会联系支付通道或退回资金' },
  { key: 'credited', label: '演示流程结束', desc: '仅结束本地演示，没有实际退款到账或交易状态改变' },
];

function getStageIndex(stage: RefundProgressStage): number {
  if (stage === 'disputed') return 1;
  return Math.max(
    0,
    STAGE_STEPS.findIndex((s) => s.key === stage)
  );
}

export const RefundModal: React.FC<RefundModalProps> = ({
  order,
  powerSavingMode = false,
  onSubmitRefund,
  onWithdrawRefund,
  onAdvanceRefund,
  onClose,
}) => {
  const isTrackingMode =
    order.status === 'refunding' ||
    order.status === 'refunded' ||
    Boolean(order.refundRecord);

  const [reason, setReason] = useState<string>(REFUND_REASONS[0]);
  const [disputedStepIds, setDisputedStepIds] = useState<string[]>(() => {
    // 若全部已核销，默认高亮首个节点方便用户发起争议申诉测试
    const allVerified =
      order.steps.length > 0 && order.steps.every((s) => s.verified);
    return allVerified ? [order.steps[0].id] : [];
  });

  const quote = useMemo(
    () => calculateOrderRefundQuote(order, disputedStepIds),
    [order, disputedStepIds]
  );

  const toggleDisputedStep = (stepId: string) => {
    setDisputedStepIds((prev) =>
      prev.includes(stepId) ? prev.filter((id) => id !== stepId) : [...prev, stepId]
    );
  };

  const refundRecord = order.refundRecord;
  const activeStageIndex = refundRecord
    ? getStageIndex(refundRecord.stage)
    : 0;
  const isRefunded = order.status === 'refunded' || refundRecord?.stage === 'credited';
  const stageSteps = order.isDemoOrder ? DEMO_STAGE_STEPS : STAGE_STEPS;
  const canWithdrawRefund = Boolean(
    order.status === 'refunding' &&
      refundRecord &&
      (refundRecord.stage === 'submitted' ||
        refundRecord.stage === 'reviewing' ||
        refundRecord.stage === 'disputed')
  );
  const frozenStepCount = useMemo(() => {
    if (refundRecord) {
      const disputedSet = new Set(refundRecord.disputedStepIds);
      return order.steps.filter((s) => !s.verified || disputedSet.has(s.id)).length;
    }
    const disputedSet = new Set(disputedStepIds);
    return order.steps.filter((s) => !s.verified || disputedSet.has(s.id)).length;
  }, [order.steps, refundRecord, disputedStepIds]);

  const [confirmSubmitOpen, setConfirmSubmitOpen] = useState(false);
  const [confirmWithdrawOpen, setConfirmWithdrawOpen] = useState(false);

  useEffect(() => {
    if (isTrackingMode) {
      setConfirmSubmitOpen(false);
    } else {
      setConfirmWithdrawOpen(false);
    }
  }, [isTrackingMode]);

  useEffect(() => {
    if (!canWithdrawRefund) {
      setConfirmWithdrawOpen(false);
    }
  }, [canWithdrawRefund]);

  return (
    <>
    <MotionSheet
      onClose={() => {
        if (confirmSubmitOpen || confirmWithdrawOpen) return;
        onClose();
      }}
      closeOnEscape={!confirmSubmitOpen && !confirmWithdrawOpen}
      ariaLabel={order.isDemoOrder ? '本地售后流程演示' : '售后退款试算与争议仲裁'}
      dataTheme={order.theme}
      powerSavingMode={powerSavingMode}
      backdropClassName="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end justify-center"
      sheetClassName="bg-[var(--card)] text-[var(--tx)] w-full max-w-[390px] sm:max-w-[480px] lg:max-w-[640px] max-h-[90vh] rounded-t-3xl overflow-hidden flex flex-col shadow-2xl border-t border-[var(--line)]"
    >
        <div className="px-4 pt-3 pb-3 border-b border-[var(--line2)] flex items-center justify-between gap-2 bg-[var(--bg)] shrink-0">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-[var(--pri-d)] dark:text-[var(--pri)]">
              <Scale className="w-3.5 h-3.5 text-[var(--acc)] shrink-0" />
              <span>
                {order.isDemoOrder
                  ? isTrackingMode
                    ? isRefunded
                      ? '演示售后流程完成 · 未发生实际退款'
                      : '本地售后进度演示'
                    : '售后流程演示试算'
                  : isTrackingMode
                  ? isRefunded
                    ? '退款闭环完成 · 资金与权益已退回'
                    : '售后进度追踪与争议仲裁'
                  : '逐项退款试算与仲裁申报'}
              </span>
            </div>
            <h2 className="mt-0.5 text-sm font-extrabold text-[var(--tx)] truncate">
              {order.packageTitle} · {order.id}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="关闭售后窗口"
            className="w-9 h-9 rounded-full bg-[var(--card)] border border-[var(--line)] flex items-center justify-center text-[var(--tx2)] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {order.isDemoOrder && (
            <div role="note" className="rounded-xl border border-amber-300/80 bg-amber-50 dark:bg-amber-950/40 p-3 text-[10.5px] leading-relaxed text-amber-950 dark:text-amber-100">
              本地售后流程演示：金额、审核进度、撤回与结束状态均为模拟数据，不会联系商家、支付机构或发起真实退款。
            </div>
          )}
          <AnimatePresence mode="wait">
          {isTrackingMode && refundRecord ? (
            <motion.div
              key="refund-tracking-view"
              initial={powerSavingMode ? false : { opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={powerSavingMode ? { opacity: 0, scale: 0.95, y: -8 } : { opacity: 0, scale: 0.92, transition: { duration: 0.18 } }}
              transition={powerSavingMode ? { duration: 0.12 } : APPLE_SPRING_SNAPPY}
              className="space-y-4"
            >
              {/* 退款单概要卡 */}
              <div className="rounded-2xl bg-[var(--bg)] border border-[var(--line)] p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-[var(--tx3)] tabular-nums">
                    售后单号 {refundRecord.refundId}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                      isRefunded
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
                        : refundRecord.stage === 'disputed'
                        ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/50 dark:text-rose-300'
                        : 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
                    }`}
                  >
                    {isRefunded
                      ? order.isDemoOrder
                        ? '演示已结束（未退款）'
                        : '已退款到账'
                      : refundRecord.stage === 'disputed'
                      ? order.isDemoOrder ? '模拟仲裁阶段' : '平台争议仲裁中'
                      : refundRecord.stage === 'processing'
                      ? order.isDemoOrder ? '演示状态推进中' : '打款清算中'
                      : order.isDemoOrder ? '模拟复核中' : '商户复核中'}
                  </span>
                </div>

                <div className="flex items-baseline justify-between gap-2">
                  <div>
                    <div className="text-[10.5px] text-[var(--tx3)]">
                      {order.isDemoOrder
                        ? isRefunded ? '模拟退款金额' : '模拟退款试算'
                        : isRefunded ? '已退还总额' : '预计退还总额'}
                    </div>
                    <div className="text-2xl font-extrabold text-[var(--acc)] tabular-nums">
                      ¥{refundRecord.estimatedRefundAmount.toLocaleString()}
                    </div>
                  </div>
                  <div className="text-right text-[11px] text-[var(--tx2)] tabular-nums">
                    <div>{order.isDemoOrder ? '订单估价' : '原实付'} ¥{refundRecord.totalPaid.toLocaleString()}</div>
                    {refundRecord.verifiedDeduction > 0 && (
                      <div>
                        扣已核销 ¥{refundRecord.verifiedDeduction.toLocaleString()}
                      </div>
                    )}
                  </div>
                </div>

                {(refundRecord.returnedCouponTitle ||
                  refundRecord.returnedPoints > 0 ||
                  refundRecord.disputedStepTitles.length > 0) && (
                  <div className="pt-2 border-t border-[var(--line2)] space-y-1 text-[10.5px]">
                    {refundRecord.returnedCouponTitle && (
                      <div className="flex items-center gap-1.5 text-[var(--pri-d)] dark:text-[var(--pri)] font-bold">
                        <TicketPercent className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          优惠券「{refundRecord.returnedCouponTitle}」
                          {order.isDemoOrder
                            ? '仅预览返还，不更新卡包'
                            : isRefunded ? '已退回卡包' : '将在退款完成时返还'}
                        </span>
                      </div>
                    )}
                    {refundRecord.returnedPoints > 0 && (
                      <div className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-300 font-bold">
                        <Coins className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {refundRecord.returnedPoints} 抵扣积分
                          {order.isDemoOrder
                            ? '仅为返还预览，不修改积分余额'
                            : isRefunded ? '已返还账户' : '随退款同步返还'}
                        </span>
                      </div>
                    )}
                    {refundRecord.disputedStepTitles.length > 0 && (
                      <div className="flex items-start gap-1.5 text-rose-700 dark:text-rose-300 font-bold">
                        <ShieldAlert className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                        <span>
                          {order.isDemoOrder ? '演示争议节点：' : '仲裁冻结子券：'}
                          {refundRecord.disputedStepTitles.join('、')}
                          {order.isDemoOrder
                            ? '（仅本地标记）'
                            : `（涉及金额 ¥${refundRecord.disputedAmount.toLocaleString()}）`}
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* 四段退款进度时间线 */}
              <div className="rounded-2xl bg-[var(--bg)] border border-[var(--line)] p-3.5 space-y-3">
                <div className="text-xs font-extrabold text-[var(--tx)]">
                  {order.isDemoOrder ? '本地售后演示进度' : '四段式售后进度追踪'}
                </div>
                <div className="space-y-3">
                  {stageSteps.map((st, idx) => {
                    const done = idx <= activeStageIndex;
                    const isCurrent = idx === activeStageIndex && !isRefunded;
                    return (
                      <div key={st.key} className="flex items-start gap-2.5">
                        <div className="flex flex-col items-center pt-0.5">
                          <div
                            className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-extrabold ${
                              done
                                ? isCurrent && refundRecord.stage === 'disputed'
                                  ? 'bg-rose-600 text-white'
                                  : 'bg-[var(--pri-d)] text-white'
                                : 'bg-[var(--card)] border border-[var(--line)] text-[var(--tx3)]'
                            }`}
                          >
                            {done ? '✓' : idx + 1}
                          </div>
                          {idx < stageSteps.length - 1 && (
                            <div
                              className={`w-0.5 h-6 mt-1 ${
                                idx < activeStageIndex
                                  ? 'bg-[var(--pri)]'
                                  : 'bg-[var(--line)]'
                              }`}
                            />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`text-xs font-extrabold ${
                                done ? 'text-[var(--tx)]' : 'text-[var(--tx3)]'
                              }`}
                            >
                              {st.label}
                              {isCurrent && refundRecord.stage === 'disputed'
                                ? '（平台仲裁介入）'
                                : ''}
                            </span>
                            {idx === 0 && (
                              <span className="text-[10px] text-[var(--tx3)] tabular-nums">
                                {refundRecord.submittedAt.slice(0, 10)}
                              </span>
                            )}
                            {idx === 3 && refundRecord.creditedAt && (
                              <span className="text-[10px] text-emerald-700 dark:text-emerald-300 font-bold tabular-nums">
                                {refundRecord.creditedAt.slice(0, 10)}
                              </span>
                            )}
                          </div>
                          <p className="text-[10.5px] text-[var(--tx2)] mt-0.5 leading-snug">
                            {st.desc}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-2xl bg-[var(--pri-xl)]/55 border border-[var(--pri)]/20 p-3 text-[11px] text-[var(--tx2)]">
                退款原因：<span className="font-bold text-[var(--tx)]">{refundRecord.reason}</span>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="refund-quote-view"
              initial={powerSavingMode ? false : { opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={powerSavingMode ? { opacity: 0 } : { opacity: 0, scale: 0.92 }}
              transition={powerSavingMode ? { duration: 0.12 } : APPLE_SPRING_SNAPPY}
              className="space-y-4"
            >
              {/* 试算总览卡 */}
              <div className="rounded-2xl bg-[var(--bg)] border border-[var(--line)] p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-[var(--tx)]">
                    {order.isDemoOrder ? '基于估价快照的逐项售后演示' : '基于支付快照的逐项退款试算'}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-[var(--pri-xl)] text-[var(--pri-d)] dark:text-[var(--pri)] text-[10px] font-extrabold">
                    {order.isDemoOrder
                      ? quote.mode === 'full'
                        ? '模拟全额退回'
                        : quote.mode === 'disputed'
                        ? '模拟争议流程'
                        : '模拟按比例退回'
                      : quote.mode === 'full'
                      ? '全额可退'
                      : quote.mode === 'disputed'
                      ? '含争议仲裁项'
                      : '部分核销按比退'}
                  </span>
                </div>

                <div className="space-y-1.5 text-[11px] pt-1 border-t border-[var(--line2)] tabular-nums">
                  <div className="flex items-center justify-between">
                    <span className="text-[var(--tx2)]">{order.isDemoOrder ? '订单演示金额' : '订单原实付金额'}</span>
                    <span className="font-bold">¥{quote.totalPaid.toLocaleString()}</span>
                  </div>

                  {quote.verifiedDeduction > 0 && (
                    <div className="flex items-center justify-between text-[var(--tx2)]">
                      <span>
                        已核销无争议项目扣除（
                        {quote.verifiedStepsCount - quote.disputedCount} 项）
                      </span>
                      <span className="font-bold text-rose-600 dark:text-rose-400">
                        -¥{quote.verifiedDeduction.toLocaleString()}
                      </span>
                    </div>
                  )}

                  {quote.serviceFee > 0 && (
                    <div className="flex items-center justify-between text-[var(--tx2)]">
                      <span>部分使用履约协调费（3%）</span>
                      <span className="font-bold text-rose-600 dark:text-rose-400">
                        -¥{quote.serviceFee.toLocaleString()}
                      </span>
                    </div>
                  )}

                  {quote.disputedAmount > 0 && (
                    <div className="flex items-center justify-between text-rose-700 dark:text-rose-300 font-bold">
                      <span>争议核销待仲裁冻结退还（{quote.disputedCount} 项）</span>
                      <span>+¥{quote.disputedAmount.toLocaleString()}</span>
                    </div>
                  )}

                  <div className="flex items-center justify-between pt-1.5 border-t border-[var(--line2)]">
                    <span className="text-xs font-extrabold text-[var(--tx)]">
                      {order.isDemoOrder ? '模拟预计退回金额' : '预计退回金额'}
                    </span>
                    <span className="text-lg font-extrabold text-[var(--acc)]">
                      <AnimatedNumber
                        value={quote.estimatedRefundAmount}
                        prefix="¥"
                        powerSavingMode={powerSavingMode}
                      />
                    </span>
                  </div>
                </div>

                {(quote.couponReturnable || quote.returnedPoints > 0) && (
                  <div className="pt-1.5 border-t border-[var(--line2)] flex flex-wrap gap-2 text-[10.5px] font-bold">
                    {quote.couponReturnable && order.couponTitle && (
                      <span className="inline-flex items-center gap-1 text-[var(--pri-d)] dark:text-[var(--pri)]">
                        <TicketPercent className="w-3.5 h-3.5" />
                        <span>全未核销退还券：{order.couponTitle}</span>
                      </span>
                    )}
                    {quote.returnedPoints > 0 && (
                      <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300">
                        <Coins className="w-3.5 h-3.5" />
                        <span>退还 {quote.returnedPoints} 积分</span>
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* 子券逐项核算与争议冻结勾选 */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-[var(--tx)]">
                    服务子券逐项状态（可勾选已核销项发起仲裁）
                  </span>
                </div>
                <div className="rounded-2xl border border-[var(--line)] divide-y divide-[var(--line2)] overflow-hidden bg-[var(--bg)]">
                  {quote.stepBreakdown.map((item) => (
                    <div
                      key={item.stepId}
                      className="px-3 py-2.5 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          {!item.verified ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          ) : item.disputed ? (
                            <ShieldAlert className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                          ) : (
                            <FileWarning className="w-3.5 h-3.5 text-[var(--tx3)] shrink-0" />
                          )}
                          <span className="text-xs font-bold text-[var(--tx)] truncate">
                            {item.title}
                          </span>
                        </div>
                        <div className="mt-0.5 flex items-center gap-2 text-[10.5px] text-[var(--tx3)] tabular-nums">
                          <span>{item.merchant}</span>
                          <span>·</span>
                          <span>折算价值 ¥{item.unitValue}</span>
                          <span>·</span>
                          <span
                            className={
                              !item.verified
                                ? 'text-emerald-700 dark:text-emerald-400 font-bold'
                                : item.disputed
                                ? 'text-rose-600 dark:text-rose-400 font-bold'
                                : ''
                            }
                          >
                            {item.tag}
                          </span>
                        </div>
                      </div>

                      {item.verified ? (
                        <button
                          type="button"
                          onClick={() => toggleDisputedStep(item.stepId)}
                          className={`px-2.5 py-1 rounded-xl text-[10.5px] font-bold border cursor-pointer shrink-0 transition-colors ${
                            item.disputed
                              ? 'bg-rose-600 text-white border-rose-600'
                              : 'bg-[var(--card)] text-[var(--tx2)] border-[var(--line)] hover:border-rose-400'
                          }`}
                        >
                          {item.disputed ? '已标申诉冻结' : '我有异议/仲裁'}
                        </button>
                      ) : (
                        <span className="text-xs font-extrabold text-emerald-700 dark:text-emerald-300 tabular-nums shrink-0">
                          +¥{item.refundableValue}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* 退款原因选择 */}
              <div className="space-y-2">
                <div className="text-xs font-extrabold text-[var(--tx)]">
                  {order.isDemoOrder ? '选择演示原因' : '选择退款/申诉原因'}
                </div>
                <div className="grid grid-cols-1 gap-1.5">
                  {REFUND_REASONS.map((item) => {
                    const selected = reason === item;
                    return (
                      <button
                        key={item}
                        type="button"
                        onClick={() => setReason(item)}
                        className={`px-3 py-2 rounded-xl border text-left text-xs font-semibold cursor-pointer transition-colors ${
                          selected
                            ? 'bg-[var(--pri-xl)] border-[var(--pri)] text-[var(--pri-d)] dark:text-[var(--pri)] font-bold'
                            : 'bg-[var(--bg)] border-[var(--line)] text-[var(--tx2)]'
                        }`}
                      >
                        {item}
                      </button>
                    );
                  })}
                </div>
              </div>
            </motion.div>
          )}
          </AnimatePresence>
        </div>

        {/* 底部动作 */}
        <div className="px-4 py-3 border-t border-[var(--line)] bg-[var(--card)] shrink-0 space-y-2">
          {isTrackingMode && refundRecord ? (
              isRefunded ? (
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full min-h-[44px] py-2.5 rounded-full bg-[var(--pri-d)] text-white text-xs font-extrabold cursor-pointer"
                >
                  {order.isDemoOrder ? '演示流程结束 · 关闭详情' : '已完成退款 · 关闭详情'}
                </button>
              ) : canWithdrawRefund ? (
                <div className="space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmWithdrawOpen(true)}
                      className="min-h-[44px] py-2.5 rounded-full bg-[var(--bg)] border border-[var(--line)] text-xs font-bold text-[var(--tx)] cursor-pointer inline-flex items-center justify-center gap-1"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>{order.isDemoOrder ? '撤回演示申请' : '撤回申请继续出行'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onAdvanceRefund(order.id)}
                      className="min-h-[44px] py-2.5 rounded-full text-xs font-extrabold text-white cursor-pointer inline-flex items-center justify-center gap-1"
                      style={{ backgroundColor: 'var(--pri-d)' }}
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>{order.isDemoOrder ? '推进演示进度' : '推进审核进度'}</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="flex items-center justify-center gap-1.5 text-[11px] font-bold text-amber-800 dark:text-amber-300">
                    <Lock className="w-3.5 h-3.5 shrink-0" />
                    <span>{order.isDemoOrder ? '演示状态已进入末步；不会发起实际打款。' : '已进入原路打款清算阶段，当前退款申请已锁定不可撤回'}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onAdvanceRefund(order.id)}
                    className="w-full min-h-[44px] py-2.5 rounded-full text-xs font-extrabold text-white cursor-pointer inline-flex items-center justify-center gap-1.5"
                    style={{ backgroundColor: 'var(--pri-d)' }}
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>{order.isDemoOrder ? '完成演示流程' : '确认到账完成闭环'}</span>
                  </button>
                </div>
              )
            ) : quote.estimatedRefundAmount <= 0 && quote.disputedCount === 0 ? (
              <div className="space-y-2">
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-800 dark:text-amber-300 justify-center">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>全部子券均已核销，如需退款请在上方勾选有异议的节点发起仲裁</span>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full min-h-[42px] py-2 rounded-full bg-[var(--bg)] border border-[var(--line)] text-xs font-bold text-[var(--tx)] cursor-pointer"
                >
                  返回行程卡片
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmSubmitOpen(true)}
                className="w-full min-h-[46px] py-3 rounded-full text-xs font-extrabold text-white shadow-md cursor-pointer inline-flex items-center justify-center gap-1.5"
                style={{
                  backgroundColor:
                    quote.disputedCount > 0 ? '#be123c' : 'var(--acc)',
                }}
              >
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>
                  {quote.disputedCount > 0
                    ? order.isDemoOrder
                      ? `提交仲裁流程演示（模拟 ¥${quote.estimatedRefundAmount.toLocaleString()}）`
                      : `提交争议仲裁与退款申请（预退 ¥${quote.estimatedRefundAmount.toLocaleString()}）`
                    : order.isDemoOrder
                    ? `提交售后流程演示（模拟 ¥${quote.estimatedRefundAmount.toLocaleString()}）`
                    : `提交退款申请（预计退 ¥${quote.estimatedRefundAmount.toLocaleString()}）`}
                </span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </MotionSheet>

        {/* 提交退款二次确认弹窗 */}
        <AnimatePresence>
          {confirmSubmitOpen && !isTrackingMode && (
            <MotionDialog
              key={`refund-submit-confirm-${order.id}`}
              onClose={() => setConfirmSubmitOpen(false)}
              dataTheme={order.theme}
              ariaLabel={order.isDemoOrder ? '确认提交本地售后演示' : '确认提交退款申请'}
              powerSavingMode={powerSavingMode}
              backdropClassName="fixed inset-0 z-[60] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
              dialogClassName="bg-[var(--card)]/95 backdrop-blur-xl text-[var(--tx)] w-full max-w-[344px] rounded-[26px] p-5 space-y-4 shadow-[0_24px_60px_-14px_rgba(0,0,0,0.45)] border border-[var(--line)]"
            >
              <div className="flex flex-col items-center text-center space-y-2.5 pt-0.5">
                <motion.span
                  initial={powerSavingMode ? false : { scale: 0.72, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={
                    powerSavingMode
                      ? { duration: 0.1 }
                      : { ...APPLE_SPRING_SNAPPY, delay: 0.04 }
                  }
                  className={`w-12 h-12 rounded-2xl border flex items-center justify-center shadow-xs ${
                    quote.disputedCount > 0
                      ? 'bg-rose-50 dark:bg-rose-950/55 border-rose-200/90 dark:border-rose-800/60 text-rose-600 dark:text-rose-300'
                      : 'bg-amber-50 dark:bg-amber-950/55 border-amber-200/90 dark:border-amber-800/60 text-amber-600 dark:text-amber-300'
                  }`}
                >
                  {quote.disputedCount > 0 ? (
                    <ShieldAlert className="w-5 h-5" />
                  ) : (
                    <AlertTriangle className="w-5 h-5" />
                  )}
                </motion.span>
                <div className="space-y-1">
                  <h2 className="text-[15px] font-extrabold text-[var(--tx)] tracking-tight">
                    {order.isDemoOrder
                      ? quote.disputedCount > 0 ? '确认提交仲裁流程演示？' : '确认提交售后流程演示？'
                      : quote.disputedCount > 0
                      ? '确认提交争议仲裁与退款？'
                      : '确认提交售后退款申请？'}
                  </h2>
                  <p className="text-[11.5px] text-[var(--tx2)] leading-relaxed">
                    {order.isDemoOrder
                      ? `这只会在本地演示 ${frozenStepCount} 项服务状态，不会联系商家、冻结真实凭证或发起退款。`
                      : `提交后将冻结 ${frozenStepCount} 项待退或争议子券并暂停核销；复核与仲裁阶段仍可撤回恢复出行，进入原路打款清算后不可取消。`}
                  </p>
                </div>
              </div>

              <div className="rounded-2xl bg-[var(--bg)] border border-[var(--line2)] p-3 space-y-1.5 text-[11px] tabular-nums">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[var(--tx2)]">{order.isDemoOrder ? '模拟退款金额' : '预计退还金额'}</span>
                  <span className="text-sm font-extrabold text-[var(--acc)]">
                    ¥{quote.estimatedRefundAmount.toLocaleString()}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[var(--tx2)]">{order.isDemoOrder ? '模拟服务状态' : '冻结服务子券'}</span>
                  <span className="font-bold text-[var(--tx)]">
                    {frozenStepCount} 项
                    {quote.disputedCount > 0
                      ? `（含 ${quote.disputedCount} 项争议）`
                      : ''}
                  </span>
                </div>
                {quote.serviceFee > 0 && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[var(--tx2)]">扣减履约协调费</span>
                    <span className="font-bold text-rose-600 dark:text-rose-400">
                      -¥{quote.serviceFee.toLocaleString()}
                    </span>
                  </div>
                )}
                {(quote.couponReturnable || quote.returnedPoints > 0) && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[var(--tx2)]">{order.isDemoOrder ? '模拟返还权益' : '同步返还权益'}</span>
                    <span className="font-bold text-[var(--pri-d)] dark:text-[var(--pri)] truncate max-w-[180px]">
                      {[
                        quote.couponReturnable && order.couponTitle
                          ? order.couponTitle
                          : null,
                        quote.returnedPoints > 0
                          ? `${quote.returnedPoints}积分`
                          : null,
                      ]
                        .filter(Boolean)
                        .join(' + ')}
                    </span>
                  </div>
                )}
                <div className="pt-1.5 border-t border-[var(--line2)] text-[10.5px] text-[var(--tx3)] leading-snug">
                  原因：{reason}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <motion.button
                  type="button"
                  whileTap={powerSavingMode ? undefined : { scale: 0.97 }}
                  onClick={() => setConfirmSubmitOpen(false)}
                  className="min-h-[44px] py-2.5 rounded-full bg-[var(--bg)] border border-[var(--line)] text-xs font-bold text-[var(--tx)] cursor-pointer transition-colors hover:bg-[var(--line2)]/40"
                >
                  再核对一下
                </motion.button>
                <motion.button
                  type="button"
                  whileTap={powerSavingMode ? undefined : { scale: 0.97 }}
                  onClick={() => {
                    triggerHapticFeedback('verify', !powerSavingMode);
                    setConfirmSubmitOpen(false);
                    onSubmitRefund(order.id, {
                      reason,
                      disputedStepIds,
                    });
                  }}
                  className="min-h-[44px] py-2.5 rounded-full text-white text-xs font-extrabold cursor-pointer shadow-sm transition-colors inline-flex items-center justify-center gap-1"
                  style={{
                    backgroundColor:
                      quote.disputedCount > 0 ? '#be123c' : 'var(--acc)',
                  }}
                >
                  <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                  <span>{order.isDemoOrder ? '确认开始演示' : '确认提交申请'}</span>
                </motion.button>
              </div>
            </MotionDialog>
          )}
        </AnimatePresence>

        {/* 撤回退款恢复出行二次确认弹窗 */}
        <AnimatePresence>
          {confirmWithdrawOpen && canWithdrawRefund && (
            <MotionDialog
              key={`refund-withdraw-confirm-${order.id}`}
              onClose={() => setConfirmWithdrawOpen(false)}
              dataTheme={order.theme}
              ariaLabel={order.isDemoOrder ? '确认撤回本地售后演示' : '确认撤回退款申请'}
              powerSavingMode={powerSavingMode}
              backdropClassName="fixed inset-0 z-[60] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
              dialogClassName="bg-[var(--card)]/95 backdrop-blur-xl text-[var(--tx)] w-full max-w-[344px] rounded-[26px] p-5 space-y-4 shadow-[0_24px_60px_-14px_rgba(0,0,0,0.45)] border border-[var(--line)]"
            >
              <div className="flex flex-col items-center text-center space-y-2.5 pt-0.5">
                <motion.span
                  initial={powerSavingMode ? false : { scale: 0.72, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={
                    powerSavingMode
                      ? { duration: 0.1 }
                      : { ...APPLE_SPRING_SNAPPY, delay: 0.04 }
                  }
                  className="w-12 h-12 rounded-2xl bg-[var(--pri-xl)] border border-[var(--pri)]/30 flex items-center justify-center text-[var(--pri-d)] dark:text-[var(--pri)] shadow-xs"
                >
                  <RotateCcw className="w-5 h-5" />
                </motion.span>
                <div className="space-y-1">
                  <h2 className="text-[15px] font-extrabold text-[var(--tx)] tracking-tight">
                    {order.isDemoOrder ? '确认撤回本地演示申请？' : '确认撤回退款并继续出行？'}
                  </h2>
                  <p className="text-[11.5px] text-[var(--tx2)] leading-relaxed">
                    {order.isDemoOrder
                      ? `这只会在本地撤回演示申请 ${refundRecord?.refundId}；不会恢复或变更真实服务、凭证或支付状态。`
                      : `撤回后将取消售后单 ${refundRecord?.refundId}，立即解冻 ${frozenStepCount} 项服务子券并恢复「${order.packageTitle}」正常核销权益。`}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <motion.button
                  type="button"
                  whileTap={powerSavingMode ? undefined : { scale: 0.97 }}
                  onClick={() => setConfirmWithdrawOpen(false)}
                  className="min-h-[44px] py-2.5 rounded-full bg-[var(--bg)] border border-[var(--line)] text-xs font-bold text-[var(--tx)] cursor-pointer transition-colors hover:bg-[var(--line2)]/40"
                >
                  {order.isDemoOrder ? '返回进度' : '暂不撤回'}
                </motion.button>
                <motion.button
                  type="button"
                  whileTap={powerSavingMode ? undefined : { scale: 0.97 }}
                  onClick={() => {
                    triggerHapticFeedback('verify', !powerSavingMode);
                    setConfirmWithdrawOpen(false);
                    onWithdrawRefund(order.id);
                  }}
                  className="min-h-[44px] py-2.5 rounded-full text-white text-xs font-extrabold cursor-pointer shadow-sm transition-colors inline-flex items-center justify-center gap-1"
                  style={{ backgroundColor: 'var(--pri-d)' }}
                >
                  <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                  <span>{order.isDemoOrder ? '确认撤回演示' : '确认撤回恢复'}</span>
                </motion.button>
              </div>
            </MotionDialog>
          )}
        </AnimatePresence>
      </>
    );
  };
