import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Volume2,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { PACKAGES } from '../data/resortData';
import { BookingOrder, ItineraryStep } from '../types/resort';
import { triggerHapticFeedback } from '../utils/haptics';
import { APPLE_SPRING_SNAPPY } from '../utils/motionPrimitives';
import {
  ItineraryLocale,
  translateDayLabel,
  translateLocation,
  translateMerchant,
  translatePackageTitle,
  translateStepTitle,
} from '../utils/itineraryI18n';

export interface BroadcastQueueItem {
  orderId: string;
  orderTitle: string;
  step: ItineraryStep;
  dateYmd: string;
  sortKey: number;
  precaution: string;
  speechText: string;
}

interface ItineraryBroadcastFloatProps {
  bookings: BookingOrder[];
  focusedOrderId?: string | null;
  locale: ItineraryLocale;
  hideFloating?: boolean;
  externalBroadcastOrder?: BookingOrder | null;
  onClearExternalOrder?: () => void;
  onPlayingOrderChange?: (orderId: string | null) => void;
  onHighlightStep: (stepId: string) => void;
  onNotify: (msg: string, tone?: 'default' | 'warning') => void;
}

function parseTimeMinutes(timeStr: string): number {
  const m = /(\d{1,2}):(\d{2})/.exec(timeStr);
  if (!m) return 9 * 60;
  return Number(m[1]) * 60 + Number(m[2]);
}

function getDayOffset(dayLabel: string): number {
  const m = /(\d+)/.exec(dayLabel);
  if (!m) return 0;
  return Math.max(0, Number(m[1]) - 1);
}

function computeDateYmd(checkInDate: string, dayLabel: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(checkInDate);
  if (!m) return checkInDate;
  const d = new Date(
    Number(m[1]),
    Number(m[2]) - 1,
    Number(m[3]) + getDayOffset(dayLabel)
  );
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd}`;
}

function getServiceDetailHint(
  order: BookingOrder,
  step: ItineraryStep
): string {
  const pkg = PACKAGES.find((p) => p.id === order.packageId);
  const matched = pkg?.services.find(
    (s) =>
      s.title === step.title ||
      s.merchant === step.merchant ||
      step.title.includes(s.title)
  );
  return matched?.detail ?? '';
}

function buildPrecautionText(
  order: BookingOrder,
  step: ItineraryStep,
  locale: ItineraryLocale
): string {
  const detail = getServiceDetailHint(order, step);
  if (locale === 'en') {
    if (step.verified) {
      return `Already verified at ${translateMerchant(step.merchant, 'en')}.${detail ? ` Included: ${detail}.` : ''}`;
    }
    return `Arrive 10 minutes early at ${translateLocation(step.location, 'en')}. Present pass code ${step.code} to ${translateMerchant(step.merchant, 'en')} for QR verification.${detail ? ` Note: ${detail}.` : ''}`;
  }

  if (step.verified) {
    return `该节点已在「${step.merchant}」完成核销${detail ? `（含项：${detail}）` : ''}，可随时前往下一站。`;
  }
  return `请提前10分钟抵达${step.location}，向「${step.merchant}」出示统一核销码或子码 ${step.code} 完成扫码核验${detail ? `；注意事项：${detail}` : ''}。`;
}

export function buildChronologicalBroadcastQueue(
  orders: BookingOrder[],
  locale: ItineraryLocale,
  preferredOrder?: BookingOrder | null
): { scopeLabel: string; items: BroadcastQueueItem[] } {
  const now = new Date();
  const todayYmd = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

  const activeOrders = preferredOrder
    ? [preferredOrder]
    : orders.filter((o) => o.status !== 'cancelled');

  if (activeOrders.length === 0) {
    return { scopeLabel: locale === 'en' ? 'No active steps' : '暂无可播报行程', items: [] };
  }

  const allEntries: BroadcastQueueItem[] = [];
  activeOrders.forEach((order) => {
    order.steps.forEach((step) => {
      const dateYmd = computeDateYmd(order.checkInDate, step.day);
      const dayOff = getDayOffset(step.day);
      const mins = parseTimeMinutes(step.time);
      const precaution = buildPrecautionText(order, step, locale);
      const speechText =
        locale === 'en'
          ? `${translateDayLabel(step.day, 'en')} at ${step.time}. ${translateStepTitle(step.title, 'en')}. ${precaution}`
          : `${step.day} ${step.time}，行程节点：${step.title}。${precaution}`;

      allEntries.push({
        orderId: order.id,
        orderTitle: order.packageTitle,
        step,
        dateYmd,
        sortKey:
          (Date.parse(dateYmd) || 0) + dayOff * 1440 + mins,
        precaution,
        speechText,
      });
    });
  });

  // 1. 优先筛选严格匹配今天日期（YYYY-MM-DD）的节点
  const exactToday = allEntries.filter((e) => e.dateYmd === todayYmd);
  if (exactToday.length > 0 && !preferredOrder) {
    exactToday.sort((a, b) => a.sortKey - b.sortKey);
    return {
      scopeLabel:
        locale === 'en'
          ? `Today's Schedule (${exactToday.length})`
          : `今日当日节点 · 共 ${exactToday.length} 项`,
      items: exactToday,
    };
  }

  // 2. 若今日恰好无预约日，取目标订单（当前未核销优先的当日：即首个未核销节点所在的日程日）按时间顺序排列
  const targetOrder =
    preferredOrder ??
    activeOrders.find((o) => o.steps.some((s) => !s.verified)) ??
    activeOrders[0];

  const firstPending = targetOrder.steps.find((s) => !s.verified) ?? targetOrder.steps[0];
  const targetDayLabel = firstPending?.day ?? '第1天';

  const daySteps = targetOrder.steps
    .filter((s) => s.day === targetDayLabel)
    .slice()
    .sort((a, b) => parseTimeMinutes(a.time) - parseTimeMinutes(b.time));

  const items: BroadcastQueueItem[] = daySteps.map((step) => {
    const dateYmd = computeDateYmd(targetOrder.checkInDate, step.day);
    const precaution = buildPrecautionText(targetOrder, step, locale);
    const speechText =
      locale === 'en'
        ? `${translateDayLabel(step.day, 'en')} at ${step.time}. ${translateStepTitle(step.title, 'en')}. ${precaution}`
        : `${step.day} ${step.time}，行程节点：${step.title}。${precaution}`;
    return {
      orderId: targetOrder.id,
      orderTitle: targetOrder.packageTitle,
      step,
      dateYmd,
      sortKey: parseTimeMinutes(step.time),
      precaution,
      speechText,
    };
  });

  return {
    scopeLabel:
      locale === 'en'
        ? `${translateDayLabel(targetDayLabel, 'en')} · ${translatePackageTitle(targetOrder.packageTitle, 'en')}`
        : `${targetDayLabel}当日行程 · ${targetOrder.packageTitle}`,
    items,
  };
}

