import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Circle,
  Cloud,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSnow,
  CloudSun,
  Loader2,
  Luggage,
  RotateCcw,
  Shirt,
  Sparkles,
  Sun,
} from 'lucide-react';
import { motion } from 'motion/react';
import { BookingOrder, ItineraryStep, PackageItem } from '../types/resort';
import { triggerHapticFeedback } from '../utils/haptics';
import { getStepSchedule } from '../utils/itineraryHelpers';
import { ItineraryLocale } from '../utils/itineraryI18n';
import {
  buildUnifiedPreTripAdvice,
  computePreTripCountdown,
  hasSavedPreTripCheckedIds,
  loadPreTripCheckedIds,
  loadPreTripWeatherSummary,
  PreTripWeatherSummary,
  resolvePackageMetaForOrder,
  savePreTripCheckedIds,
  UnifiedPreTripAdvice,
} from '../utils/preTripEngine';
import {
  computeTripDayCount,
  DailyWeather,
  SevereWeatherAlert,
} from '../utils/weatherForecast';

type PreTripSection = 'checklist' | 'outfit' | 'weather';

export type PreTripPrepHubProps =
  | {
      mode: 'preview';
      pkg: PackageItem;
      checkInDate: string;
      isOnline: boolean;
      locale?: ItineraryLocale;
    }
  | {
      mode: 'order';
      order: BookingOrder;
      isOnline: boolean;
      powerSavingMode?: boolean;
      locale?: ItineraryLocale;
      onRequestReschedule?: (step: ItineraryStep) => void;
      onOpenRefundModal?: () => void;
      onOpenWeatherAdvice?: (alert: SevereWeatherAlert) => void;
    };

function WeatherKindIcon({ kind }: { kind: DailyWeather['kind'] }) {
  const cls = 'w-4 h-4 shrink-0';
  switch (kind) {
    case 'sunny':
      return <Sun className={`${cls} text-amber-500`} />;
    case 'partly_cloudy':
      return <CloudSun className={`${cls} text-amber-500`} />;
    case 'cloudy':
      return <Cloud className={`${cls} text-slate-500`} />;
    case 'fog':
      return <CloudFog className={`${cls} text-slate-400`} />;
    case 'rain':
      return <CloudRain className={`${cls} text-sky-600`} />;
    case 'snow':
      return <CloudSnow className={`${cls} text-sky-500`} />;
    case 'storm':
      return <CloudLightning className={`${cls} text-indigo-600`} />;
  }
}

const MICRO_RAIN_DROPS = [
  { left: '14%', delay: 0, duration: 1.05 },
  { left: '30%', delay: 0.35, duration: 0.95 },
  { left: '48%', delay: 0.15, duration: 1.15 },
  { left: '66%', delay: 0.55, duration: 1.0 },
  { left: '82%', delay: 0.25, duration: 1.1 },
];

const MICRO_SNOW_FLAKES = [
  { left: '16%', delay: 0, duration: 2.6, drift: 4 },
  { left: '38%', delay: 0.7, duration: 2.9, drift: -5 },
  { left: '62%', delay: 0.3, duration: 2.4, drift: 4 },
  { left: '84%', delay: 1.1, duration: 2.8, drift: -4 },
];

