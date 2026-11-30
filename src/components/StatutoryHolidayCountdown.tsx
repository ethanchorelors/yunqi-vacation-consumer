import React, { useEffect, useMemo, useState } from 'react';
import { CalendarClock, ChevronRight, Sparkles } from 'lucide-react';
import { motion } from 'motion/react';
import {
  computeStatutoryHolidayCountdown,
  HolidaySpec,
} from '../utils/holidayAtmosphere';
import { triggerHapticFeedback } from '../utils/haptics';
import { APPLE_EASE } from '../utils/motionPrimitives';

interface StatutoryHolidayCountdownProps {
  statutoryHoliday?: HolidaySpec | boolean | null;
  isFilterActive?: boolean;
  powerSavingMode?: boolean;
  embedded?: boolean;
  onExploreHoliday?: (holiday: HolidaySpec, info?: { startYmd: string; endYmd: string }) => void;
}

function formatShortCnDate(ymd: string): string {
  const parts = ymd.split('-').map(Number);
  if (parts.length !== 3 || !parts[1] || !parts[2]) return ymd;
  return `${parts[1]}月${parts[2]}日`;
}

function pad2(n: number): string {
  return String(Math.max(0, Math.floor(n))).padStart(2, '0');
}

export const StatutoryHolidayCountdown: React.FC<
  StatutoryHolidayCountdownProps
> = ({
  statutoryHoliday = null,
  isFilterActive = false,
  powerSavingMode = false,
  embedded = false,
  onExploreHoliday,
}) => {
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    if (!statutoryHoliday) return;
    setNow(new Date());
    const intervalMs = powerSavingMode ? 60000 : 1000;
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [statutoryHoliday, powerSavingMode]);

  const info = useMemo(
    () => computeStatutoryHolidayCountdown(now, statutoryHoliday),
    [now, statutoryHoliday]
  );

  if (!statutoryHoliday || !info) {
    return null;
  }

  const isOngoing = info.status === 'ongoing';
  const startLabel = formatShortCnDate(info.startYmd);
  const endLabel = formatShortCnDate(info.endYmd);
  const accentColor = info.spec.primaryColor;

  return (
    <motion.section
      aria-label={`${info.spec.name}假期动态倒计时`}
      initial={powerSavingMode ? { opacity: 0 } : { opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: powerSavingMode ? 0.12 : 0.28, ease: APPLE_EASE }}
      className={embedded ? '' : 'mt-2 mb-4'}
    >
      <div
        role={onExploreHoliday ? 'button' : undefined}
        tabIndex={onExploreHoliday ? 0 : undefined}
        aria-pressed={onExploreHoliday ? isFilterActive : undefined}
        onClick={() => {
          if (!onExploreHoliday) return;
          triggerHapticFeedback('tap', !powerSavingMode);
          onExploreHoliday(info.spec, { startYmd: info.startYmd, endYmd: info.endYmd });
        }}
        onKeyDown={(e) => {
          if (!onExploreHoliday) return;
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            triggerHapticFeedback('tap', !powerSavingMode);
            onExploreHoliday(info.spec, { startYmd: info.startYmd, endYmd: info.endYmd });
          }
        }}
        className={`relative overflow-hidden rounded-2xl ${
          embedded
            ? 'bg-[var(--bg)] border border-[var(--line)] p-3.5'
            : 'bg-[var(--card)] p-4'
        } flex items-center justify-between gap-4 ${
          onExploreHoliday
            ? embedded
              ? 'hover:border-[var(--pri)]/50 transition-colors cursor-pointer active:scale-[0.99]'
              : 'surface-card-interactive cursor-pointer active:scale-[0.99]'
            : embedded
            ? ''
            : 'surface-card'
        } ${
          isFilterActive
            ? '!border-[var(--pri)] ring-1 ring-[var(--pri)]/25'
            : ''
        }`}
      >
        {/* 左侧：假期标识与期待文案 */}
        <div className="relative min-w-0 flex items-center gap-3">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
            style={{
              backgroundColor: `${accentColor}14`,
              color: accentColor,
            }}
          >
            <span className="w-6 h-6 inline-flex items-center justify-center">
              {isOngoing ? (
                <Sparkles className="w-[18px] h-[18px]" strokeWidth={1.5} />
              ) : (
                <CalendarClock className="w-[18px] h-[18px]" strokeWidth={1.5} />
              )}
            </span>
          </div>

          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2 min-w-0 text-[12px] font-normal text-[var(--tx2)] tabular-nums">
              <span
                className="font-semibold shrink-0"
                style={{ color: accentColor }}
              >
                {isOngoing
                  ? `假期第 ${info.currentDayIndex}/${info.totalDays} 天`
                  : '法定假期将至'}
              </span>
              <span aria-hidden="true">·</span>
              <span className="truncate">
                {startLabel}–{endLabel} · {info.totalDays}天
              </span>
            </div>

            <div className="flex items-center gap-1 min-w-0">
              <p className="text-[14px] font-semibold text-[var(--tx)] truncate">
                {isFilterActive
                  ? `已筛选${info.spec.name}可约方案`
                  : isOngoing
                  ? `${info.spec.name}欢享中`
                  : `距${info.spec.name}假期`}
              </p>
              {onExploreHoliday && (
                <span className="w-6 h-6 inline-flex items-center justify-center text-[var(--tx3)] shrink-0">
                  <ChevronRight className="w-[18px] h-[18px]" strokeWidth={1.5} />
                </span>
              )}
            </div>
          </div>
        </div>

        {/* 右侧：无嵌套框的纯数字动态倒计时 */}
        <div
          aria-label={`倒计时 ${info.daysRemaining} 天 ${pad2(
            info.hours
          )} 时 ${pad2(info.minutes)} 分 ${pad2(info.seconds)} 秒`}
          className="relative shrink-0 flex items-baseline gap-2 tabular-nums"
        >
          {info.daysRemaining > 0 && (
            <div className="flex items-baseline gap-1">
              <span
                className="text-[20px] font-bold leading-none"
                style={{ color: accentColor }}
              >
                {info.daysRemaining}
              </span>
              <span className="text-[12px] font-medium text-[var(--tx2)]">
                天
              </span>
            </div>
          )}

          <div className="text-[14px] font-medium text-[var(--tx)] leading-none">
            <span>{pad2(info.hours)}</span>
            <span className="text-[var(--tx3)] px-0.5">:</span>
            <span>{pad2(info.minutes)}</span>
            {!powerSavingMode && (
              <>
                <span className="text-[var(--tx3)] px-0.5">:</span>
                <span style={{ color: accentColor }}>
                  {pad2(info.seconds)}
                </span>
              </>
            )}
          </div>
        </div>
      </div>
    </motion.section>
  );
};
