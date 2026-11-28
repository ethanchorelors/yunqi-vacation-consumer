import React, { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  ArrowRight,
  Check,
  Clock,
  CreditCard,
  QrCode,
  Scale,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import { BookingOrder } from '../types/resort';
import {
  BookingOrderLifecycle,
  ORDER_STATUS_LABELS,
} from '../utils/bookingOrderLifecycle';
import { ItineraryLocale } from '../utils/itineraryI18n';
import { MotionSheet } from './MotionPrimitives';

export interface OrderLifecycleModalProps {
  order: BookingOrder;
  locale?: ItineraryLocale;
  powerSavingMode?: boolean;
  onClose: () => void;
  onArchiveCompletedOrder?: (orderId: string) => void;
  onOpenPayModal?: (order: BookingOrder) => void;
  onOpenQrModal?: (order: BookingOrder) => void;
  onOpenRefundModal?: (order: BookingOrder) => void;
  onRequestDeleteOrder?: (order: BookingOrder) => void;
}

function formatTransitionClock(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso.slice(0, 16);
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  const hh = String(dt.getHours()).padStart(2, '0');
  const min = String(dt.getMinutes()).padStart(2, '0');
  return `${mm}-${dd} ${hh}:${min}`;
}

const DEMO_ORDER_STATUS_LABELS_ZH: Record<BookingOrder['status'], string> = {
  pending_payment: '待确认演示',
  active: '演示已确认',
  completed: '演示流程完成',
  cancelled: '演示已结束',
  refunding: '售后演示中',
  refunded: '演示流程结束（未退款）',
};

const DEMO_ORDER_STATUS_LABELS_EN: Record<BookingOrder['status'], string> = {
  pending_payment: 'Demo pending · no charge',
  active: 'Demo confirmed · no inventory held',
  completed: 'Demo flow completed',
  cancelled: 'Demo ended · no transaction',
  refunding: 'Demo after-sales in progress',
  refunded: 'Demo ended · no refund issued',
};

const DEMO_ORDER_STATUS_DESCRIPTIONS_ZH: Record<BookingOrder['status'], string> = {
  pending_payment: '仅展示待确认页面状态；未发起支付或锁定真实库存。',
  active: '仅展示演示确认效果；未锁定房态或确认商家履约。',
  completed: '仅结束本地演示；不代表真实履约或服务核销。',
  cancelled: '本地演示已结束；没有真实支付、库存或凭证变更。',
  refunding: '仅推进本地售后进度；不会联系商家或支付机构，也不冻结真实服务。',
  refunded: '演示流程已结束；未发生真实退款、打款或凭证核销。',
};

const DEMO_ORDER_STATUS_DESCRIPTIONS_EN: Record<BookingOrder['status'], string> = {
  pending_payment: 'Demo only; no payment was initiated and no real inventory is held.',
  active: 'Demo confirmation only; no inventory or merchant fulfillment was confirmed.',
  completed: 'Local demo ended; no real fulfillment or service verification occurred.',
  cancelled: 'Local demo ended without changing payment, inventory, or credentials.',
  refunding: 'Local after-sales progress only; no merchant or payment provider is contacted.',
  refunded: 'Demo flow ended; no real refund, payout, or pass verification occurred.',
};

export const OrderLifecycleModal: React.FC<OrderLifecycleModalProps> = ({
  order,
  locale = 'zh',
  powerSavingMode = false,
  onClose,
  onArchiveCompletedOrder,
  onOpenPayModal,
  onOpenQrModal,
  onOpenRefundModal,
  onRequestDeleteOrder,
}) => {
  const isEn = locale === 'en';
  const getStatusLabel = (status: BookingOrder['status']) =>
    order.isDemoOrder
      ? (isEn ? DEMO_ORDER_STATUS_LABELS_EN : DEMO_ORDER_STATUS_LABELS_ZH)[status]
      : isEn
      ? ORDER_STATUS_LABELS[status].shortEn
      : ORDER_STATUS_LABELS[status].shortZh;
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [confirmArchive, setConfirmArchive] = useState(false);

  useEffect(() => {
    const intervalMs = order.status === 'pending_payment' ? 1000 : 30000;
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [order.status]);

  const inspection = useMemo(
    () => BookingOrderLifecycle.inspect(order, nowMs, locale),
    [order, nowMs, locale]
  );

  const { deadline, coreNodes, currentState } = inspection;

  const deadlineAccentClass = deadline.isExpired
    ? 'text-rose-600 dark:text-rose-400'
    : deadline.isUrgent
    ? 'text-amber-700 dark:text-amber-300'
    : deadline.hasDeadline
    ? 'text-[var(--pri-d)] dark:text-[var(--pri)]'
    : 'text-[var(--tx3)]';

  const deadlineBarColorClass = deadline.isExpired
    ? 'bg-rose-500'
    : deadline.isUrgent
    ? 'bg-amber-500'
    : 'bg-[var(--pri-d)] dark:bg-[var(--pri)]';

  const isVoided = currentState === 'cancelled' || currentState === 'refunded';

  return (
    <MotionSheet
      key={`lifecycle-modal-${order.id}`}
      onClose={onClose}
      dataTheme={order.theme}
      ariaLabel={order.isDemoOrder ? (isEn ? 'Demo order flow details' : '演示订单流程详情') : isEn ? 'Order Lifecycle Details' : '订单生命周期详情'}
      powerSavingMode={powerSavingMode}
      sheetClassName="bg-[var(--card)] text-[var(--tx)] w-full max-w-[390px] sm:max-w-[480px] lg:max-w-[640px] max-h-[86vh] rounded-t-3xl px-4 sm:px-6 pt-2.5 pb-6 flex flex-col shadow-2xl border-t border-[var(--line)]"
    >
      {/* 头部标题与关闭 */}
      <div className="flex items-start justify-between gap-2 pb-3 border-b border-[var(--line2)] shrink-0">
        <div className="min-w-0">
          <div className="text-[11px] font-semibold text-[var(--tx3)] tabular-nums truncate">
            {order.packageTitle} · {order.id}
          </div>
          <h2 className="text-[15px] font-extrabold text-[var(--tx)] tracking-tight mt-0.5">
            {order.isDemoOrder ? (isEn ? 'Demo Order Flow' : '演示订单流程') : isEn ? 'Order Lifecycle' : '订单生命周期'}
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={isEn ? 'Close lifecycle dialog' : '关闭生命周期弹窗'}
          className="w-8 h-8 rounded-full bg-[var(--bg)] border border-[var(--line2)] flex items-center justify-center text-[var(--tx2)] hover:text-[var(--tx)] cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* 主体滚动区 */}
      <div className="flex-1 overflow-y-auto overscroll-contain pt-3.5 space-y-4">
        {order.isDemoOrder && (
          <div role="note" className="rounded-xl border border-amber-300/80 bg-amber-50 dark:bg-amber-950/40 p-3 text-[10.5px] leading-relaxed text-amber-950 dark:text-amber-100">
            本地演示订单：状态流转与金额均为模拟数据，不代表真实支付、库存锁定、商家确认或实际履约。
          </div>
        )}
        {/* 当前生命周期阶段 + 剩余操作时限主卡 */}
        <div className="rounded-2xl bg-[var(--bg)] border border-[var(--line)] p-3.5 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <div className="text-[10.5px] font-semibold text-[var(--tx3)]">
                {isEn ? 'Current Stage' : '当前生命周期阶段'}
              </div>
              <div className="text-base font-extrabold text-[var(--tx)] tracking-tight">
                {order.isDemoOrder
                  ? getStatusLabel(currentState)
                  : isEn ? inspection.stageTitleEn : inspection.stageTitleZh}
              </div>
            </div>
            <div className="text-right space-y-0.5 shrink-0">
              <div className="text-[10.5px] font-semibold text-[var(--tx3)] inline-flex items-center justify-end gap-1">
                <Clock className="w-3 h-3 shrink-0" />
                <span>{isEn ? deadline.labelEn : deadline.labelZh}</span>
              </div>
              <div className={`text-sm font-extrabold tabular-nums ${deadlineAccentClass}`}>
                {isEn ? deadline.remainingTextEn : deadline.remainingTextZh}
              </div>
              {deadline.deadlineDateText && !deadline.isExpired && (
                <div className="text-[10px] text-[var(--tx3)] tabular-nums">
                  {isEn ? `Ends ${deadline.deadlineDateText}` : `截止 ${deadline.deadlineDateText}`}
                </div>
              )}
            </div>
          </div>

          {deadline.hasDeadline && (
            <div className="h-1 w-full rounded-full bg-[var(--card)] overflow-hidden">
              <div
                className={`h-full rounded-full transition-[width] duration-300 ${deadlineBarColorClass}`}
                style={{
                  width: `${deadline.isExpired ? 100 : Math.max(4, deadline.remainingPct)}%`,
                }}
              />
            </div>
          )}

          <p className="text-[11px] text-[var(--tx2)] leading-relaxed">
            {order.isDemoOrder
              ? (isEn ? DEMO_ORDER_STATUS_DESCRIPTIONS_EN : DEMO_ORDER_STATUS_DESCRIPTIONS_ZH)[currentState]
              : isEn ? inspection.stageDescEn : inspection.stageDescZh}
          </p>
        </div>

        {/* 显式状态机主链路：pending_payment -> active -> completed -> cancelled */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className="font-bold text-[var(--tx)]">
              {order.isDemoOrder ? (isEn ? 'Demo Flow' : '演示流程状态') : isEn ? 'Lifecycle State Machine' : '主链路状态机'}
            </span>
            <span className="text-[10.5px] text-[var(--tx3)] tabular-nums">
              {inspection.allowedNextStates.length > 0
                ? `${isEn ? 'Next:' : '可流转：'}${inspection.allowedNextStates
                    .map((st) => getStatusLabel(st))
                    .join(' / ')}`
                : isEn
                ? 'Terminal state'
                : '已达终态'}
            </span>
          </div>

          <div className="grid grid-cols-4 gap-1.5 pt-0.5">
            {coreNodes.map((node) => {
              const isCurrent = node.stepStatus === 'current';
              const isDone = node.stepStatus === 'done';
              const isBranched = node.stepStatus === 'branched';

              const barColor = isCurrent
                ? currentState === 'cancelled'
                  ? 'bg-slate-400 dark:bg-slate-500'
                  : currentState === 'pending_payment'
                  ? 'bg-amber-500'
                  : 'bg-[var(--pri-d)] dark:bg-[var(--pri)]'
                : isDone
                ? 'bg-emerald-500/80'
                : isBranched
                ? 'bg-rose-500/85'
                : 'bg-[var(--line)]';

              return (
                <div key={node.state} className="space-y-1.5 min-w-0">
                  <div className={`h-1 rounded-full transition-colors ${barColor}`} />
                  <div
                    className={`flex items-center justify-center gap-0.5 text-[10.5px] truncate ${
                      isCurrent
                        ? 'font-extrabold text-[var(--tx)]'
                        : isDone
                        ? 'font-semibold text-[var(--tx2)]'
                        : isBranched
                        ? 'font-bold text-rose-600 dark:text-rose-400'
                        : 'text-[var(--tx3)]'
                    }`}
                  >
                    {isDone && (
                      <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    )}
                    <span className="truncate">
                      {order.isDemoOrder
                        ? getStatusLabel(node.state)
                        : isEn ? node.labelEn : node.labelZh}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* 纵向状态流转轨迹日志 */}
        <div className="pt-3 border-t border-[var(--line2)] space-y-2.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-bold text-[var(--tx)]">
              {isEn ? 'Transition History' : '状态流转记录'}
            </span>
            <span className="text-[10.5px] text-[var(--tx3)] tabular-nums">
              {isEn
                ? `${inspection.transitions.length} events`
                : `共 ${inspection.transitions.length} 次变更`}
            </span>
          </div>

          <ol className="relative pl-4 space-y-3 before:content-[''] before:absolute before:left-[5px] before:top-1.5 before:bottom-1.5 before:w-[1px] before:bg-[var(--line)]">
            {inspection.transitions.map((entry, idx) => {
              const isLatest = idx === inspection.transitions.length - 1;
              const fromLabel = entry.from ? getStatusLabel(entry.from) : isEn ? 'Created' : '下单';
              const toLabel = getStatusLabel(entry.to);

              return (
                <li
                  key={entry.id}
                  className="relative flex items-start justify-between gap-2.5 text-[11px]"
                >
                  <span
                    aria-hidden="true"
                    className={`absolute -left-[13.5px] top-1.5 w-2 h-2 rounded-full ring-2 ring-[var(--card)] ${
                      isLatest
                        ? 'bg-[var(--pri-d)] dark:bg-[var(--pri)]'
                        : 'bg-[var(--line)]'
                    }`}
                  />
                  <div className="min-w-0 space-y-0.5">
                    <div className="inline-flex items-center gap-1 font-bold text-[var(--tx)]">
                      <span className="text-[var(--tx2)]">{fromLabel}</span>
                      <ArrowRight className="w-3 h-3 text-[var(--tx3)] shrink-0" />
                      <span>{toLabel}</span>
                      <span className="text-[10.5px] text-[var(--tx3)] font-normal">
                        · {entry.actor}
                      </span>
                    </div>
                    <div className="text-[10.5px] text-[var(--tx2)] leading-snug">
                      {entry.reason}
                    </div>
                  </div>
                  <span className="text-[10px] text-[var(--tx3)] tabular-nums shrink-0 pt-0.5">
                    {formatTransitionClock(entry.at)}
                  </span>
                </li>
              );
            })}
          </ol>
        </div>
      </div>

      {/* 底部阶段关联操作 */}
      {((currentState === 'pending_payment' && onOpenPayModal) ||
        (currentState === 'active' && onOpenQrModal) ||
        (currentState === 'refunding' && onOpenRefundModal) ||
        (currentState === 'completed' && onArchiveCompletedOrder) ||
        (isVoided && onRequestDeleteOrder)) && (
        <div className="pt-3 mt-3 border-t border-[var(--line2)] shrink-0">
          {currentState === 'pending_payment' && onOpenPayModal && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenPayModal(order);
              }}
              className="w-full min-h-[44px] py-2.5 rounded-full text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
              style={{ backgroundColor: 'var(--acc)' }}
            >
              <CreditCard className="w-4 h-4 shrink-0" />
              <span>
                {isEn
                  ? order.isDemoOrder ? `Continue demo · ¥${order.totalPrice.toLocaleString()} · no charge` : `Pay ¥${order.totalPrice.toLocaleString()} Now`
                  : order.isDemoOrder ? `继续演示 ¥${order.totalPrice.toLocaleString()}（不扣款）` : `立即支付 ¥${order.totalPrice.toLocaleString()} 并签发凭证`}
              </span>
            </button>
          )}

          {currentState === 'active' && onOpenQrModal && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenQrModal(order);
              }}
              className="w-full min-h-[44px] py-2.5 rounded-full bg-[var(--pri-d)] text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
            >
              <QrCode className="w-4 h-4 shrink-0" />
              <span>{order.isDemoOrder ? (isEn ? 'View Demo Pass Preview' : '查看演示凭证样式') : isEn ? 'Show Unified QR Pass' : '出示全包统一核销码'}</span>
            </button>
          )}

          {currentState === 'refunding' && onOpenRefundModal && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenRefundModal(order);
              }}
              className="w-full min-h-[44px] py-2.5 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer shadow-xs transition-colors"
            >
              <Scale className="w-4 h-4 shrink-0" />
              <span>
                {order.isDemoOrder
                  ? isEn ? 'View Demo After-sales Progress' : '查看售后流程演示进度'
                  : order.refundRecord?.stage === 'processing'
                  ? isEn
                    ? 'Track Payout Progress'
                    : '追踪原路打款进度'
                  : isEn
                  ? 'Track / Withdraw Refund'
                  : '查看退款进度 / 撤回申请'}
              </span>
            </button>
          )}

          {currentState === 'completed' && onArchiveCompletedOrder && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] text-[var(--tx3)]">
                {isEn
                  ? order.isDemoOrder ? 'Archive demo after review' : 'Archive order after invoicing & review'
                  : order.isDemoOrder ? '演示流程完成后可归档关闭' : '开票与评价完成后可归档关闭订单'}
              </span>
              {confirmArchive ? (
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="inline-flex items-center gap-1 text-[10.5px] font-bold text-amber-700 dark:text-amber-300">
                    <ShieldAlert className="w-3.5 h-3.5" />
                    {isEn ? 'Confirm?' : '确认归档？'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmArchive(false);
                      onArchiveCompletedOrder(order.id);
                    }}
                    className="px-3 min-h-[34px] rounded-full bg-[var(--tx)] text-[var(--bg)] text-[11px] font-bold cursor-pointer"
                  >
                    {isEn ? 'Close' : '确认'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmArchive(false)}
                    className="px-2.5 min-h-[34px] rounded-full border border-[var(--line)] text-[11px] font-semibold text-[var(--tx2)] cursor-pointer"
                  >
                    {isEn ? 'Cancel' : '保留'}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmArchive(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 min-h-[38px] rounded-full bg-[var(--bg)] border border-[var(--line)] hover:border-[var(--pri)]/45 text-[11px] font-bold text-[var(--tx)] cursor-pointer shrink-0 transition-colors"
                >
                  <Archive className="w-3.5 h-3.5 shrink-0" />
                  <span>{isEn ? 'Archive Order' : '关闭归档'}</span>
                </button>
              )}
            </div>
          )}

          {isVoided && onRequestDeleteOrder && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onRequestDeleteOrder(order);
              }}
              className="w-full min-h-[42px] py-2 rounded-full border border-rose-200 dark:border-rose-800/55 bg-rose-50/85 hover:bg-rose-100/80 dark:bg-rose-950/35 text-rose-700 dark:text-rose-200 text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5 shrink-0" />
              <span>{isEn ? 'Delete Voided Order' : '删除该作废订单'}</span>
            </button>
          )}
        </div>
      )}
    </MotionSheet>
  );
};
