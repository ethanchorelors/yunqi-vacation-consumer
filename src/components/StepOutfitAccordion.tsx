import React, { useMemo, useState } from 'react';
import { ChevronDown, Loader2, Shirt, Sparkles } from 'lucide-react';
import { BookingOrder, ItineraryStep } from '../types/resort';
import { ItineraryLocale } from '../utils/itineraryI18n';
import {
  buildStepOutfitGuidance,
  StepOutfitGuidance,
} from '../utils/preTripEngine';
import { getStepWeatherSnapshot } from '../utils/weatherForecast';

interface StepOutfitAccordionProps {
  order: BookingOrder;
  step: ItineraryStep;
  isOnline: boolean;
  locale?: ItineraryLocale;
  defaultExpanded?: boolean;
}

export const StepOutfitAccordion: React.FC<StepOutfitAccordionProps> = ({
  order,
  step,
  isOnline,
  locale = 'zh',
  defaultExpanded = false,
}) => {
  const isEn = locale === 'en';
  const [expanded, setExpanded] = useState(defaultExpanded);
  const [aiTip, setAiTip] = useState<StepOutfitGuidance | null>(null);
  const [loading, setLoading] = useState(false);
  const [aiNotice, setAiNotice] = useState<string | null>(null);

  const localTip = useMemo(
    () => buildStepOutfitGuidance(order, step, locale),
    [order, step, locale]
  );

  const activeTip = aiTip ?? localTip;

  const handleFetchAi = async () => {
    if (loading || !isOnline) return;
    setLoading(true);
    setAiNotice(null);
    try {
      const snap = getStepWeatherSnapshot(order, step.day);
      const res = await fetch('/api/itinerary/step-outfit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          order: {
            id: order.id,
            packageTitle: order.packageTitle,
            destination: order.destination,
            theme: order.theme,
            checkInDate: order.checkInDate,
            guests: order.guests,
          },
          step: {
            id: step.id,
            day: step.day,
            time: step.time,
            title: step.title,
            location: step.location,
            merchant: step.merchant,
          },
          stepDateYmd: snap.dateYmd,
          locale,
        }),
      });
      const contentType = res.headers.get('content-type') ?? '';
      const json = contentType.includes('application/json') ? (await res.json()) as {
        advice?: {
          headline?: string;
          topLayer?: string;
          bottomAndFootwear?: string;
          accessories?: string[];
          environmentTip?: string;
        };
        error?: string;
        weather?: {
          providerLabel?: string;
          dateYmd?: string;
          condition?: string;
          tempCurrent?: number;
        };
      } : null;
      if (!res.ok) throw new Error(json?.error || '在线穿搭建议暂不可用');
      if (!json?.advice?.headline) throw new Error('在线穿搭建议暂不可用');
      const advice = json.advice;
      const weatherBadge = json.weather
        ? `${json.weather.providerLabel ? `${json.weather.providerLabel} · ` : ''}${json.weather.dateYmd ?? ''} ${json.weather.condition ?? ''}${typeof json.weather.tempCurrent === 'number' ? ` ${json.weather.tempCurrent}°C` : ''}`.trim()
        : localTip.weatherBadge;
      setAiTip({
        headline: advice.headline || localTip.headline,
        layers: advice.topLayer ? [advice.topLayer] : localTip.layers,
        footwear: advice.bottomAndFootwear || localTip.footwear,
        accessories: advice.accessories?.length ? advice.accessories : localTip.accessories,
        environmentTip: advice.environmentTip,
        weatherBadge,
        source: 'ai',
      });
      setAiNotice(null);
    } catch {
      setAiNotice(isEn
        ? 'Online outfit service is not connected; local demo advice remains available.'
        : '在线穿搭服务暂未接入，当前继续显示本地规则建议。');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="rounded-2xl border border-[var(--line)] bg-[var(--bg)] overflow-hidden">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        className="w-full min-h-[44px] px-3 py-2.5 flex items-center justify-between gap-2 text-left cursor-pointer"
      >
        <div className="flex items-center gap-2 min-w-0">
          <Shirt className="w-4 h-4 text-[var(--pri-d)] shrink-0" />
          <div className="min-w-0">
            <div className="text-xs font-extrabold text-[var(--tx)] truncate">
              {isEn ? 'Node Outfit Guide' : '本节点穿搭速览'}
            </div>
            <div className="text-[10.5px] text-[var(--tx2)] truncate">
              {activeTip.headline}
            </div>
          </div>
        </div>
        <ChevronDown
          className={`w-4 h-4 text-[var(--tx3)] shrink-0 transition-transform ${
            expanded ? 'rotate-180' : ''
          }`}
        />
      </button>

      {expanded && (
        <div className="px-3 pb-3 pt-2 border-t border-[var(--line2)] space-y-2 text-[11px]">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10.5px] font-bold text-[var(--pri-d)] tabular-nums">
              {activeTip.weatherBadge}
            </span>
            {isOnline && (
              <button
                type="button"
                disabled={loading}
                onClick={() => void handleFetchAi()}
                className="inline-flex items-center gap-1 text-[10.5px] font-extrabold text-[var(--pri-d)] cursor-pointer disabled:opacity-60"
              >
                {loading ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <Sparkles className="w-3 h-3 text-[var(--acc)]" />
                )}
                <span>{isEn ? 'AI Refine' : 'AI 细化'}</span>
              </button>
            )}
          </div>
          {aiNotice && <p role="status" className="rounded-xl bg-amber-50 px-2.5 py-2 text-[10px] leading-4 text-amber-800 dark:bg-amber-950/30 dark:text-amber-200">{aiNotice}</p>}

          <div className="space-y-1 text-[var(--tx2)]">
            <div>
              <span className="font-bold text-[var(--tx)]">
                {isEn ? 'Layers: ' : '分层穿搭：'}
              </span>
              {activeTip.layers.join(' + ')}
            </div>
            <div>
              <span className="font-bold text-[var(--tx)]">
                {isEn ? 'Footwear: ' : '鞋履建议：'}
              </span>
              {activeTip.footwear}
            </div>
            <div>
              <span className="font-bold text-[var(--tx)]">
                {isEn ? 'Carry: ' : '随行建议：'}
              </span>
              {activeTip.accessories.join('、')}
            </div>
            {activeTip.environmentTip && <div><span className="font-bold text-[var(--tx)]">{isEn ? 'Environment: ' : '环境提醒：'}</span>{activeTip.environmentTip}</div>}
          </div>
        </div>
      )}
    </div>
  );
};
