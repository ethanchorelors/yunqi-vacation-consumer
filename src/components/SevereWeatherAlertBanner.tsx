import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronRight,
  CloudLightning,
  CloudRain,
  Snowflake,
  Sparkles,
  Sun,
  Wind,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import { BookingOrder } from '../types/resort';
import { triggerHapticFeedback } from '../utils/haptics';
import { ItineraryLocale } from '../utils/itineraryI18n';
import { APPLE_EASE } from '../utils/motionPrimitives';
import {
  evaluateSevereWeatherAlert,
  fetchDestinationForecast,
  OpenMeteoDailyPayload,
  SevereWeatherAlert,
  weatherForecastCache,
} from '../utils/weatherForecast';

interface SevereWeatherAlertBannerProps {
  order: BookingOrder;
  isOnline: boolean;
  powerSavingMode?: boolean;
  locale?: ItineraryLocale;
  onOpenAdvice: (alert: SevereWeatherAlert) => void;
  onDismiss?: () => void;
}

function renderAlertIcon(kind: SevereWeatherAlert['kind'], isSevere: boolean) {
  const cls = `w-4 h-4 shrink-0 ${
    isSevere
      ? 'text-rose-700 dark:text-rose-300'
      : 'text-amber-700 dark:text-amber-300'
  }`;
  switch (kind) {
    case 'storm':
      return <CloudLightning className={cls} />;
    case 'heavy_rain':
      return <CloudRain className={cls} />;
    case 'gale':
      return <Wind className={cls} />;
    case 'extreme_cold':
    case 'blizzard':
      return <Snowflake className={cls} />;
    case 'extreme_heat':
      return <Sun className={cls} />;
  }
}

export const SevereWeatherAlertBanner: React.FC<SevereWeatherAlertBannerProps> = ({
  order,
  isOnline,
  powerSavingMode = false,
  locale = 'zh',
  onOpenAdvice,
  onDismiss,
}) => {
  const isEn = locale === 'en';
  const [livePayload, setLivePayload] = useState<OpenMeteoDailyPayload | null>(
    () => weatherForecastCache.get(order.destination) ?? null
  );

  useEffect(() => {
    if (!isOnline || powerSavingMode) return;
    const cached = weatherForecastCache.get(order.destination);
    if (cached) {
      setLivePayload(cached);
      return;
    }

    let active = true;
    const controller = new AbortController();
    void fetchDestinationForecast(order.destination, controller.signal).then(
      (payload) => {
        if (active && payload) {
          setLivePayload(payload);
        }
      }
    );

    return () => {
      active = false;
      controller.abort();
    };
  }, [order.destination, isOnline, powerSavingMode]);

  const alert = useMemo(
    () => evaluateSevereWeatherAlert(order, livePayload),
    [order, livePayload]
  );

  if (!alert) return null;

  const isSevere = alert.level === 'severe';

  return (
    <motion.div
      role="region"
      aria-label={
        isEn
          ? `Real-time Weather Alert for ${order.destination}: ${alert.titleEn}`
          : `实时气象悬浮通知：${alert.titleZh}`
      }
      initial={powerSavingMode ? false : { opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={powerSavingMode ? { opacity: 0 } : { opacity: 0, y: -6 }}
      transition={{ duration: 0.22, ease: APPLE_EASE }}
      className={`relative w-full rounded-2xl border px-3.5 py-2.5 shadow-[0_12px_28px_-8px_rgba(15,23,42,0.22)] backdrop-blur-md transition-colors group ${
        isSevere
          ? 'bg-gradient-to-r from-rose-50/95 via-amber-50/95 to-rose-50/95 dark:from-rose-950/90 dark:via-amber-950/85 dark:to-rose-950/90 border-rose-300/95 dark:border-rose-700/75 hover:border-rose-400'
          : 'bg-gradient-to-r from-amber-50/95 via-orange-50/95 to-amber-50/95 dark:from-amber-950/90 dark:via-orange-950/85 dark:to-amber-950/90 border-amber-300/95 dark:border-amber-700/75 hover:border-amber-400'
      }`}
    >
      <button
        type="button"
        onClick={() => {
          triggerHapticFeedback('tap', !powerSavingMode);
          onOpenAdvice(alert);
        }}
        aria-label={
          isEn
            ? `Real-time Weather Alert for ${order.destination}: ${alert.titleEn}. Open Gemini itinerary adjustment advice.`
            : `实时气象通知：${alert.titleZh}，点击查看 Gemini 行程调整建议`
        }
        className={`w-full text-left flex items-start justify-between gap-2.5 cursor-pointer ${
          onDismiss ? 'pr-7' : ''
        }`}
      >
        <div className="flex items-start gap-2.5 min-w-0 flex-1">
          <span
            className={`mt-0.5 w-8 h-8 rounded-xl flex items-center justify-center shrink-0 border ${
              isSevere
                ? 'bg-rose-100/90 dark:bg-rose-900/50 border-rose-200 dark:border-rose-700/60'
                : 'bg-amber-100/90 dark:bg-amber-900/50 border-amber-200 dark:border-amber-700/60'
            }`}
            aria-hidden="true"
          >
            {renderAlertIcon(alert.kind, isSevere)}
          </span>

          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-extrabold tracking-wide ${
                  isSevere
                    ? 'bg-rose-600 text-white'
                    : 'bg-amber-600 text-white'
                }`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-white" />
                {isEn ? 'Live Weather Alert' : '实时气象通知'}
              </span>

              <span
                className={`text-[10.5px] font-bold tabular-nums ${
                  isSevere
                    ? 'text-rose-800 dark:text-rose-200'
                    : 'text-amber-800 dark:text-amber-200'
                }`}
              >
                {alert.metricsLabel}
              </span>
            </div>

            <div className="text-xs font-extrabold text-[var(--tx)] leading-snug">
              {isEn ? alert.titleEn : alert.titleZh}
            </div>

            <p className="text-[11px] text-[var(--tx2)] leading-relaxed line-clamp-2">
              {isEn ? alert.summaryEn : alert.summaryZh}
            </p>

            <div className="pt-0.5 flex items-center gap-1 text-[11px] font-extrabold text-[var(--pri-d)] dark:text-teal-300">
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>
                {isEn
                  ? 'Tap for Gemini AI itinerary adjustment plan'
                  : '点击通过 Gemini 获取详细行程调整建议'}
              </span>
              <ChevronRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5 shrink-0" />
            </div>
          </div>
        </div>
      </button>

      {onDismiss && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            triggerHapticFeedback('tap', !powerSavingMode);
            onDismiss();
          }}
          aria-label={isEn ? 'Dismiss weather alert' : '收起气象提醒'}
          className="absolute top-2.5 right-2.5 w-6 h-6 rounded-full bg-black/5 hover:bg-black/10 dark:bg-white/10 dark:hover:bg-white/20 flex items-center justify-center text-[var(--tx2)] cursor-pointer transition-colors"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </motion.div>
  );
};