const DayBoxMicroWeatherBackdrop: React.FC<{
  alertKind: SevereWeatherAlert['kind'];
  powerSavingMode: boolean;
}> = ({ alertKind, powerSavingMode }) => {
  const isRainOrStorm = alertKind === 'storm' || alertKind === 'heavy_rain';
  const isWind = alertKind === 'gale';
  const isCold = alertKind === 'blizzard' || alertKind === 'extreme_cold';
  const isHeat = alertKind === 'extreme_heat';

  if (powerSavingMode) {
    return (
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 rounded-xl opacity-30 ${
          isHeat
            ? 'bg-[radial-gradient(circle_at_85%_15%,rgba(251,146,60,0.35),transparent_60%)]'
            : isCold
            ? 'bg-[radial-gradient(circle_at_50%_0%,rgba(56,189,248,0.28),transparent_65%)]'
            : 'bg-[radial-gradient(circle_at_50%_0%,rgba(244,63,94,0.18),transparent_68%)]'
        }`}
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden rounded-xl"
    >
      {isRainOrStorm && (
        <>
          {MICRO_RAIN_DROPS.map((drop, idx) => (
            <motion.span
              key={idx}
              style={{ left: drop.left }}
              initial={{ y: -14, opacity: 0 }}
              animate={{ y: [-14, 78], opacity: [0, 0.55, 0] }}
              transition={{
                duration: drop.duration,
                delay: drop.delay,
                repeat: Infinity,
                ease: 'linear',
              }}
              className="absolute top-0 w-[1.5px] h-3.5 rounded-full bg-sky-500/45 dark:bg-sky-300/40 -rotate-[14deg]"
            />
          ))}
          {alertKind === 'storm' && (
            <motion.span
              initial={{ opacity: 0 }}
              animate={{ opacity: [0, 0.28, 0, 0.16, 0] }}
              transition={{
                duration: 0.7,
                repeat: Infinity,
                repeatDelay: 3.1,
                ease: 'easeOut',
              }}
              className="absolute inset-0 bg-amber-200/35 dark:bg-amber-300/20"
            />
          )}
        </>
      )}

      {isWind &&
        [18, 44, 68].map((topPct, idx) => (
          <motion.svg
            key={idx}
            viewBox="0 0 60 12"
            style={{ top: `${topPct}%` }}
            initial={{ x: -38, opacity: 0 }}
            animate={{ x: [-38, 120], opacity: [0, 0.55, 0] }}
            transition={{
              duration: 1.85 + idx * 0.25,
              delay: idx * 0.45,
              repeat: Infinity,
              ease: 'easeInOut',
            }}
            className="absolute left-0 w-14 h-3 text-amber-600/40 dark:text-amber-300/35"
          >
            <path
              d="M2 7 C 18 2, 34 10, 54 5"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          </motion.svg>
        ))}

      {isCold &&
        MICRO_SNOW_FLAKES.map((flake, idx) => (
          <motion.span
            key={idx}
            style={{ left: flake.left }}
            initial={{ y: -10, x: 0, opacity: 0 }}
            animate={{
              y: [-10, 74],
              x: [0, flake.drift, 0],
              opacity: [0, 0.75, 0],
            }}
            transition={{
              duration: flake.duration,
              delay: flake.delay,
              repeat: Infinity,
              ease: 'easeInOut',
            }}
            className="absolute top-0 w-1.5 h-1.5 rounded-full bg-sky-400/60 dark:bg-sky-200/55 shadow-[0_0_4px_rgba(56,189,248,0.65)]"
          />
        ))}

      {isHeat && (
        <motion.span
          initial={{ scale: 0.9, opacity: 0.25 }}
          animate={{ scale: [0.9, 1.12, 0.9], opacity: [0.25, 0.52, 0.25] }}
          transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute -top-4 -right-4 w-16 h-16 rounded-full bg-[radial-gradient(circle,rgba(251,146,60,0.48)_0%,rgba(251,146,60,0)_72%)]"
        />
      )}
    </span>
  );
};

const AnimatedAlertWeatherIcon: React.FC<{
  kind: DailyWeather['kind'];
  alertKind: SevereWeatherAlert['kind'];
  powerSavingMode: boolean;
}> = ({ kind, alertKind, powerSavingMode }) => {
  if (powerSavingMode) {
    return <WeatherKindIcon kind={kind} />;
  }

  const anim =
    alertKind === 'storm'
      ? { scale: [1, 1.16, 1, 1.12, 1], opacity: [0.9, 1, 0.65, 1, 0.9] }
      : alertKind === 'heavy_rain'
      ? { y: [0, 1.8, 0] }
      : alertKind === 'gale'
      ? { rotate: [-6, 7, -6], x: [0, 1.5, 0] }
      : alertKind === 'blizzard' || alertKind === 'extreme_cold'
      ? { rotate: [-8, 8, -8] }
      : { scale: [1, 1.14, 1] };

  return (
    <motion.span
      animate={anim}
      transition={{
        duration: alertKind === 'storm' ? 2.2 : 1.9,
        repeat: Infinity,
        ease: 'easeInOut',
      }}
      className="inline-flex shrink-0"
    >
      <WeatherKindIcon kind={kind} />
    </motion.span>
  );
};

export const PreTripPrepHub: React.FC<PreTripPrepHubProps> = (props) => {
  const isOrder = props.mode === 'order';
  const order = props.mode === 'order' ? props.order : null;
  const powerSavingMode =
    props.mode === 'order' ? Boolean(props.powerSavingMode) : false;
  const pkg =
    props.mode === 'preview'
      ? props.pkg
      : resolvePackageMetaForOrder(props.order) ?? null;
  const onRequestReschedule =
    props.mode === 'order' ? props.onRequestReschedule : undefined;
  const onOpenRefundModal =
    props.mode === 'order' ? props.onOpenRefundModal : undefined;
  const onOpenWeatherAdvice =
    props.mode === 'order' ? props.onOpenWeatherAdvice : undefined;

  const destination = order ? order.destination : pkg!.destination;
  const checkInDate =
    props.mode === 'order' ? props.order.checkInDate : props.checkInDate;
  const title = order ? order.packageTitle : pkg!.title;
  const theme = order ? order.theme : pkg!.theme;
  const locale: ItineraryLocale = props.locale ?? 'zh';
  const isEn = locale === 'en';

  const dayCount = useMemo(() => {
    if (order) return computeTripDayCount(order);
    const m = pkg?.duration.match(/(\d+)\s*天/);
    return Math.min(5, Math.max(2, m ? Number(m[1]) : 2));
  }, [order, pkg]);

  const scopeKey = order ? `order_${order.id}` : `pkg_${pkg!.id}`;

  const [weather, setWeather] = useState<PreTripWeatherSummary | null>(null);
  const [aiAdvice, setAiAdvice] = useState<UnifiedPreTripAdvice | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [activeSection, setActiveSection] = useState<PreTripSection>(
    isOrder ? 'weather' : 'checklist'
  );
  const resolveInitialChecked = () => {
    if (order && !hasSavedPreTripCheckedIds(scopeKey)) {
      const pkgChecked = loadPreTripCheckedIds(`pkg_${order.packageId}`);
      if (pkgChecked.length > 0) {
        savePreTripCheckedIds(scopeKey, pkgChecked);
        return pkgChecked;
      }
    }
    return loadPreTripCheckedIds(scopeKey);
  };

  const [checkedIds, setCheckedIds] = useState<string[]>(resolveInitialChecked);

  useEffect(() => {
    setCheckedIds(resolveInitialChecked());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scopeKey, order?.packageId]);

  useEffect(() => {
    const controller = new AbortController();
    void loadPreTripWeatherSummary({
      destination,
      checkInDate,
      dayCount,
      isOnline: props.isOnline,
      signal: controller.signal,
      orderForAlert: order ?? undefined,
    }).then((res) => {
      if (!controller.signal.aborted) {
        setWeather(res);
        setAiAdvice(null);
      }
    });
    return () => controller.abort();
  }, [destination, checkInDate, dayCount, props.isOnline, order]);

  const countdown = useMemo(
    () => (order ? computePreTripCountdown(order) : null),
    [order]
  );

  const baseAdvice = useMemo(() => {
    if (!weather) return null;
    const sceneText = pkg
      ? `${pkg.sceneTag} ${pkg.scenes.join(' ')}`
      : `${order?.guests ?? ''} ${order?.steps.map((s) => s.title).join(' ') ?? ''}`;
    return buildUnifiedPreTripAdvice({
      destination,
      title,
      theme,
      sceneText,
      weather,
      locale,
    });
  }, [weather, pkg, order, destination, title, theme, locale]);

  const activeAdvice = aiAdvice ?? baseAdvice;

  const toggleChecked = (id: string) => {
    setCheckedIds((prev) => {
      const next = prev.includes(id)
        ? prev.filter((item) => item !== id)
        : [...prev, id];
      savePreTripCheckedIds(scopeKey, next);
      return next;
    });
  };

  const resetChecked = () => {
    setCheckedIds([]);
    savePreTripCheckedIds(scopeKey, []);
  };

  const handleEnrichWithAi = async () => {
    if (!weather || aiLoading) return;
    if (!props.isOnline) return;
    setAiLoading(true);
    try {
      const res = await fetch('/api/discover/packing-advice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pkg: pkg
            ? {
                title: pkg.title,
                destination: pkg.destination,
                duration: pkg.duration,
                sceneTag: pkg.sceneTag,
                theme: pkg.theme,
                services: pkg.services.slice(0, 6).map((s) => s.title),
              }
            : {
                title,
                destination,
                duration: `${dayCount}天`,
                sceneTag: order?.guests ?? '度假',
                theme,
                services: order?.steps.slice(0, 6).map((s) => s.title) ?? [],
              },
          checkInDate,
          weatherSummary: weather.days.map(
            (d) =>
              `${d.dayLabel}(${d.dateLabel}): ${d.condition} ${d.tempMin}~${d.tempMax}°C`
          ),
        }),
      });
      const json = (await res.json()) as {
        advice?: {
          headline?: string;
          packingList?: Array<{
            item: string;
            category: string;
            reason: string;
            priority?: 'essential' | 'recommended';
          }>;
          outfitTips?: Array<{
            dayLabel: string;
            outfitHeadline: string;
            outfitDetail: string;
          }>;
          reminders?: string[];
        };
      };
      if (res.ok && json.advice?.packingList?.length && baseAdvice) {
        setAiAdvice({
          headline: json.advice.headline || baseAdvice.headline,
          packingList: json.advice.packingList.map((item, idx) => ({
            id: `ai-${idx}`,
            item: item.item,
            category: item.category,
            reason: item.reason,
            priority: item.priority === 'essential' ? 'essential' : 'recommended',
          })),
          outfitTips:
            json.advice.outfitTips?.map((tip, idx) => ({
              dayLabel: tip.dayLabel,
              dateLabel: weather.days[idx]?.dateLabel,
              condition: weather.days[idx]?.condition,
              tempRange: weather.days[idx]
                ? `${weather.days[idx].tempMin}°C~${weather.days[idx].tempMax}°C`
                : `${weather.tempMin}°C~${weather.tempMax}°C`,
              outfitHeadline: tip.outfitHeadline,
              outfitDetail: tip.outfitDetail,
            })) ?? baseAdvice.outfitTips,
          reminders: json.advice.reminders?.length
            ? json.advice.reminders
            : baseAdvice.reminders,
          aiGenerated: true,
        });
      }
    } catch {
      // Keep local unified engine guidance silently
    } finally {
      setAiLoading(false);
    }
  };

  if (!weather || !activeAdvice) {
    return (
      <div className="rounded-2xl bg-[var(--pri-xl)]/45 border border-[var(--line)] p-3 space-y-2 animate-pulse">
        <div className="h-3.5 w-40 rounded bg-[var(--line)]/80" />
        <div
          className={`grid gap-1.5 ${
            dayCount <= 1
              ? 'grid-cols-1'
              : dayCount === 2
              ? 'grid-cols-2'
              : 'grid-cols-3'
          }`}
        >
          {Array.from({ length: Math.min(3, Math.max(1, dayCount)) }).map(
            (_, idx) => (
              <div
                key={idx}
                className="h-16 rounded-xl bg-[var(--card)] border border-[var(--line2)]"
              />
            )
          )}
        </div>
      </div>
    );
  }

  const totalItems = activeAdvice.packingList.length;
  const checkedCount = activeAdvice.packingList.filter((item) =>
    checkedIds.includes(item.id)
  ).length;
  const firstUnverifiedStep = order?.steps.find((s) => !s.verified) ?? order?.steps[0];
  const showAfterSalesHook = Boolean(
    isOrder &&
      order &&
      order.status === 'active' &&
      countdown?.phase !== 'ended' &&
      order.steps.some((s) => !s.verified) &&
      (onOpenRefundModal || (onRequestReschedule && firstUnverifiedStep))
  );

  const severeAlert = weather.severeAlert;
  const getShortAlertTag = (alert: SevereWeatherAlert) => {
    switch (alert.kind) {
      case 'storm':
        return isEn ? 'Storm Alert' : '雷暴预警';
      case 'heavy_rain':
        return isEn ? 'Heavy Rain' : '暴雨预警';
      case 'gale':
        return isEn ? 'High Wind' : '大风预警';
      case 'extreme_cold':
        return isEn ? 'Freeze' : '寒潮预警';
      case 'blizzard':
        return isEn ? 'Blizzard' : '暴雪预警';
      case 'extreme_heat':
        return isEn ? 'Heat Alert' : '高温预警';
    }
  };

  const tabs: Array<{ key: PreTripSection; label: string; hasAlert?: boolean }> = [
    {
      key: 'weather',
      label: isEn ? `Forecast (${weather.days.length}d)` : `天气(${weather.days.length}日)`,
      hasAlert: Boolean(severeAlert),
    },
    {
      key: 'checklist',
      label: isEn
        ? `Packing (${checkedCount}/${totalItems})`
        : `行囊(${checkedCount}/${totalItems})`,
    },
    {
      key: 'outfit',
      label: isEn ? 'Outfits' : '逐日穿搭',
    },
  ];

  return (
    <div className="rounded-2xl bg-[var(--pri-xl)]/55 border border-[var(--pri)]/20 p-3 space-y-2.5">
      {/* 第 1 段：行前倒计时 & 天气气候总览 */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-[11.5px] font-extrabold text-[var(--pri-d)] dark:text-[var(--pri)]">
            <Luggage className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">
              {countdown
                ? isEn
                  ? `${countdown.labelEn} · ${destination}`
                  : `${countdown.labelZh} · ${destination}`
                : `${destination} · ${checkInDate.slice(5)} 入住行前指南`}
            </span>
          </div>
          <div className="mt-0.5 text-[10.5px] text-[var(--tx2)] tabular-nums">
            {weather.regionLabel} · {weather.tempMin}°C~{weather.tempMax}°C ·{' '}
            {isEn
              ? `Packed ${checkedCount}/${totalItems}`
              : `行囊已备 ${checkedCount}/${totalItems}`}
          </div>
        </div>

        <span
          className={`px-2 py-0.5 rounded-md text-[10px] font-bold shrink-0 ${
            weather.source === 'live'
              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-700/40'
              : 'bg-[var(--card)] text-[var(--tx2)] border border-[var(--line)]'
          }`}
        >
          {weather.source === 'live'
            ? isEn
              ? 'Live Weather'
              : '实时预报'
            : isEn
            ? 'Seasonal'
            : '季候参考'}
        </span>
      </div>

      {/* 极端天气提醒（仅套餐详情预览态展示；订单态统一在受影响日天气框内给强提醒并支持点击弹窗） */}
      {!isOrder && severeAlert && (
        <div className="rounded-xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-700/40 px-2.5 py-1.5 flex items-start gap-1.5 text-[10.5px] text-amber-900 dark:text-amber-200">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-700 dark:text-amber-300" />
          <span>
            {isEn ? severeAlert.summaryEn : severeAlert.summaryZh}
          </span>
        </div>
      )}

      {/* 三段式一体切换栏：逐日天气 / 行囊清单 / 分层穿搭 */}
      <div
        role="tablist"
        aria-label={isEn ? 'Pre-trip preparation sections' : '行前准备分段'}
        className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[var(--card)] border border-[var(--line2)]"
      >
        {tabs.map((tab) => {
          const active = activeSection === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveSection(tab.key)}
              className={`relative inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg text-[10.5px] font-extrabold whitespace-nowrap cursor-pointer transition-colors ${
                active
                  ? 'bg-[var(--pri-d)] text-white shadow-2xs'
                  : 'text-[var(--tx2)] hover:text-[var(--tx)]'
              }`}
            >
              <span>{tab.label}</span>
              {tab.hasAlert && (
                <span
                  aria-hidden="true"
                  className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                    severeAlert?.level === 'severe'
                      ? active
                        ? 'bg-rose-300'
                        : 'bg-rose-500'
                      : active
                      ? 'bg-amber-300'
                      : 'bg-amber-500'
                  }`}
                />
              )}
            </button>
          );
        })}
      </div>

      {/* 分段 1：按日对齐天气（1~3天自适应占满整行，超出3天单屏最多3个框并支持横向滑动；极端天气在对应日期框内强提醒并可点击弹窗） */}
      {activeSection === 'weather' && (
        <div className="space-y-1">
          <div
            className={
              weather.days.length > 3
                ? 'flex gap-1.5 overflow-x-auto snap-x snap-mandatory pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden'
                : `grid gap-1.5 ${
                    weather.days.length <= 1
                      ? 'grid-cols-1'
                      : weather.days.length === 2
                      ? 'grid-cols-2'
                      : 'grid-cols-3'
                  }`
            }
          >
            {weather.days.map((d) => {
              const isDayAlert = Boolean(
                severeAlert &&
                  (severeAlert.affectedDates.includes(d.dateLabel) ||
                    severeAlert.affectedDates.includes(d.dateYmd))
              );
              const isSevere = isDayAlert && severeAlert?.level === 'severe';
              const canOpenAlertModal = Boolean(
                isOrder && isDayAlert && severeAlert && onOpenWeatherAdvice
              );
              const dayStepsCount =
                isOrder && order
                  ? order.steps.filter(
                      (s) =>
                        (getStepSchedule(order, s)?.dateYmd ??
                          order.checkInDate) === d.dateYmd
                    ).length
                  : 0;
              const layoutClass =
                weather.days.length > 3
                  ? 'shrink-0 snap-start w-[calc((100%-12px)/3)]'
                  : 'min-w-0';
              const boxClass = isDayAlert
                ? isSevere
                  ? `relative overflow-hidden rounded-xl bg-gradient-to-b from-rose-50 via-rose-50/90 to-amber-50/85 dark:from-rose-950/65 dark:to-amber-950/45 border border-rose-400/90 dark:border-rose-500/75 px-2 py-2 text-center space-y-1 ${layoutClass}`
                  : `relative overflow-hidden rounded-xl bg-gradient-to-b from-amber-50 via-amber-50/90 to-orange-50/85 dark:from-amber-950/60 dark:to-orange-950/40 border border-amber-400/90 dark:border-amber-500/75 px-2 py-2 text-center space-y-1 ${layoutClass}`
                : `rounded-xl bg-[var(--card)] border border-[var(--line2)] px-2 py-2 text-center space-y-1 ${layoutClass}`;

              const innerContent = (
                <>
                  {isDayAlert && severeAlert && (
                    <>
                      <DayBoxMicroWeatherBackdrop
                        alertKind={severeAlert.kind}
                        powerSavingMode={powerSavingMode}
                      />
                      {!powerSavingMode && (
                        <motion.span
                          aria-hidden="true"
                          initial={{ opacity: 0.35 }}
                          animate={{ opacity: [0.35, 0.88, 0.35] }}
                          transition={{
                            duration: 2.6,
                            repeat: Infinity,
                            ease: 'easeInOut',
                          }}
                          className={`pointer-events-none absolute inset-0 rounded-xl ring-1 ring-inset ${
                            isSevere
                              ? 'ring-rose-500/75 dark:ring-rose-400/70'
                              : 'ring-amber-500/75 dark:ring-amber-400/70'
                          }`}
                        />
                      )}
                    </>
                  )}
                  <div
                    className={`relative z-10 text-[10px] font-bold tabular-nums truncate ${
                      isDayAlert
                        ? isSevere
                          ? 'text-rose-800 dark:text-rose-200'
                          : 'text-amber-800 dark:text-amber-200'
                        : 'text-[var(--tx3)]'
                    }`}
                  >
                    {d.dayLabel} · {d.dateLabel}
                  </div>
                  <div className="relative z-10 flex items-center justify-center gap-1">
                    {isDayAlert && severeAlert ? (
                      <AnimatedAlertWeatherIcon
                        kind={d.kind}
                        alertKind={severeAlert.kind}
                        powerSavingMode={powerSavingMode}
                      />
                    ) : (
                      <WeatherKindIcon kind={d.kind} />
                    )}
                    <span className="text-[11px] font-extrabold text-[var(--tx)] truncate">
                      {d.condition}
                    </span>
                  </div>
                  <div
                    className={`relative z-10 text-[10.5px] font-bold tabular-nums ${
                      isDayAlert
                        ? isSevere
                          ? 'text-rose-700 dark:text-rose-300'
                          : 'text-amber-700 dark:text-amber-300'
                        : 'text-[var(--pri-d)] dark:text-[var(--pri)]'
                    }`}
                  >
                    {d.tempMin}°~{d.tempMax}°C
                  </div>
                  {isDayAlert && severeAlert && (
                    <div className="relative z-10 pt-0.5 space-y-0.5">
                      <div
                        className={`inline-flex max-w-full items-center justify-center gap-1 px-1.5 py-0.5 rounded-md text-[9.5px] font-extrabold text-white shadow-2xs ${
                          isSevere ? 'bg-rose-600' : 'bg-amber-600'
                        }`}
                      >
                        <AlertTriangle className="w-2.5 h-2.5 shrink-0" />
                        <span className="truncate">
                          {getShortAlertTag(severeAlert)}
                        </span>
                      </div>
                      <div
                        className={`text-[9.5px] font-bold tabular-nums truncate ${
                          isSevere
                            ? 'text-rose-800 dark:text-rose-200'
                            : 'text-amber-800 dark:text-amber-200'
                        }`}
                      >
                        {severeAlert.metricsLabel}
                        {dayStepsCount > 0
                          ? isEn
                            ? ` · ${dayStepsCount} step(s)`
                            : ` · 涉${dayStepsCount}项`
                          : ''}
                      </div>
                    </div>
                  )}
                </>
              );

              if (canOpenAlertModal && severeAlert && onOpenWeatherAdvice) {
                return (
                  <motion.button
                    key={d.dateYmd}
                    type="button"
                    whileTap={powerSavingMode ? undefined : { scale: 0.97 }}
                    transition={{ type: 'spring', stiffness: 520, damping: 32 }}
                    onClick={() => {
                      triggerHapticFeedback('save', !powerSavingMode);
                      onOpenWeatherAdvice(severeAlert);
                    }}
                    aria-label={
                      isEn
                        ? `${d.dayLabel} ${d.dateLabel} ${severeAlert.titleEn} (${severeAlert.metricsLabel}). Tap for details.`
                        : `${d.dayLabel} ${d.dateLabel} ${severeAlert.titleZh}（${severeAlert.metricsLabel}），点击查看预警详情与调整建议`
                    }
                    className={`${boxClass} w-full cursor-pointer hover:brightness-98 transition-all`}
                  >
                    {innerContent}
                  </motion.button>
                );
              }

              return (
                <div key={d.dateYmd} className={boxClass}>
                  {innerContent}
                </div>
              );
            })}
          </div>
          {weather.days.length > 3 && (
            <div className="text-[10px] text-[var(--tx3)] text-right tabular-nums">
              {isEn
                ? `Swipe horizontally for all ${weather.days.length} days`
                : `左右滑动查看完整 ${weather.days.length} 日天气`}
            </div>
          )}
        </div>
      )}

      {/* 分段 2：可勾选行囊清单（跨入口同步持久化） */}
      {activeSection === 'checklist' && (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-[10.5px]">
            <span className="font-bold text-[var(--tx2)]">
              {activeAdvice.aiGenerated
                ? 'AI 已按最新天气微调清单'
                : '勾选后本地记忆进度'}
            </span>
            <div className="flex items-center gap-2 shrink-0">
              {checkedCount > 0 && (
                <button
                  type="button"
                  onClick={resetChecked}
                  className="inline-flex items-center gap-0.5 text-[10px] font-bold text-[var(--tx3)] hover:text-[var(--tx)] cursor-pointer"
                >
                  <RotateCcw className="w-2.5 h-2.5" />
                  <span>{isEn ? 'Reset' : '清空'}</span>
                </button>
              )}
              {props.isOnline && (
                <button
                  type="button"
                  disabled={aiLoading}
                  onClick={() => void handleEnrichWithAi()}
                  className="inline-flex items-center gap-1 text-[10px] font-extrabold text-[var(--pri-d)] dark:text-[var(--pri)] cursor-pointer disabled:opacity-60"
                >
                  {aiLoading ? (
                    <Loader2 className="w-2.5 h-2.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-2.5 h-2.5 text-[var(--acc)]" />
                  )}
                  <span>{isEn ? 'AI Tailor' : 'AI 细化'}</span>
                </button>
              )}
            </div>
          </div>

          <div className="space-y-1 max-h-[210px] overflow-y-auto pr-0.5">
            {activeAdvice.packingList.map((entry) => {
              const checked = checkedIds.includes(entry.id);
              return (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => toggleChecked(entry.id)}
                  className={`w-full px-2.5 py-2 rounded-xl border text-left flex items-start gap-2 cursor-pointer transition-colors ${
                    checked
                      ? 'bg-[var(--card)]/70 border-[var(--line2)] opacity-75'
                      : 'bg-[var(--card)] border-[var(--line)] hover:border-[var(--pri)]/45'
                  }`}
                >
                  {checked ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  ) : (
                    <Circle className="w-4 h-4 text-[var(--tx3)] shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1.5">
                      <span
                        className={`text-[11px] font-extrabold ${
                          checked
                            ? 'line-through text-[var(--tx3)]'
                            : 'text-[var(--tx)]'
                        }`}
                      >
                        {entry.item}
                      </span>
                      <span className="text-[9.5px] font-bold text-[var(--pri-d)] dark:text-[var(--pri)] shrink-0">
                        {entry.category}
                      </span>
                    </div>
                    <div className="text-[10px] text-[var(--tx2)] mt-0.5 leading-snug">
                      {entry.reason}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 分段 3：按日穿搭建议 */}
      {activeSection === 'outfit' && (
        <div className="space-y-1.5">
          {activeAdvice.outfitTips.map((tip) => (
            <div
              key={tip.dayLabel}
              className="rounded-xl bg-[var(--card)] border border-[var(--line2)] px-2.5 py-2 space-y-0.5"
            >
              <div className="flex items-center justify-between gap-2 text-[10.5px]">
                <span className="inline-flex items-center gap-1 font-extrabold text-[var(--pri-d)] dark:text-[var(--pri)]">
                  <Shirt className="w-3 h-3 shrink-0" />
                  <span>
                    {tip.dayLabel}
                    {tip.dateLabel ? ` (${tip.dateLabel})` : ''}
                  </span>
                </span>
                <span className="text-[10px] font-bold text-[var(--tx3)] tabular-nums">
                  {tip.condition ? `${tip.condition} · ` : ''}
                  {tip.tempRange}
                </span>
              </div>
              <div className="text-[11px] font-bold text-[var(--tx)]">
                {tip.outfitHeadline}
              </div>
              <div className="text-[10px] text-[var(--tx2)] leading-snug">
                {tip.outfitDetail}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 订单模式：临期变更闭环出口（直达改期 / 退订试算） */}
      {showAfterSalesHook && order && (
        <div className="pt-2 border-t border-[var(--line2)] flex flex-wrap items-center justify-between gap-2 text-[10.5px]">
          <span className="inline-flex items-center gap-1 text-[var(--tx2)] font-semibold">
            <CalendarClock className="w-3 h-3 text-[var(--pri-d)] shrink-0" />
            <span>
              {isEn ? 'Plans changed before check-in?' : '行程临期有变？'}
            </span>
          </span>
          <div className="flex items-center gap-1.5">
            {onRequestReschedule && firstUnverifiedStep && (
              <button
                type="button"
                onClick={() => onRequestReschedule(firstUnverifiedStep)}
                className="min-h-[32px] px-2.5 py-1 rounded-lg bg-[var(--card)] border border-[var(--line)] font-bold text-[var(--pri-d)] dark:text-[var(--pri)] cursor-pointer hover:border-[var(--pri)]/45 transition-colors"
              >
                {isEn ? 'Reschedule' : '调整时段'}
              </button>
            )}
            {onOpenRefundModal && (
              <button
                type="button"
                onClick={() => onOpenRefundModal()}
                className="min-h-[32px] px-2.5 py-1 rounded-lg bg-[var(--card)] border border-[var(--line)] font-bold text-[var(--acc-d)] dark:text-[var(--acc)] cursor-pointer hover:border-[var(--acc)]/45 transition-colors"
              >
                {isEn ? 'Refund Estimate' : '退款试算'}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
