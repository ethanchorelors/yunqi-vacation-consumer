import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  AlertTriangle,
  CalendarClock,
  Check,
  ChevronRight,
  CloudLightning,
  CloudRain,
  Headphones,
  RefreshCw,
  ShieldAlert,
  Snowflake,
  Sparkles,
  Sun,
  WifiOff,
  Wind,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import { BookingOrder, ItineraryStep } from '../types/resort';
import { triggerHapticFeedback } from '../utils/haptics';
import { getStepSchedule } from '../utils/itineraryHelpers';
import { ItineraryLocale, translateDayLabel, translateStepTitle } from '../utils/itineraryI18n';
import { getStepWeatherSnapshot, SevereWeatherAlert } from '../utils/weatherForecast';
import { WeatherParticleBackdrop } from './WeatherParticleBackdrop';
import { APPLE_EASE, APPLE_SPRING_SHEET } from '../utils/motionPrimitives';

interface WeatherStepAdjustment {
  stepId: string;
  stepTitle: string;
  impactLevel: 'high' | 'medium' | 'low';
  actionType: 'reschedule' | 'indoor_backup' | 'gear_prepare' | 'keep';
  suggestedTime: string;
  advice: string;
  backupPlan: string;
}

interface WeatherAdjustmentPlan {
  headline: string;
  riskSummary: string;
  conciergeActionNote: string;
  gearAndSafetyTips: string[];
  stepAdjustments: WeatherStepAdjustment[];
}

interface CachedWeatherPlanEntry {
  plan: WeatherAdjustmentPlan;
  cachedAt: number;
}

const WEATHER_PLAN_STORAGE_KEY = 'yunqi_weather_advice_cache_v1';
const WEATHER_PLAN_CACHE_TTL_MS = 30 * 60 * 1000;
const weatherPlanCache = new Map<string, CachedWeatherPlanEntry>();

function isValidPlan(plan: unknown): plan is WeatherAdjustmentPlan {
  if (!plan || typeof plan !== 'object') return false;
  const candidate = plan as Partial<WeatherAdjustmentPlan>;
  return (
    typeof candidate.headline === 'string' &&
    candidate.headline.length > 0 &&
    Array.isArray(candidate.stepAdjustments)
  );
}

function readWeatherPlanStore(): Record<string, CachedWeatherPlanEntry> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(WEATHER_PLAN_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return {};
    const now = Date.now();
    const clean: Record<string, CachedWeatherPlanEntry> = {};
    let changed = false;
    for (const [k, val] of Object.entries(parsed)) {
      const entry = val as Partial<CachedWeatherPlanEntry> | null;
      if (
        entry &&
        typeof entry.cachedAt === 'number' &&
        now - entry.cachedAt < WEATHER_PLAN_CACHE_TTL_MS &&
        isValidPlan(entry.plan)
      ) {
        clean[k] = { plan: entry.plan, cachedAt: entry.cachedAt };
      } else {
        changed = true;
      }
    }
    if (changed) {
      window.localStorage.setItem(
        WEATHER_PLAN_STORAGE_KEY,
        JSON.stringify(clean)
      );
    }
    return clean;
  } catch {
    return {};
  }
}

function readCachedWeatherPlan(cacheKey: string): WeatherAdjustmentPlan | null {
  const now = Date.now();
  const mem = weatherPlanCache.get(cacheKey);
  if (mem) {
    if (now - mem.cachedAt < WEATHER_PLAN_CACHE_TTL_MS) {
      return mem.plan;
    }
    weatherPlanCache.delete(cacheKey);
  }

  const store = readWeatherPlanStore();
  const hit = store[cacheKey];
  if (hit && now - hit.cachedAt < WEATHER_PLAN_CACHE_TTL_MS) {
    weatherPlanCache.set(cacheKey, hit);
    return hit.plan;
  }
  return null;
}

