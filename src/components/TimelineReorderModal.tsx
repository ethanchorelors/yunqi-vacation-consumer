import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Clock,
  Lock,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import { THEME_LIBRARY } from '../data/resortData';
import { MotionSheet } from './MotionPrimitives';
import { ItineraryLocale, translateMerchant, translatePackageTitle, translateStepTitle } from '../utils/itineraryI18n';
import {
  computeSuggestedMinutesMap,
  findPairsInConflict,
  formatMinutesToClock,
  parseClockToMinutes,
  SelectedRangeConflictReport,
  TimelineNodeItem,
} from '../utils/timelineReorder';

interface TimelineReorderModalProps {
  report: SelectedRangeConflictReport;
  initialDateYmd: string;
  locale?: ItineraryLocale;
  powerSavingMode?: boolean;
  onClose: () => void;
  onApply: (
    dateYmd: string,
    updatedTimeByOrderAndStep: Map<string, Map<string, string>>,
    changedCount: number
  ) => void;
}

export const TimelineReorderModal: React.FC<TimelineReorderModalProps> = ({
  report,
  initialDateYmd,
  locale = 'zh',
  powerSavingMode = false,
  onClose,
  onApply,
}) => {
  const isEn = locale === 'en';
  const availableDates = useMemo(
    () =>
      report.conflictDates.length > 0
        ? report.conflictDates
        : Object.keys(report.nodesByDate).sort(),
    [report.conflictDates, report.nodesByDate]
  );

  const [activeDate, setActiveDate] = useState<string>(() =>
    availableDates.includes(initialDateYmd)
      ? initialDateYmd
      : availableDates[0] ?? initialDateYmd
  );

  const dayNodes: TimelineNodeItem[] = useMemo(
    () => report.nodesByDate[activeDate] ?? [],
    [report.nodesByDate, activeDate]
  );

  const suggestedMinutesByDate = useMemo(() => {
    const next: Record<string, number> = {};
    const computed = computeSuggestedMinutesMap(dayNodes);
    Object.assign(next, computed);
    return next;
  }, [dayNodes]);

  // 每个日期的草稿分钟数映射：初始自动填入错峰建议时间，方便一键预览与应用
  const [draftMinutesByDate, setDraftMinutesByDate] = useState<
    Record<string, Record<string, number>>
  >(() => {
    const initial: Record<string, Record<string, number>> = {};
    availableDates.forEach((ymd) => {
      initial[ymd] = computeSuggestedMinutesMap(report.nodesByDate[ymd] ?? []);
    });
    return initial;
  });

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const currentDraftMap = useMemo(() => {
    if (draftMinutesByDate[activeDate]) return draftMinutesByDate[activeDate];
    return suggestedMinutesByDate;
  }, [draftMinutesByDate, activeDate, suggestedMinutesByDate]);

  const sortedDisplayNodes = useMemo(() => {
    return [...dayNodes]
      .map((node) => ({
        node,
        draftMinutes: currentDraftMap[node.uid] ?? node.originalMinutes,
      }))
      .sort(
        (a, b) =>
          a.draftMinutes - b.draftMinutes ||
          a.node.originalMinutes - b.node.originalMinutes ||
          a.node.stepIndex - b.node.stepIndex
      );
  }, [dayNodes, currentDraftMap]);

  const liveConflictPairs = useMemo(() => {
    return findPairsInConflict(
      sortedDisplayNodes.map((entry) => ({
        uid: entry.node.uid,
        verified: entry.node.verified,
        minutes: entry.draftMinutes,
        title: entry.node.stepTitle,
      }))
    );
  }, [sortedDisplayNodes]);

  const liveConflictReasonByUid = useMemo(() => {
    const map = new Map<string, string>();
    liveConflictPairs.forEach(({ a, b, gapMinutes }) => {
      const gapText = isEn ? `${gapMinutes}m gap` : `间隔仅 ${gapMinutes} 分钟`;
      if (!map.has(a.uid)) {
        map.set(
          a.uid,
          isEn
            ? `Tight with "${translateStepTitle(b.title, 'en')}" (${gapText})`
            : `与「${b.title}」${gapText}`
        );
      }
      if (!map.has(b.uid)) {
        map.set(
          b.uid,
          isEn
            ? `Tight with "${translateStepTitle(a.title, 'en')}" (${gapText})`
            : `与「${a.title}」${gapText}`
        );
      }
    });
    return map;
  }, [liveConflictPairs, isEn]);

  const changedCount = useMemo(() => {
    return dayNodes.filter((n) => {
      if (n.verified) return false;
      const draftMin = currentDraftMap[n.uid] ?? n.originalMinutes;
      return draftMin !== n.originalMinutes;
    }).length;
  }, [dayNodes, currentDraftMap]);

  const updateNodeMinutes = (uid: string, nextMinutes: number) => {
    const clamped = Math.max(0, Math.min(23 * 60 + 59, nextMinutes));
    setDraftMinutesByDate((prev) => ({
      ...prev,
      [activeDate]: {
        ...(prev[activeDate] ?? suggestedMinutesByDate),
        [uid]: clamped,
      },
    }));
  };

  const swapWithAdjacentAdjustable = (displayIndex: number, direction: -1 | 1) => {
    const current = sortedDisplayNodes[displayIndex];
    if (!current || current.node.verified) return;

    let targetIndex = displayIndex + direction;
    while (
      targetIndex >= 0 &&
      targetIndex < sortedDisplayNodes.length &&
      sortedDisplayNodes[targetIndex].node.verified
    ) {
      targetIndex += direction;
    }
    if (targetIndex < 0 || targetIndex >= sortedDisplayNodes.length) return;

    const partner = sortedDisplayNodes[targetIndex];
    let curTime = current.draftMinutes;
    let partnerTime = partner.draftMinutes;

    // 若两项时刻恰好相同，顺势拉开 90 分钟差值实现交换错峰
    if (curTime === partnerTime) {
      if (direction === -1) {
        curTime = Math.max(7 * 60, curTime - 90);
      } else {
        curTime = Math.min(22 * 60 + 30, curTime + 90);
      }
    }

    setDraftMinutesByDate((prev) => ({
      ...prev,
      [activeDate]: {
        ...(prev[activeDate] ?? suggestedMinutesByDate),
        [current.node.uid]: partnerTime,
        [partner.node.uid]: curTime,
      },
    }));
  };

  const resetToOriginalTimes = () => {
    const origMap: Record<string, number> = {};
    dayNodes.forEach((n) => {
      origMap[n.uid] = n.originalMinutes;
    });
    setDraftMinutesByDate((prev) => ({
      ...prev,
      [activeDate]: origMap,
    }));
  };

  const applyAutoStagger = () => {
    setDraftMinutesByDate((prev) => ({
      ...prev,
      [activeDate]: computeSuggestedMinutesMap(dayNodes),
    }));
  };

  const handleConfirm = () => {
    const byOrder = new Map<string, Map<string, string>>();
    dayNodes.forEach((n) => {
      if (n.verified) return;
      const draftMin = currentDraftMap[n.uid] ?? n.originalMinutes;
      if (draftMin === n.originalMinutes) return;
      let stepMap = byOrder.get(n.orderId);
      if (!stepMap) {
        stepMap = new Map<string, string>();
        byOrder.set(n.orderId, stepMap);
      }
      stepMap.set(n.stepId, formatMinutesToClock(draftMin));
    });

    onApply(activeDate, byOrder, changedCount);
  };

  return (
    <MotionSheet
      key="timeline-reorder-sheet"
      onClose={onClose}
      ariaLabel={isEn ? 'Timeline Reorder Panel' : '时间线重排面板'}
      powerSavingMode={powerSavingMode}
      backdropClassName="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4"
      sheetClassName="w-full max-w-[420px] max-h-[86vh] flex flex-col bg-[var(--card)] text-[var(--tx)] border border-[var(--line)] rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden"
    >

        {/* 标题栏 */}
        <div className="px-4 pt-3 pb-2.5 border-b border-[var(--line)] flex items-start justify-between gap-2">
          <div className="min-w-0 space-y-0.5">
            <div className="flex items-center gap-1.5 text-sm font-extrabold text-[var(--tx)]">
              <Clock className="w-4 h-4 text-[var(--pri-d)] dark:text-[var(--pri)] shrink-0" />
              <span>{isEn ? 'Timeline Adjustment' : '时间线重排建议'}</span>
            </div>
            <p className="text-[11px] text-[var(--tx2)] tabular-nums">
              {activeDate} ·{' '}
              {isEn
                ? `${dayNodes.length} scheduled nodes on this day`
                : `当日共 ${dayNodes.length} 项定时节点`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close panel' : '关闭面板'}
            className="w-9 h-9 rounded-full bg-[var(--bg)] border border-[var(--line)] flex items-center justify-center text-[var(--tx2)] hover:text-[var(--tx)] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 多日区间时提供日期切换 */}
        {availableDates.length > 1 && (
          <div className="px-4 pt-2.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {availableDates.map((ymd) => {
              const selected = ymd === activeDate;
              return (
                <button
                  key={ymd}
                  type="button"
                  onClick={() => setActiveDate(ymd)}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-bold tabular-nums shrink-0 cursor-pointer transition-colors ${
                    selected
                      ? 'bg-[var(--pri-d)] text-white'
                      : 'bg-[var(--bg)] text-[var(--tx2)] border border-[var(--line)]'
                  }`}
                >
                  {ymd.slice(5)}
                </button>
              );
            })}
          </div>
        )}

        {/* 状态概览与快捷操作栏 */}
        <div className="px-4 pt-3 pb-2 flex items-center justify-between gap-2">
          <div
            className={`inline-flex items-center gap-1.5 text-[11px] font-bold tabular-nums ${
              liveConflictPairs.length === 0
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-amber-700 dark:text-amber-400'
            }`}
          >
            {liveConflictPairs.length === 0 ? (
              <>
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {isEn
                    ? 'All conflicts resolved (65m+ gap)'
                    : '冲突已消除 · 节点间隔顺畅'}
                </span>
              </>
            ) : (
              <>
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {isEn
                    ? `${liveConflictPairs.length} overlap(s) remain`
                    : `仍有 ${liveConflictPairs.length} 处时段过近`}
                </span>
              </>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={resetToOriginalTimes}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--bg)] border border-[var(--line)] text-[10.5px] font-bold text-[var(--tx2)] hover:text-[var(--tx)] cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>{isEn ? 'Original' : '原时间'}</span>
            </button>
            <button
              type="button"
              onClick={applyAutoStagger}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--pri-xl)] dark:bg-teal-950/55 border border-[var(--pri)]/35 text-[10.5px] font-extrabold text-[var(--pri-d)] dark:text-[var(--pri)] cursor-pointer"
            >
              <Sparkles className="w-3 h-3" />
              <span>{isEn ? 'Auto Stagger' : '一键错峰'}</span>
            </button>
          </div>
        </div>

        {/* 节点重排列表 */}
        <div className="flex-1 overflow-y-auto px-4 pb-3 space-y-2">
          {sortedDisplayNodes.map(({ node, draftMinutes }, idx) => {
            const draftClock = formatMinutesToClock(draftMinutes);
            const isModified = !node.verified && draftMinutes !== node.originalMinutes;
            const conflictReason = liveConflictReasonByUid.get(node.uid);
            const themeSwatch = THEME_LIBRARY[node.orderTheme]?.swatch ?? '#1F5C4E';

            const hasPrevAdjustable = sortedDisplayNodes
              .slice(0, idx)
              .some((item) => !item.node.verified);
            const hasNextAdjustable = sortedDisplayNodes
              .slice(idx + 1)
              .some((item) => !item.node.verified);

            return (
              <div
                key={node.uid}
                className={`rounded-2xl border p-2.5 flex items-center gap-2.5 transition-colors ${
                  conflictReason
                    ? 'bg-amber-50/75 dark:bg-amber-950/30 border-amber-300/80 dark:border-amber-700/50'
                    : isModified
                    ? 'bg-[var(--pri-xl)]/55 dark:bg-teal-950/30 border-[var(--pri)]/40'
                    : 'bg-[var(--bg)] border-[var(--line)]'
                }`}
              >
                {/* 左侧时间编辑列 */}
                <div className="shrink-0 w-[88px] space-y-0.5">
                  {node.verified ? (
                    <div className="h-[36px] px-2 rounded-xl bg-[var(--card)] border border-[var(--line)] flex items-center justify-between text-xs font-bold text-[var(--tx2)] tabular-nums">
                      <span>{node.originalTime}</span>
                      <Lock className="w-3 h-3 text-[var(--tx3)]" />
                    </div>
                  ) : (
                    <input
                      type="time"
                      aria-label={`${translateStepTitle(node.stepTitle, locale)} ${
                        isEn ? 'time' : '时段'
                      }`}
                      value={draftClock}
                      onChange={(e) => {
                        const nextMin = parseClockToMinutes(e.target.value);
                        if (nextMin !== null) {
                          updateNodeMinutes(node.uid, nextMin);
                        }
                      }}
                      className="w-full h-[36px] px-2 rounded-xl bg-[var(--card)] border border-[var(--line)] text-xs font-extrabold text-[var(--tx)] tabular-nums focus:outline-none focus:border-[var(--pri)]"
                    />
                  )}
                  {isModified && (
                    <div className="text-[10px] text-[var(--tx3)] tabular-nums px-1">
                      <span className="line-through">{node.originalTime}</span>
                      <span className="ml-1 font-bold text-[var(--pri-d)] dark:text-[var(--pri)]">
                        {isEn ? 'Adjusted' : '已错峰'}
                      </span>
                    </div>
                  )}
                </div>

                {/* 中间节点详情 */}
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className="w-1.5 h-1.5 rounded-full shrink-0"
                      style={{ backgroundColor: themeSwatch }}
                    />
                    <span className="text-xs font-extrabold text-[var(--tx)] truncate">
                      {translateStepTitle(node.stepTitle, locale)}
                    </span>
                  </div>
                  <div className="text-[10.5px] text-[var(--tx2)] truncate">
                    {translatePackageTitle(node.orderTitle, locale)} ·{' '}
                    {translateMerchant(node.merchant, locale)}
                  </div>
                  {conflictReason && (
                    <div className="text-[10.5px] font-bold text-amber-700 dark:text-amber-300 truncate">
                      {conflictReason}
                    </div>
                  )}
                  {node.verified && (
                    <div className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                      {isEn ? 'Verified · Fixed slot' : '已核销 · 时段固定'}
                    </div>
                  )}
                </div>

                {/* 右侧上下调整顺位按钮 */}
                {!node.verified && (
                  <div className="flex flex-col gap-1 shrink-0">
                    <button
                      type="button"
                      disabled={!hasPrevAdjustable}
                      onClick={() => swapWithAdjacentAdjustable(idx, -1)}
                      aria-label={isEn ? 'Move earlier' : '与上一节点互换时段'}
                      className="w-7 h-7 rounded-lg bg-[var(--card)] border border-[var(--line)] flex items-center justify-center text-[var(--tx2)] hover:text-[var(--tx)] disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={!hasNextAdjustable}
                      onClick={() => swapWithAdjacentAdjustable(idx, 1)}
                      aria-label={isEn ? 'Move later' : '与下一节点互换时段'}
                      className="w-7 h-7 rounded-lg bg-[var(--card)] border border-[var(--line)] flex items-center justify-center text-[var(--tx2)] hover:text-[var(--tx)] disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* 底部操作栏 */}
        <div className="px-4 py-3 border-t border-[var(--line)] bg-[var(--bg)]/60 flex items-center gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-full bg-[var(--card)] border border-[var(--line)] text-xs font-bold text-[var(--tx2)] cursor-pointer min-h-[42px]"
          >
            {isEn ? 'Cancel' : '取消'}
          </button>
          <button
            type="button"
            disabled={changedCount === 0}
            onClick={handleConfirm}
            className="flex-1 py-2.5 px-4 rounded-full text-xs font-extrabold text-white cursor-pointer min-h-[42px] disabled:opacity-45 disabled:cursor-not-allowed tabular-nums"
            style={{ backgroundColor: 'var(--pri-d)' }}
          >
            {changedCount > 0
              ? isEn
                ? `Apply Reorder (${changedCount} updated)`
                : `确认应用重排（调整 ${changedCount} 项）`
              : isEn
              ? 'No Time Changes'
              : '暂未调整时间'}
          </button>
        </div>
    </MotionSheet>
  );
};
