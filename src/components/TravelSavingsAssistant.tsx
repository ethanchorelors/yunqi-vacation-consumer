import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  CalendarDays,
  PiggyBank,
  Sparkles,
  TrendingDown,
} from 'lucide-react';
import { THEME_LIBRARY } from '../data/resortData';
import { BookingOrder, PackageItem } from '../types/resort';
import { BrowsingHistoryEntry } from '../utils/browsingHistory';
import { buildTravelSavingsReport } from '../utils/productMetrics';

interface TravelSavingsAssistantProps {
  savedPackageIds: string[];
  bookings: BookingOrder[];
  browsingHistory: BrowsingHistoryEntry[];
  onSelectPackage: (pkg: PackageItem, preferredDate?: string) => void;
}

export const TravelSavingsAssistant: React.FC<TravelSavingsAssistantProps> = ({
  savedPackageIds,
  bookings,
  browsingHistory,
  onSelectPackage,
}) => {
  const [preferredFocusId, setPreferredFocusId] = useState<string | null>(null);

  const report = useMemo(
    () =>
      buildTravelSavingsReport(
        savedPackageIds,
        bookings,
        browsingHistory,
        new Date(),
        preferredFocusId
      ),
    [savedPackageIds, bookings, browsingHistory, preferredFocusId]
  );

  const [selectedSlotYmd, setSelectedSlotYmd] = useState<string>(
    report.bestDipSlot.dateYmd
  );

  useEffect(() => {
    setSelectedSlotYmd(report.bestDipSlot.dateYmd);
  }, [report.focusPkg.id, report.bestDipSlot.dateYmd]);

  const activeSlot =
    report.calendarSlots.find((s) => s.dateYmd === selectedSlotYmd) ??
    report.bestDipSlot;

  return (
    <section
      aria-label="行程省钱小助手"
      data-theme={report.focusPkg.theme}
      className="bg-white border border-[var(--line)] rounded-3xl p-4 space-y-3.5"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-[var(--pri-d)]">
            <PiggyBank className="w-4 h-4 text-[var(--acc)] shrink-0" />
            <span>行程省钱小助手 · 高性价比度假日历</span>
          </div>
          <p className="text-[11px] text-[var(--tx2)] mt-0.5 truncate">
            {report.preferenceSummary}
          </p>
        </div>

        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[10.5px] font-extrabold text-emerald-800 shrink-0 tabular-nums">
          <TrendingDown className="w-3 h-3" />
          <span>省 {report.savingsPct}%</span>
        </span>
      </div>

      {/* 若关注了多个产品，支持横向快速切换比价 */}
      {report.focusCandidates.length > 1 && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5"
        >
          {report.focusCandidates.map((cand) => {
            const selected = cand.id === report.focusPkg.id;
            return (
              <button
                key={cand.id}
                type="button"
                onClick={() => setPreferredFocusId(cand.id)}
                className={`px-2.5 py-1 rounded-full text-[10.5px] font-bold whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
                  selected
                    ? 'bg-[var(--pri-d)] text-white border-[var(--pri-d)]'
                    : 'bg-[var(--bg)] text-[var(--tx2)] border-[var(--line)]'
                }`}
              >
                {cand.title}
              </button>
            );
          })}
        </div>
      )}

      {/* 关注产品与同类型目的地市场均价对比 */}
      <div className="rounded-2xl bg-[var(--pri-xl)] border border-[var(--pri)]/20 p-3 flex items-center justify-between gap-2.5">
        <div className="min-w-0 space-y-0.5">
          <div className="flex items-center gap-1.5 text-xs font-extrabold text-[var(--tx)] truncate">
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{
                backgroundColor: THEME_LIBRARY[report.focusPkg.theme].swatch,
              }}
            />
            <span className="truncate">{report.focusPkg.title}</span>
          </div>
          <div className="text-[10.5px] text-[var(--tx2)] tabular-nums">
            同类型目的地均价{' '}
            <span className="line-through">
              ¥{report.marketBenchmarkPrice.toLocaleString()}
            </span>{' '}
            · 本套餐直省{' '}
            <span className="font-extrabold text-[var(--acc)]">
              ¥{report.savingsVsMarket.toLocaleString()}
            </span>
          </div>
        </div>

        <div className="text-right shrink-0">
          <div className="text-base font-extrabold text-[var(--acc)] tabular-nums leading-none">
            ¥{report.focusPkg.price.toLocaleString()}
          </div>
          <div className="text-[9.5px] text-[var(--tx3)] mt-0.5">
            {report.focusPkg.unit}
          </div>
        </div>
      </div>

      {/* 14日高性价比度假日历 */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-[10.5px]">
          <span className="inline-flex items-center gap-1 font-bold text-[var(--tx)]">
            <CalendarDays className="w-3.5 h-3.5 text-[var(--pri-d)]" />
            <span>未来 14 天价格洼地探测</span>
          </span>
          <span className="text-[var(--tx3)]">点选日期查看低价档期</span>
        </div>

        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="grid grid-cols-7 gap-1"
        >
          {report.calendarSlots.map((slot) => {
            const active = activeSlot.dateYmd === slot.dateYmd;
            return (
              <button
                key={slot.dateYmd}
                type="button"
                onClick={() => setSelectedSlotYmd(slot.dateYmd)}
                className={`rounded-xl py-1.5 px-0.5 flex flex-col items-center text-center border transition-colors cursor-pointer tabular-nums ${
                  active
                    ? 'bg-[var(--pri-d)] text-white border-[var(--pri-d)] shadow-xs'
                    : slot.isDip
                    ? 'bg-emerald-50 text-emerald-900 border-emerald-200 hover:border-emerald-400'
                    : 'bg-[var(--bg)] text-[var(--tx2)] border-transparent hover:border-[var(--line)]'
                }`}
              >
                <span className="text-[8.5px] opacity-80">{slot.weekdayLabel}</span>
                <span className="text-[10px] font-extrabold leading-tight">
                  {slot.shortDate}
                </span>
                <span
                  className={`text-[9px] font-bold mt-0.5 ${
                    active
                      ? 'text-amber-200'
                      : slot.isDip
                      ? 'text-emerald-700'
                      : 'text-[var(--tx3)]'
                  }`}
                >
                  ¥{slot.estimatedPrice}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 选中洼地时段详情与一键下单引导 */}
      <div className="rounded-2xl bg-[var(--bg)] border border-[var(--line)] px-3 py-2.5 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-[var(--tx)] tabular-nums">
            <Sparkles className="w-3.5 h-3.5 text-[var(--acc)] shrink-0" />
            <span>
              {activeSlot.shortDate} {activeSlot.weekdayLabel} · {activeSlot.label}
            </span>
          </div>
          <p className="text-[10.5px] text-[var(--tx2)] mt-0.5 tabular-nums">
            预估入手 ¥{activeSlot.estimatedPrice.toLocaleString()}，比市场均价立省{' '}
            <span className="font-bold text-emerald-700">
              ¥{activeSlot.savingsAmount.toLocaleString()}
            </span>
          </p>
        </div>

        <button
          type="button"
          onClick={() => onSelectPackage(report.focusPkg, activeSlot.dateYmd)}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-[11px] font-extrabold text-white shrink-0 cursor-pointer"
          style={{ backgroundColor: 'var(--acc)' }}
        >
          <span>去锁定</span>
          <ArrowRight className="w-3 h-3" />
        </button>
      </div>
    </section>
  );
};