function writeCachedWeatherPlan(
  cacheKey: string,
  plan: WeatherAdjustmentPlan
): void {
  const entry: CachedWeatherPlanEntry = {
    plan,
    cachedAt: Date.now(),
  };
  weatherPlanCache.set(cacheKey, entry);

  if (typeof window === 'undefined') return;
  try {
    const store = readWeatherPlanStore();
    store[cacheKey] = entry;
    const sortedEntries = Object.entries(store)
      .sort((a, b) => b[1].cachedAt - a[1].cachedAt)
      .slice(0, 16);
    window.localStorage.setItem(
      WEATHER_PLAN_STORAGE_KEY,
      JSON.stringify(Object.fromEntries(sortedEntries))
    );
  } catch {
    // 忽略存储空间受限或无痕模式写入异常
  }
}

function removeCachedWeatherPlan(cacheKey: string): void {
  weatherPlanCache.delete(cacheKey);
  if (typeof window === 'undefined') return;
  try {
    const store = readWeatherPlanStore();
    if (cacheKey in store) {
      delete store[cacheKey];
      window.localStorage.setItem(
        WEATHER_PLAN_STORAGE_KEY,
        JSON.stringify(store)
      );
    }
  } catch {
    // ignore storage errors
  }
}

interface WeatherAdjustmentModalProps {
  order: BookingOrder;
  alert: SevereWeatherAlert;
  isOnline: boolean;
  powerSavingMode?: boolean;
  locale?: ItineraryLocale;
  onApplySuggestedTime: (
    orderId: string,
    stepId: string,
    dateYmd: string,
    newTime: string
  ) => void;
  onRequestRescheduleStep?: (order: BookingOrder, step: ItineraryStep) => void;
  onRequestConcierge?: (order: BookingOrder, step: ItineraryStep) => void;
  onNotify: (msg: string, tone?: 'default' | 'warning') => void;
  onClose: () => void;
}

function renderAlertHeaderIcon(kind: SevereWeatherAlert['kind']) {
  switch (kind) {
    case 'storm':
      return <CloudLightning className="w-4 h-4 text-rose-600 dark:text-rose-300 shrink-0" />;
    case 'heavy_rain':
      return <CloudRain className="w-4 h-4 text-sky-600 dark:text-sky-300 shrink-0" />;
    case 'gale':
      return <Wind className="w-4 h-4 text-amber-700 dark:text-amber-300 shrink-0" />;
    case 'extreme_cold':
    case 'blizzard':
      return <Snowflake className="w-4 h-4 text-sky-600 dark:text-sky-300 shrink-0" />;
    case 'extreme_heat':
      return <Sun className="w-4 h-4 text-orange-600 dark:text-orange-300 shrink-0" />;
  }
}