export const ItineraryBroadcastFloat: React.FC<ItineraryBroadcastFloatProps> = ({
  bookings,
  focusedOrderId,
  locale,
  hideFloating = false,
  externalBroadcastOrder = null,
  onClearExternalOrder,
  onPlayingOrderChange,
  onHighlightStep,
  onNotify,
}) => {
  const isEn = locale === 'en';
  const [isOpen, setIsOpen] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [rate, setRate] = useState<1 | 1.2>(1);
  const [selectedOrderOverride, setSelectedOrderOverride] =
    useState<BookingOrder | null>(null);

  const sessionTokenRef = useRef(0);

  const activeOrderFocus = useMemo(() => {
    if (selectedOrderOverride) return selectedOrderOverride;
    if (focusedOrderId) {
      return bookings.find((b) => b.id === focusedOrderId && b.status !== 'cancelled') ?? null;
    }
    return null;
  }, [selectedOrderOverride, focusedOrderId, bookings]);

  const queueData = useMemo(
    () => buildChronologicalBroadcastQueue(bookings, locale, activeOrderFocus),
    [bookings, locale, activeOrderFocus]
  );

  const stopSpeech = useCallback(() => {
    sessionTokenRef.current += 1;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsPlaying(false);
    setIsPaused(false);
    onPlayingOrderChange?.(null);
  }, [onPlayingOrderChange]);

  const speakAtIndex = useCallback(
    (idx: number, items: BroadcastQueueItem[], speechRate: number) => {
      if (
        typeof window === 'undefined' ||
        !('speechSynthesis' in window) ||
        typeof SpeechSynthesisUtterance === 'undefined'
      ) {
        onNotify(
          isEn
            ? 'Speech synthesis is not supported in this browser.'
            : '当前浏览器暂不支持 Web Speech 语音播报',
          'warning'
        );
        return;
      }
      if (items.length === 0) {
        onNotify(
          isEn
            ? 'No active itinerary steps available for today.'
            : '当前暂无可播报的行程节点',
          'warning'
        );
        return;
      }

      const safeIdx = Math.max(0, Math.min(items.length - 1, idx));
      const entry = items[safeIdx];
      const token = ++sessionTokenRef.current;

      window.speechSynthesis.cancel();
      setIsOpen(true);
      setIsPlaying(true);
      setIsPaused(false);
      setCurrentIdx(safeIdx);
      onPlayingOrderChange?.(entry.orderId);
      onHighlightStep(entry.step.id);

      const utter = new SpeechSynthesisUtterance(entry.speechText);
      utter.lang = isEn ? 'en-US' : 'zh-CN';
      utter.rate = speechRate;

      utter.onend = () => {
        if (sessionTokenRef.current !== token) return;
        const nextIdx = safeIdx + 1;
        if (nextIdx < items.length) {
          speakAtIndex(nextIdx, items, speechRate);
        } else {
          setIsPlaying(false);
          setIsPaused(false);
          onPlayingOrderChange?.(null);
          onNotify(
            isEn
              ? 'Finished today’s itinerary voice guide.'
              : '今日全部行程节点已按时间顺序播报完毕'
          );
        }
      };

      utter.onerror = () => {
        if (sessionTokenRef.current !== token) return;
        setIsPlaying(false);
        setIsPaused(false);
        onPlayingOrderChange?.(null);
      };

      window.speechSynthesis.speak(utter);
    },
    [isEn, onHighlightStep, onNotify, onPlayingOrderChange]
  );

  useEffect(() => {
    if (!externalBroadcastOrder) return;
    setSelectedOrderOverride(externalBroadcastOrder);
    const { items } = buildChronologicalBroadcastQueue(
      bookings,
      locale,
      externalBroadcastOrder
    );
    speakAtIndex(0, items, rate);
    onClearExternalOrder?.();
  }, [
    externalBroadcastOrder,
    bookings,
    locale,
    rate,
    speakAtIndex,
    onClearExternalOrder,
  ]);

  useEffect(() => {
    return () => {
      sessionTokenRef.current += 1;
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  if (typeof document === 'undefined' || hideFloating) return null;
  if (bookings.filter((b) => b.status !== 'cancelled').length === 0) {
    return null;
  }

  const currentItem = queueData.items[currentIdx] ?? queueData.items[0] ?? null;

  const handleTogglePlayPause = () => {
    triggerHapticFeedback('tap');
    if (isPlaying && !isPaused) {
      if ('speechSynthesis' in window) {
        window.speechSynthesis.pause();
      }
      setIsPaused(true);
      return;
    }
    if (isPlaying && isPaused) {
      if ('speechSynthesis' in window) {
        window.speechSynthesis.resume();
      }
      setIsPaused(false);
      return;
    }
    speakAtIndex(currentIdx, queueData.items, rate);
  };

  return createPortal(
    <div
      data-theme="neutral"
      onPointerDown={(e) => e.stopPropagation()}
      className="fixed bottom-[72px] left-1/2 -translate-x-1/2 w-full max-w-[390px] sm:max-w-[480px] lg:max-w-[640px] px-4 sm:px-6 lg:px-8 pointer-events-none z-30 flex flex-col items-end gap-2"
    >
      <AnimatePresence mode="wait">
        {isOpen && currentItem ? (
          <motion.section
            key="broadcast-mini-player"
            aria-label={isEn ? 'Itinerary Voice Broadcast' : '行程语音播报控制条'}
            initial={{ opacity: 0, y: 14, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={APPLE_SPRING_SNAPPY}
            className="pointer-events-auto w-full rounded-2xl bg-[var(--card)]/96 backdrop-blur-md border border-[var(--pri)]/35 shadow-xl p-3 space-y-2"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-[10.5px] font-extrabold text-[var(--pri-d)] dark:text-[var(--pri)]">
                  <Volume2 className="w-3.5 h-3.5 text-[var(--acc)] shrink-0" />
                  <span className="truncate">{queueData.scopeLabel}</span>
                  <span className="tabular-nums text-[var(--tx3)] shrink-0">
                    {currentIdx + 1}/{queueData.items.length}
                  </span>
                </div>
                <div className="mt-0.5 text-xs font-extrabold text-[var(--tx)] truncate tabular-nums">
                  {currentItem.step.time} ·{' '}
                  {translateStepTitle(currentItem.step.title, locale)}
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    const nextRate = rate === 1 ? 1.2 : 1;
                    setRate(nextRate);
                    if (isPlaying) {
                      speakAtIndex(currentIdx, queueData.items, nextRate);
                    }
                  }}
                  className="px-2 py-1 rounded-lg bg-[var(--bg)] border border-[var(--line)] text-[10px] font-extrabold tabular-nums text-[var(--tx2)] cursor-pointer"
                >
                  {rate}x
                </button>
                <button
                  type="button"
                  onClick={() => {
                    stopSpeech();
                    setSelectedOrderOverride(null);
                    setIsOpen(false);
                  }}
                  aria-label={isEn ? 'Close voice broadcast' : '关闭行程播报'}
                  className="w-7 h-7 rounded-full bg-[var(--bg)] flex items-center justify-center text-[var(--tx3)] hover:text-[var(--tx)] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <p className="text-[11px] text-[var(--tx2)] leading-snug line-clamp-2">
              {currentItem.precaution}
            </p>

            <div className="flex items-center justify-between gap-2 pt-1 border-t border-[var(--line2)]">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={currentIdx === 0}
                  onClick={() =>
                    speakAtIndex(currentIdx - 1, queueData.items, rate)
                  }
                  aria-label={isEn ? 'Previous step' : '上一节点'}
                  className="w-9 h-9 rounded-xl bg-[var(--bg)] border border-[var(--line)] flex items-center justify-center text-[var(--tx)] disabled:opacity-40 cursor-pointer"
                >
                  <SkipBack className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={handleTogglePlayPause}
                  aria-label={
                    isPlaying && !isPaused
                      ? isEn
                        ? 'Pause broadcast'
                        : '暂停播报'
                      : isEn
                      ? 'Resume broadcast'
                      : '继续播报'
                  }
                  className="h-9 px-3.5 rounded-xl text-xs font-extrabold text-white inline-flex items-center gap-1.5 cursor-pointer"
                  style={{ backgroundColor: 'var(--pri-d)' }}
                >
                  {isPlaying && !isPaused ? (
                    <>
                      <Pause className="w-3.5 h-3.5" />
                      <span>{isEn ? 'Pause' : '暂停'}</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5" />
                      <span>{isPaused ? (isEn ? 'Resume' : '继续') : (isEn ? 'Play' : '朗读')}</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  disabled={currentIdx >= queueData.items.length - 1}
                  onClick={() =>
                    speakAtIndex(currentIdx + 1, queueData.items, rate)
                  }
                  aria-label={isEn ? 'Next step' : '下一节点'}
                  className="w-9 h-9 rounded-xl bg-[var(--bg)] border border-[var(--line)] flex items-center justify-center text-[var(--tx)] disabled:opacity-40 cursor-pointer"
                >
                  <SkipForward className="w-3.5 h-3.5" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => onHighlightStep(currentItem.step.id)}
                className="text-[11px] font-extrabold text-[var(--pri-d)] dark:text-[var(--pri)] hover:underline cursor-pointer shrink-0"
              >
                {isEn ? 'Locate Step' : '定位节点'}
              </button>
            </div>
          </motion.section>
        ) : (
          <motion.button
            key="broadcast-float-trigger"
            type="button"
            initial={{ opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.92 }}
            transition={{ duration: 0.16 }}
            onClick={() => {
              triggerHapticFeedback('tap');
              setSelectedOrderOverride(null);
              const { items } = buildChronologicalBroadcastQueue(
                bookings,
                locale,
                activeOrderFocus
              );
              speakAtIndex(0, items, rate);
            }}
            aria-label={isEn ? 'Start Itinerary Voice Broadcast' : '开启行程语音播报'}
            className="pointer-events-auto inline-flex items-center gap-1.5 pl-3.5 pr-4 py-2.5 rounded-full text-xs font-extrabold text-white shadow-xl ring-2 ring-white/85 active:scale-95 transition-transform cursor-pointer min-h-[44px]"
            style={{
              background: 'linear-gradient(135deg, var(--pri-d), var(--acc))',
            }}
          >
            <Volume2 className="w-4 h-4 shrink-0 text-amber-200" />
            <span>{isEn ? 'Voice Guide' : '行程播报'}</span>
            {queueData.items.length > 0 && (
              <span className="ml-0.5 px-1.5 py-0.5 rounded-full bg-white/20 text-[10px] font-bold tabular-nums leading-none">
                {queueData.items.length}
              </span>
            )}
          </motion.button>
        )}
      </AnimatePresence>
    </div>,
    document.body
  );
};