export const WeatherAdjustmentModal: React.FC<WeatherAdjustmentModalProps> = ({
  order,
  alert,
  isOnline,
  powerSavingMode = false,
  locale = 'zh',
  onApplySuggestedTime,
  onRequestRescheduleStep,
  onRequestConcierge,
  onNotify,
  onClose,
}) => {
  const isEn = locale === 'en';
  const cacheKey = `${order.id}:${alert.id}:${locale}`;
  const isClearSky = useMemo(() => {
    const snap = getStepWeatherSnapshot(order, order.steps[0]?.day ?? '第1天');
    return snap.condition === '晴朗' || snap.condition === '多云';
  }, [order]);

  const affectedSteps = useMemo(() => {
    const affectedSet = new Set(alert.affectedDates);
    return order.steps.filter((s) => {
      const sch = getStepSchedule(order, s);
      if (!sch) return false;
      const shortLabel = `${sch.dateYmd.slice(5, 7)}/${sch.dateYmd.slice(8, 10)}`;
      return affectedSet.has(shortLabel) || affectedSet.has(sch.dateYmd);
    });
  }, [order, alert.affectedDates]);

  const initialCachedPlan = useMemo(
    () => readCachedWeatherPlan(cacheKey),
    [cacheKey]
  );

  const [loading, setLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [plan, setPlan] = useState<WeatherAdjustmentPlan | null>(
    () => initialCachedPlan
  );
  const [requestNonce, setRequestNonce] = useState(0);
  const [appliedStepIds, setAppliedStepIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  useEffect(() => {
    const cached = readCachedWeatherPlan(cacheKey);
    if (requestNonce === 0) {
      setPlan(cached);
      setLoading(false);
      setErrorMsg(null);
      return;
    }

    if (!isOnline) {
      setLoading(false);
      setErrorMsg(
        isEn
          ? 'You are currently offline. Connect to the internet to fetch Gemini weather adjustment advice.'
          : '当前处于离线状态，无法调用 Gemini 实时生成气象调度建议，请联网后重试'
      );
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    setErrorMsg(null);

    fetch('/api/itinerary/weather-adjustment', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        order: {
          id: order.id,
          packageTitle: order.packageTitle,
          destination: order.destination,
          checkInDate: order.checkInDate,
          guests: order.guests,
          steps: order.steps.map((s) => ({
            id: s.id,
            day: s.day,
            time: s.time,
            title: s.title,
            merchant: s.merchant,
            location: s.location,
            verified: s.verified,
          })),
        },
        alert: {
          id: alert.id,
          kind: alert.kind,
          level: alert.level,
          titleZh: alert.titleZh,
          titleEn: alert.titleEn,
          summaryZh: alert.summaryZh,
          summaryEn: alert.summaryEn,
          metricsLabel: alert.metricsLabel,
          affectedDates: alert.affectedDates,
        },
        locale,
      }),
    })
      .then(async (res) => {
        const json = (await res.json().catch(() => ({}))) as Partial<WeatherAdjustmentPlan> & {
          error?: string;
        };
        if (!res.ok) {
          throw new Error(json.error || `请求失败（${res.status}）`);
        }
        if (!json.headline || !Array.isArray(json.stepAdjustments)) {
          throw new Error('Gemini 返回的气象建议格式不完整，请重试。');
        }
        const normalized: WeatherAdjustmentPlan = {
          headline: json.headline,
          riskSummary: json.riskSummary ?? '',
          conciergeActionNote: json.conciergeActionNote ?? '',
          gearAndSafetyTips: Array.isArray(json.gearAndSafetyTips)
            ? json.gearAndSafetyTips
            : [],
          stepAdjustments: json.stepAdjustments,
        };
        writeCachedWeatherPlan(cacheKey, normalized);
        setPlan(normalized);
        setLoading(false);
      })
      .catch((err) => {
        if ((err as { name?: string })?.name === 'AbortError') return;
        setLoading(false);
        setErrorMsg(
          err instanceof Error
            ? err.message
            : '获取 Gemini 气象行程调整建议失败，请稍后重试'
        );
      });

    return () => controller.abort();
  }, [order, alert, isOnline, locale, cacheKey, requestNonce, isEn]);

  const handleApplyTime = (adj: WeatherStepAdjustment) => {
    const step = order.steps.find((s) => s.id === adj.stepId);
    if (!step) return;
    const validTime = /^\d{2}:\d{2}$/.test(adj.suggestedTime);
    if (!validTime) {
      if (onRequestRescheduleStep) {
        onClose();
        onRequestRescheduleStep(order, step);
      }
      return;
    }

    const schedule = getStepSchedule(order, step);
    const targetDate = schedule?.dateYmd || order.checkInDate;
    triggerHapticFeedback('save', !powerSavingMode);
    onApplySuggestedTime(order.id, step.id, targetDate, adj.suggestedTime);
    setAppliedStepIds((prev) => ({ ...prev, [step.id]: true }));
    onNotify(
      isEn
        ? `Updated "${translateStepTitle(step.title, 'en')}" to ${adj.suggestedTime}`
        : `已将「${step.title}」顺延调整至 ${targetDate} ${adj.suggestedTime}`
    );
  };

  const impactMeta = (impact: WeatherStepAdjustment['impactLevel']) => {
    if (impact === 'high') {
      return {
        label: isEn ? 'High Impact' : '高风险影响',
        cls: 'bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-200 dark:border-rose-800/50',
      };
    }
    if (impact === 'medium') {
      return {
        label: isEn ? 'Moderate' : '中度影响',
        cls: 'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-200 dark:border-amber-800/50',
      };
    }
    return {
      label: isEn ? 'Low Impact' : '影响较低',
      cls: 'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-200 dark:border-emerald-800/50',
    };
  };

  const actionLabel = (action: WeatherStepAdjustment['actionType']) => {
    switch (action) {
      case 'reschedule':
        return isEn ? 'Shift Time' : '建议调期错峰';
      case 'indoor_backup':
        return isEn ? 'Indoor Backup' : '切换室内备选';
      case 'gear_prepare':
        return isEn ? 'Prep & Caution' : '防护与提醒';
      case 'keep':
        return isEn ? 'Proceed Safely' : '按原计划履约';
    }
  };

  const modalContent = (
    <motion.div
      key="weather-adjustment-backdrop"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.16 }}
      onClick={onClose}
      onPointerDown={(e) => e.stopPropagation()}
      className="fixed inset-0 z-50 backdrop-blur-[2px] flex items-end sm:items-center justify-center overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label={isEn ? 'Real-time Weather Itinerary Advice' : '实时气象通知 · AI 行程调整建议'}
    >
      {/* 全屏实时气象 SVG 粒子与渐变氛围叠加层 */}
      <WeatherParticleBackdrop
        kind={alert.kind}
        ambientSunbeams={isClearSky}
        powerSavingMode={powerSavingMode}
      />

      <motion.div
        data-theme={order.theme}
        initial={{ y: 40, opacity: 0.72 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 36, opacity: 0, transition: { duration: 0.18, ease: APPLE_EASE } }}
        transition={powerSavingMode ? { duration: 0.12 } : APPLE_SPRING_SHEET}
        onClick={(e) => e.stopPropagation()}
        className="relative z-10 bg-[var(--card)]/96 w-full max-w-[390px] sm:max-w-[480px] lg:max-w-[640px] max-h-[86vh] rounded-t-3xl sm:rounded-3xl border border-[var(--line)] shadow-2xl flex flex-col overflow-hidden"
      >
        <div className="px-4 pt-2.5 pb-3 border-b border-[var(--line2)] shrink-0 space-y-2">
          <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-600 mx-auto" />

          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-amber-700 dark:text-amber-300">
                {renderAlertHeaderIcon(alert.kind)}
                <span>
                  {isEn ? 'Live Weather Alert · Gemini AI' : '实时气象通知 · Gemini 调度建议'}
                </span>
              </div>
              <h2 className="text-base font-extrabold text-[var(--tx)] mt-0.5 leading-snug">
                {isEn ? alert.titleEn : alert.titleZh}
              </h2>
              <p className="text-[11px] text-[var(--tx2)] mt-0.5 tabular-nums">
                {order.packageTitle} · {alert.metricsLabel}
              </p>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {plan && (
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => {
                    removeCachedWeatherPlan(cacheKey);
                    setPlan(null);
                    setRequestNonce((n) => n + 1);
                  }}
                  aria-label={isEn ? 'Regenerate advice' : '重新生成建议'}
                  className="w-8 h-8 rounded-full bg-[var(--bg)] border border-[var(--line)] flex items-center justify-center cursor-pointer text-[var(--tx2)] disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label={isEn ? 'Close' : '关闭弹窗'}
                className="w-8 h-8 rounded-full bg-[var(--bg)] border border-[var(--line)] flex items-center justify-center cursor-pointer text-[var(--tx2)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
          {/* 极端天气预警概览与风险详情 */}
          <div
            className={`rounded-2xl border p-3.5 space-y-2.5 ${
              alert.level === 'severe'
                ? 'bg-gradient-to-br from-rose-50 via-rose-50/85 to-amber-50/80 dark:from-rose-950/55 dark:to-amber-950/35 border-rose-300/90 dark:border-rose-700/65'
                : 'bg-gradient-to-br from-amber-50 via-amber-50/85 to-orange-50/80 dark:from-amber-950/50 dark:to-orange-950/35 border-amber-300/90 dark:border-amber-700/65'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-extrabold text-white ${
                  alert.level === 'severe' ? 'bg-rose-600' : 'bg-amber-600'
                }`}
              >
                <AlertTriangle className="w-3 h-3 shrink-0" />
                <span>
                  {alert.level === 'severe'
                    ? isEn
                      ? 'Severe Alert'
                      : '严重气象预警'
                    : isEn
                    ? 'Weather Advisory'
                    : '极端天气提醒'}
                </span>
              </span>

              <span className="text-[10.5px] font-bold text-[var(--tx2)] tabular-nums">
                {alert.affectedDates.length > 0
                  ? `${isEn ? 'Affected:' : '影响日期：'}${alert.affectedDates.join('、')}`
                  : alert.destination}{' '}
                ·{' '}
                {alert.source === 'live'
                  ? isEn
                    ? 'Live'
                    : '实时预报'
                  : isEn
                  ? 'Seasonal'
                  : '季候参考'}
              </span>
            </div>

            <p className="text-xs font-medium text-[var(--tx)] leading-relaxed">
              {isEn ? alert.summaryEn : alert.summaryZh}
            </p>

            {affectedSteps.length > 0 && (
              <div className="rounded-xl bg-[var(--card)]/85 border border-[var(--line2)] px-3 py-2 space-y-1.5">
                <div className="text-[10.5px] font-extrabold text-[var(--tx2)] tabular-nums">
                  {isEn
                    ? `Potentially Impacted Steps (${affectedSteps.length})`
                    : `受波及当日行程（共 ${affectedSteps.length} 项）`}
                </div>
                <div className="space-y-1">
                  {affectedSteps.map((st) => (
                    <div
                      key={st.id}
                      className="flex items-center justify-between gap-2 text-[11px]"
                    >
                      <span className="min-w-0 truncate font-bold text-[var(--tx)]">
                        {translateDayLabel(st.day, locale)} {st.time} ·{' '}
                        {translateStepTitle(st.title, locale)}
                      </span>
                      <span
                        className={`text-[10px] font-bold shrink-0 ${
                          st.verified
                            ? 'text-emerald-700 dark:text-emerald-300'
                            : 'text-amber-700 dark:text-amber-300'
                        }`}
                      >
                        {st.verified
                          ? isEn
                            ? 'Verified'
                            : '已核销'
                          : isEn
                          ? 'Pending'
                          : '待履约'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {!plan && !loading && !errorMsg && (
              <div className="pt-1 space-y-1.5">
                <button
                  type="button"
                  onClick={() => {
                    triggerHapticFeedback('tap', !powerSavingMode);
                    setRequestNonce((n) => n + 1);
                  }}
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[var(--pri-d)] hover:brightness-105 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer shadow-xs transition-all active:scale-[0.99]"
                >
                  <Sparkles className="w-4 h-4 shrink-0" />
                  <span>
                    {isEn ? 'View Itinerary Adjustment Advice' : '点看调整建议'}
                  </span>
                  <ChevronRight className="w-4 h-4 shrink-0" />
                </button>
                <div className="text-[10.5px] text-center text-[var(--tx2)]">
                  {isEn
                    ? 'Analyze impacted trip steps and generate reschedule or indoor backup plans.'
                    : '结合当前行程节点生成错峰改期、室内备选与管家联动方案'}
                </div>
              </div>
            )}
          </div>

          {loading && (
            <div className="py-8 flex flex-col items-center justify-center text-center space-y-3">
              <div className="w-11 h-11 rounded-2xl bg-[var(--pri-xl)] border border-[var(--pri)]/25 flex items-center justify-center text-[var(--pri-d)]">
                <Sparkles className="w-5 h-5 animate-pulse" />
              </div>
              <div className="space-y-1">
                <div className="text-xs font-extrabold text-[var(--tx)]">
                  {isEn
                    ? 'Gemini is analyzing weather impact on your steps...'
                    : 'Gemini 正在结合实时气象与节点排期制定调度预案...'}
                </div>
                <div className="text-[11px] text-[var(--tx2)]">
                  {isEn
                    ? 'Evaluating boat ferries, outdoor terraces & indoor backups'
                    : '正在逐项评估出海、户外体验受影响窗口与室内替补方案'}
                </div>
              </div>
            </div>
          )}

          {!loading && errorMsg && (
            <div className="rounded-2xl border border-rose-200 dark:border-rose-800/60 bg-rose-50/90 dark:bg-rose-950/40 p-4 space-y-3">
              <div className="flex items-start gap-2.5">
                {isOnline ? (
                  <AlertCircle className="w-4 h-4 text-rose-700 dark:text-rose-300 shrink-0 mt-0.5" />
                ) : (
                  <WifiOff className="w-4 h-4 text-rose-700 dark:text-rose-300 shrink-0 mt-0.5" />
                )}
                <div className="min-w-0 space-y-1">
                  <div className="text-xs font-extrabold text-rose-900 dark:text-rose-100">
                    {isEn ? 'Unable to generate Gemini plan' : '暂未获取 Gemini 气象调整建议'}
                  </div>
                  <p className="text-[11px] text-rose-800 dark:text-rose-200 leading-relaxed">
                    {errorMsg}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setRequestNonce((n) => n + 1)}
                className="w-full py-2.5 rounded-xl bg-rose-600 text-white text-xs font-extrabold cursor-pointer min-h-[40px]"
              >
                {isEn ? 'Retry Gemini Analysis' : '重新连接 Gemini 生成建议'}
              </button>
            </div>
          )}

          {!loading && !errorMsg && plan && (
            <>
              <div className="rounded-2xl bg-[var(--pri-xl)]/75 dark:bg-teal-950/35 border border-[var(--pri)]/25 p-3.5 space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-[var(--pri-d)] dark:text-teal-300">
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  <span>{plan.headline}</span>
                </div>
                <p className="text-[11.5px] text-[var(--tx)] leading-relaxed">
                  {plan.riskSummary}
                </p>
              </div>

              <div className="space-y-2.5">
                <div className="text-[11px] font-extrabold text-[var(--tx2)]">
                  {isEn ? 'Step-by-Step Adjustment Plan' : '各行程节点调度建议'}
                </div>

                {plan.stepAdjustments.map((adj, idx) => {
                  const matchedStep = order.steps.find((s) => s.id === adj.stepId);
                  const impact = impactMeta(adj.impactLevel);
                  const isTimeValid = /^\d{2}:\d{2}$/.test(adj.suggestedTime);
                  const isApplied = matchedStep ? appliedStepIds[matchedStep.id] : false;

                  return (
                    <div
                      key={`${adj.stepId}-${idx}`}
                      className="rounded-2xl bg-[var(--bg)] border border-[var(--line)] p-3 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs font-extrabold text-[var(--tx)] leading-snug">
                            {matchedStep
                              ? translateStepTitle(matchedStep.title, locale)
                              : adj.stepTitle}
                          </div>
                          {matchedStep && (
                            <div className="text-[10.5px] text-[var(--tx3)] mt-0.5 tabular-nums">
                              {translateDayLabel(matchedStep.day, locale)} {matchedStep.time} ·{' '}
                              {matchedStep.verified
                                ? isEn
                                  ? 'Verified'
                                  : '已核销'
                                : isEn
                                ? 'Pending'
                                : '待履约'}
                            </div>
                          )}
                        </div>

                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-bold border shrink-0 ${impact.cls}`}
                        >
                          {impact.label}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 text-[10.5px] font-bold">
                        <span className="px-2 py-0.5 rounded-md bg-[var(--card)] border border-[var(--line)] text-[var(--pri-d)] dark:text-teal-300">
                          {actionLabel(adj.actionType)}
                        </span>
                        {isTimeValid && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-700/50 text-amber-800 dark:text-amber-200 tabular-nums">
                            <CalendarClock className="w-3 h-3" />
                            {isEn ? `Suggested ${adj.suggestedTime}` : `建议调至 ${adj.suggestedTime}`}
                          </span>
                        )}
                      </div>

                      <p className="text-[11px] text-[var(--tx)] leading-relaxed">
                        {adj.advice}
                      </p>

                      {adj.backupPlan && (
                        <div className="rounded-xl bg-[var(--card)] border border-[var(--line2)] px-2.5 py-2 text-[10.5px] text-[var(--tx2)] leading-relaxed">
                          <span className="font-bold text-[var(--tx)]">
                            {isEn ? 'Backup Plan: ' : '应急备选：'}
                          </span>
                          {adj.backupPlan}
                        </div>
                      )}

                      {matchedStep && !matchedStep.verified && (adj.actionType === 'reschedule' || adj.actionType === 'indoor_backup' || isTimeValid) && (
                        <div className="pt-1 flex items-center gap-2">
                          {isTimeValid && (
                            <button
                              type="button"
                              disabled={isApplied}
                              onClick={() => handleApplyTime(adj)}
                              className={`flex-1 min-h-[38px] px-3 py-1.5 rounded-xl text-[11px] font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                                isApplied
                                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200'
                                  : 'bg-[var(--pri-d)] text-white'
                              }`}
                            >
                              {isApplied ? (
                                <>
                                  <Check className="w-3.5 h-3.5" />
                                  <span>{isEn ? 'Applied' : '已应用建议时段'}</span>
                                </>
                              ) : (
                                <>
                                  <CalendarClock className="w-3.5 h-3.5" />
                                  <span>
                                    {isEn
                                      ? `Apply ${adj.suggestedTime}`
                                      : `一键改期至 ${adj.suggestedTime}`}
                                  </span>
                                </>
                              )}
                            </button>
                          )}

                          {onRequestRescheduleStep && (
                            <button
                              type="button"
                              onClick={() => {
                                onClose();
                                onRequestRescheduleStep(order, matchedStep);
                              }}
                              className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[var(--card)] border border-[var(--line)] text-[11px] font-bold text-[var(--tx)] cursor-pointer"
                            >
                              {isEn ? 'Custom Slot' : '手动改期'}
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {plan.gearAndSafetyTips.length > 0 && (
                <div className="rounded-2xl bg-[var(--bg)] border border-[var(--line)] p-3 space-y-2">
                  <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-[var(--tx)]">
                    <ShieldAlert className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                    <span>{isEn ? 'Safety & Packing Checklist' : '防风防雨与出行安全提示'}</span>
                  </div>
                  <ul className="space-y-1 text-[11px] text-[var(--tx2)] leading-relaxed list-disc pl-4">
                    {plan.gearAndSafetyTips.map((tip, idx) => (
                      <li key={idx}>{tip}</li>
                    ))}
                  </ul>
                </div>
              )}

              {plan.conciergeActionNote && (
                <div className="rounded-2xl bg-[var(--acc-l)]/45 border border-[var(--acc)]/30 p-3 space-y-2">
                  <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-[var(--acc-d)] dark:text-amber-300">
                    <Headphones className="w-3.5 h-3.5 shrink-0" />
                    <span>{isEn ? 'Concierge Coordination Note' : '专属礼宾协同预案'}</span>
                  </div>
                  <p className="text-[11px] text-[var(--tx)] leading-relaxed">
                    {plan.conciergeActionNote}
                  </p>
                  {onRequestConcierge && order.steps[0] && (
                    <button
                      type="button"
                      onClick={() => {
                        const targetStep =
                          order.steps.find((s) => !s.verified) ?? order.steps[0];
                        onClose();
                        onRequestConcierge(order, targetStep);
                      }}
                      className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-[var(--card)] border border-[var(--acc)]/40 text-xs font-extrabold text-[var(--acc-d)] dark:text-amber-200 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Headphones className="w-3.5 h-3.5" />
                      <span>{isEn ? 'Coordinate with Butler' : '立即联系礼宾管家确认备选预案'}</span>
                    </button>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </motion.div>
    </motion.div>
  );

  if (typeof document !== 'undefined') {
    return createPortal(modalContent, document.body);
  }
  return modalContent;
};
